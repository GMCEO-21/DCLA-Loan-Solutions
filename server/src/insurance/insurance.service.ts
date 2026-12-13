import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { addDaysToDateOnly, parseDateOnly } from '../common/date-only';
import { getFinancialBusinessDate } from '../common/financial-business-date';
import { Loan } from '../loans/loan.entity';
import {
  FindInsuranceMonitoringQueryDto,
  InsurancePageQueryDto,
  InsurancePremiumSummaryQueryDto,
} from './dto/find-insurance-query.dto';
import { InsuranceCoverageTerm } from './entities/insurance-coverage-term.entity';
import { InsuranceMembership } from './entities/insurance-membership.entity';
import {
  getInsuranceCoverageState,
  RENEWAL_REMINDER_DAYS,
} from './insurance-coverage';

type StatusTerm = Pick<
  InsuranceCoverageTerm,
  'id' | 'enrolledOn' | 'validUntil' | 'suspendedOn' | 'recordedPremium'
>;

type MembershipRow = {
  memberId: string;
  borrowerName: string;
  centerId: string | null;
  centerName: string | null;
  membershipNumber: string;
  term: StatusTerm | null;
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

// Keep the same inclusive date boundaries as getInsuranceCoverageState.
function activeOnDate(alias: 'candidate' | 'latest') {
  return `${alias}.enrolledOn <= :asOf AND ${alias}.validUntil >= :asOf
    AND (${alias}.suspendedOn IS NULL OR ${alias}.suspendedOn > :asOf)`;
}

const COVERAGE_FILTERS = {
  covered: activeOnDate('latest'),
  expiringSoon: `${activeOnDate('latest')} AND latest.validUntil < :renewalCutoff`,
  expired: `latest.enrolledOn <= :asOf AND latest.validUntil < :asOf
    AND (latest.suspendedOn IS NULL OR latest.suspendedOn > :asOf)`,
};

@Injectable()
export class InsuranceService {
  constructor(
    @InjectRepository(InsuranceMembership)
    private readonly memberships: Repository<InsuranceMembership>,
    @InjectRepository(InsuranceCoverageTerm)
    private readonly terms: Repository<InsuranceCoverageTerm>,
  ) {}

  async findAll(
    query: FindInsuranceMonitoringQueryDto,
    canViewPayments: boolean,
  ) {
    const { page = 1, limit = 10, coverage, sortBy, sortDirection } = query;
    const asOf = getFinancialBusinessDate();
    const memberships = this.withCurrentTerm(query, asOf).leftJoin(
      'member.center',
      'center',
    );
    if (coverage) {
      memberships.andWhere(COVERAGE_FILTERS[coverage]);
    }

    const sortField =
      sortBy ?? (coverage === 'expiringSoon' ? 'validUntil' : undefined);
    if (sortField) {
      memberships.orderBy(
        MEMBERSHIP_SORT_COLUMNS[sortField],
        sortDirection === 'desc' ? 'DESC' : 'ASC',
        'NULLS LAST',
      );
    }

    const [total, rows] = await Promise.all([
      memberships.clone().getCount(),
      memberships
        .select('membership.memberId', 'memberId')
        .addSelect(BORROWER_NAME, 'borrowerName')
        .addSelect('center.id', 'centerId')
        .addSelect('center.name', 'centerName')
        .addSelect('membership.membershipNumber', 'membershipNumber')
        .addSelect(this.termProjection(canViewPayments), 'term')
        .addOrderBy('member.lastName', 'ASC')
        .addOrderBy('member.firstName', 'ASC')
        .addOrderBy('membership.memberId', 'ASC')
        .offset((page - 1) * limit)
        .limit(limit)
        .getRawMany<MembershipRow>(),
    ]);

    return {
      items: rows.map(({ term, ...row }) => ({
        ...row,
        latestTerm: term ? this.toTerm(term, asOf) : null,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      asOf,
    };
  }

  async getCoverageSummary(query: InsurancePremiumSummaryQueryDto) {
    const asOf = getFinancialBusinessDate();
    return this.withCurrentTerm(query, asOf)
      .select(
        `COUNT(*) FILTER (WHERE ${COVERAGE_FILTERS.covered})::int`,
        'covered',
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE ${COVERAGE_FILTERS.expiringSoon})::int`,
        'expiringSoon',
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE ${COVERAGE_FILTERS.expired})::int`,
        'expired',
      )
      .getRawOne<{ covered: number; expiringSoon: number; expired: number }>();
  }

  async getMemberStatus(memberId: string) {
    const asOf = getFinancialBusinessDate();
    const record = await this.withCurrentTerm({}, asOf)
      .andWhere('membership.memberId = :memberId', { memberId })
      .select('membership.membershipNumber', 'membershipNumber')
      .addSelect(this.termProjection(false), 'term')
      .getRawOne<Pick<MembershipRow, 'membershipNumber' | 'term'>>();

    return {
      asOf,
      membershipNumber: record?.membershipNumber ?? null,
      term: record?.term ? this.toTerm(record.term, asOf) : null,
    };
  }

  private withCurrentTerm(
    query: InsurancePremiumSummaryQueryDto,
    asOf: string,
  ) {
    const memberships = this.filterMemberships(query);
    const termId = memberships
      .subQuery()
      .select('candidate.id')
      .from(InsuranceCoverageTerm, 'candidate')
      .where('candidate.memberId = membership.memberId')
      // A scheduled renewal must not hide the term that still covers today.
      .orderBy(`CASE WHEN ${activeOnDate('candidate')} THEN 0 ELSE 1 END`)
      .addOrderBy('candidate.enrolledOn', 'DESC')
      .addOrderBy('candidate.createdAt', 'DESC')
      .addOrderBy('candidate.id', 'DESC')
      .limit(1)
      .getQuery();

    return memberships
      .leftJoin(InsuranceCoverageTerm, 'latest', `latest.id = ${termId}`)
      .setParameters({
        asOf,
        renewalCutoff: addDaysToDateOnly(
          parseDateOnly(asOf),
          RENEWAL_REMINDER_DAYS,
        ),
      });
  }

  private termProjection(canViewPayments: boolean) {
    return `CASE WHEN latest.id IS NOT NULL THEN json_build_object(
      'id', latest.id,
      'enrolledOn', (latest.enrolledOn)::text,
      'validUntil', (latest.validUntil)::text,
      'suspendedOn', (latest.suspendedOn)::text,
      'recordedPremium', ${canViewPayments ? '(latest.recordedPremium)::text' : 'NULL'}
    ) END`;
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

  private toTerm(term: StatusTerm, asOf: string) {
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
