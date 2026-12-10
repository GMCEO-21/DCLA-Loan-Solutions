import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { getFinancialBusinessDate } from '../common/financial-business-date';
import { Loan } from '../loans/loan.entity';
import {
  FindInsuranceMonitoringQueryDto,
  InsurancePageQueryDto,
  InsurancePremiumSummaryQueryDto,
} from './dto/find-insurance-query.dto';
import { InsuranceCoverageTerm } from './entities/insurance-coverage-term.entity';
import { InsuranceMembership } from './entities/insurance-membership.entity';
import { getInsuranceCoverageState } from './insurance-coverage';

type MembershipRow = {
  memberId: string;
  borrowerName: string;
  centerId: string | null;
  centerName: string | null;
  membershipNumber: string;
};

const BORROWER_NAME = "CONCAT_WS(' ', member.firstName, member.lastName)";
const MEMBERSHIP_SORT_COLUMNS = {
  borrower: `LOWER(${BORROWER_NAME})`,
  center: 'LOWER(center.name)',
  membershipNumber:
    "CAST(SUBSTRING(membership.membershipNumber FROM '[0-9]+$') AS numeric)",
  enrolledOn: 'latest.enrolledOn',
  validUntil: 'latest.validUntil',
} satisfies Record<
  NonNullable<FindInsuranceMonitoringQueryDto['sortBy']>,
  string
>;

@Injectable()
export class InsuranceService {
  constructor(
    @InjectRepository(InsuranceMembership)
    private readonly memberships: Repository<InsuranceMembership>,
    @InjectRepository(InsuranceCoverageTerm)
    private readonly terms: Repository<InsuranceCoverageTerm>,
  ) {}

  async findAll(query: FindInsuranceMonitoringQueryDto) {
    const { page = 1, limit = 10, sortBy, sortDirection } = query;
    const asOf = getFinancialBusinessDate();
    const memberships = this.filterMemberships(query).leftJoin(
      'member.center',
      'center',
    );
    const rowsQuery = memberships.clone();
    if (sortBy === 'enrolledOn' || sortBy === 'validUntil') {
      const latestId = rowsQuery
        .subQuery()
        .select('term.id')
        .from(InsuranceCoverageTerm, 'term')
        .where('term.memberId = membership.memberId')
        .orderBy('term.enrolledOn', 'DESC')
        .addOrderBy('term.createdAt', 'DESC')
        .addOrderBy('term.id', 'DESC')
        .limit(1)
        .getQuery();
      rowsQuery.leftJoin(
        InsuranceCoverageTerm,
        'latest',
        `latest.id = ${latestId}`,
      );
    }

    if (sortBy) {
      rowsQuery.orderBy(
        MEMBERSHIP_SORT_COLUMNS[sortBy],
        sortDirection === 'desc' ? 'DESC' : 'ASC',
        'NULLS LAST',
      );
    }

    const [total, rows] = await Promise.all([
      memberships.getCount(),
      rowsQuery
        .select('membership.memberId', 'memberId')
        .addSelect(BORROWER_NAME, 'borrowerName')
        .addSelect('center.id', 'centerId')
        .addSelect('center.name', 'centerName')
        .addSelect('membership.membershipNumber', 'membershipNumber')
        .addOrderBy('member.lastName', 'ASC')
        .addOrderBy('member.firstName', 'ASC')
        .addOrderBy('membership.memberId', 'ASC')
        .offset((page - 1) * limit)
        .limit(limit)
        .getRawMany<MembershipRow>(),
    ]);

    const latestTerms = rows.length
      ? await this.terms
          .createQueryBuilder('term')
          .distinctOn(['term.memberId'])
          .where('term.memberId IN (:...memberIds)', {
            memberIds: rows.map(({ memberId }) => memberId),
          })
          .orderBy('term.memberId', 'ASC')
          .addOrderBy('term.enrolledOn', 'DESC')
          .addOrderBy('term.createdAt', 'DESC')
          .addOrderBy('term.id', 'DESC')
          .getMany()
      : [];
    const latestByMember = new Map(
      latestTerms.map((term) => [term.memberId, term]),
    );

    return {
      items: rows.map((row) => {
        const term = latestByMember.get(row.memberId);
        return { ...row, latestTerm: term ? this.toTerm(term, asOf) : null };
      }),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      asOf,
    };
  }

  async getPremiumSummary(query: InsurancePremiumSummaryQueryDto) {
    const summary = await this.filterMemberships(query)
      .innerJoin(
        InsuranceCoverageTerm,
        'term',
        'term.memberId = membership.memberId',
      )
      .select(
        'COALESCE(SUM(term.recordedPremium), 0.00)',
        'totalRecordedPremium',
      )
      .getRawOne<{ totalRecordedPremium: string }>();

    return { totalRecordedPremium: summary?.totalRecordedPremium ?? '0.00' };
  }

  async findTerms(memberId: string, query: InsurancePageQueryDto) {
    const { page = 1, limit = 10 } = query;
    const asOf = getFinancialBusinessDate();
    if (!(await this.memberships.existsBy({ memberId }))) {
      throw new NotFoundException('Insurance membership not found');
    }

    const [terms, total] = await this.terms.findAndCount({
      where: { memberId },
      order: { enrolledOn: 'DESC', createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: terms.map((term) => this.toTerm(term, asOf)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      asOf,
    };
  }

  async getReloanReminder(loanId: string) {
    const asOf = getFinancialBusinessDate();
    const term = await this.terms
      .createQueryBuilder('term')
      .select([
        'term.id',
        'term.enrolledOn',
        'term.validUntil',
        'term.suspendedOn',
      ])
      .innerJoin(Loan, 'loan', 'loan.borrower = term.memberId')
      .where('loan.id = :loanId AND loan.status = :status', {
        loanId,
        status: 'active',
      })
      .andWhere('term.enrolledOn <= :asOf AND term.validUntil >= :asOf', {
        asOf,
      })
      .andWhere('(term.suspendedOn IS NULL OR term.suspendedOn > :asOf)')
      .orderBy('term.enrolledOn', 'DESC')
      .addOrderBy('term.createdAt', 'DESC')
      .addOrderBy('term.id', 'DESC')
      .limit(1)
      .getOne();

    if (!term) {
      return { reminder: null };
    }

    const coverage = getInsuranceCoverageState(term, asOf);
    if (!coverage.showRenewalReminder) {
      return { reminder: null };
    }

    return {
      reminder: {
        validUntil: term.validUntil,
        daysRemaining: coverage.daysRemaining,
      },
    };
  }

  private filterMemberships(query: InsurancePremiumSummaryQueryDto) {
    const memberships = this.memberships
      .createQueryBuilder('membership')
      .innerJoin('membership.member', 'member');

    if (query.centerId) {
      memberships.andWhere('member.centerId = :centerId', {
        centerId: query.centerId,
      });
    }

    const search = query.search?.trim();
    if (search) {
      const pattern = `%${search.replace(/[!%_]/g, '!$&')}%`;
      memberships.andWhere(
        `(${BORROWER_NAME} ILIKE :pattern ESCAPE '!' OR membership.membershipNumber ILIKE :pattern ESCAPE '!')`,
        { pattern },
      );
    }

    return memberships;
  }

  private toTerm(term: InsuranceCoverageTerm, asOf: string) {
    const { id, enrolledOn, validUntil, suspendedOn, recordedPremium } = term;
    const { status, showRenewalReminder } = getInsuranceCoverageState(
      term,
      asOf,
    );
    return {
      id,
      enrolledOn,
      validUntil,
      suspendedOn,
      recordedPremium,
      status,
      showRenewalReminder,
    };
  }
}
