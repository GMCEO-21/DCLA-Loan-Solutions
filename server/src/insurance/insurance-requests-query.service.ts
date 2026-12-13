import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Member } from '../members/entities/member.entity';
import type {
  FindInsuranceRequestMembersQueryDto,
  FindInsuranceRequestsQueryDto,
} from './dto/insurance-requests.dto';
import {
  InsuranceCoverageRequest,
  type InsuranceRequestKind,
  type InsuranceRequestStatus,
} from './entities/insurance-coverage-request.entity';
import { InsuranceCoverageTerm } from './entities/insurance-coverage-term.entity';
import { InsuranceMembership } from './entities/insurance-membership.entity';

type TermSummary = {
  id: string;
  enrolledOn: string;
  validUntil: string;
  suspendedOn: string | null;
};

type BorrowerSummary = {
  memberId: string;
  borrowerName: string;
  centerId: string | null;
  centerName: string | null;
  membershipNumber: string | null;
};

type RequestMember = BorrowerSummary & { latestTerm: TermSummary | null };

type RequestSummary = BorrowerSummary & {
  id: string;
  kind: InsuranceRequestKind;
  status: InsuranceRequestStatus;
  proposedOn: string | null;
  existingMembershipNumber: string | null;
  existingValidUntil: string | null;
  recordedPremium: string | null;
  createdAt: Date;
  submittedById: string;
  submittedByName: string;
  decidedById: string | null;
  decidedByName: string | null;
  decidedAt: Date | null;
  expectedTerm: TermSummary | null;
  approvedTerm: TermSummary | null;
};

const BORROWER_NAME = "CONCAT_WS(' ', member.firstName, member.lastName)";
const REQUEST_SORT_COLUMNS = {
  borrower: `LOWER(${BORROWER_NAME})`,
  proposedOn: 'request.proposedOn',
  createdAt: 'request.createdAt',
} satisfies Record<
  NonNullable<FindInsuranceRequestsQueryDto['sortBy']>,
  string
>;

function termSummary(alias: 'latest' | 'expected' | 'approved') {
  return `CASE WHEN ${alias}.id IS NOT NULL THEN json_build_object(
    'id', ${alias}.id,
    'enrolledOn', (${alias}.enrolledOn)::text,
    'validUntil', (${alias}.validUntil)::text,
    'suspendedOn', (${alias}.suspendedOn)::text
  ) END`;
}

function pageResult<T>(items: T[], total: number, page: number, limit: number) {
  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

@Injectable()
export class InsuranceRequestsQueryService {
  constructor(private readonly dataSource: DataSource) {}

  async findMembers({
    page = 1,
    limit = 10,
    centerId,
    search,
    memberId,
  }: FindInsuranceRequestMembersQueryDto) {
    const query = this.dataSource
      .getRepository(Member)
      .createQueryBuilder('member')
      .leftJoin('member.center', 'center')
      .leftJoin(
        InsuranceMembership,
        'membership',
        'membership.memberId = member.id',
      );

    if (memberId) query.andWhere('member.id = :memberId', { memberId });
    if (centerId) query.andWhere('member.centerId = :centerId', { centerId });
    if (search?.trim()) {
      const pattern = `%${search.trim().replace(/[!%_]/g, '!$&')}%`;
      query.andWhere(
        `(${BORROWER_NAME} ILIKE :pattern ESCAPE '!' OR membership.membershipNumber ILIKE :pattern ESCAPE '!')`,
        { pattern },
      );
    }

    const latestTermId = query
      .subQuery()
      .select('term.id')
      .from(InsuranceCoverageTerm, 'term')
      .where('term.memberId = member.id')
      .orderBy('term.enrolledOn', 'DESC')
      .addOrderBy('term.createdAt', 'DESC')
      .addOrderBy('term.id', 'DESC')
      .limit(1)
      .getQuery();

    const [total, items] = await Promise.all([
      query.clone().getCount(),
      query
        .leftJoin(
          InsuranceCoverageTerm,
          'latest',
          `latest.id = ${latestTermId}`,
        )
        .select('member.id', 'memberId')
        .addSelect(BORROWER_NAME, 'borrowerName')
        .addSelect('center.id', 'centerId')
        .addSelect('center.name', 'centerName')
        .addSelect('membership.membershipNumber', 'membershipNumber')
        .addSelect(termSummary('latest'), 'latestTerm')
        .orderBy('member.lastName', 'ASC')
        .addOrderBy('member.firstName', 'ASC')
        .addOrderBy('member.id', 'ASC')
        .offset((page - 1) * limit)
        .limit(limit)
        .getRawMany<RequestMember>(),
    ]);

    return pageResult(items, total, page, limit);
  }

  async findAll(
    {
      page = 1,
      limit = 10,
      status,
      sortBy = 'createdAt',
      sortDirection,
    }: FindInsuranceRequestsQueryDto,
    submittedById?: string,
  ) {
    const query = this.requestProjection();
    if (submittedById !== undefined) {
      query.andWhere('request.submittedById = :submittedById', {
        submittedById,
      });
    }
    if (status) query.andWhere('request.status = :status', { status });

    const direction =
      (sortDirection ?? (sortBy === 'createdAt' ? 'desc' : 'asc')) === 'desc'
        ? 'DESC'
        : 'ASC';
    const [total, items] = await Promise.all([
      query.clone().getCount(),
      query
        .orderBy(REQUEST_SORT_COLUMNS[sortBy], direction, 'NULLS LAST')
        .addOrderBy('request.id', 'DESC')
        .offset((page - 1) * limit)
        .limit(limit)
        .getRawMany<RequestSummary>(),
    ]);
    return pageResult(items, total, page, limit);
  }

  async findOne(id: string) {
    const request = await this.requestProjection()
      .where('request.id = :id', { id })
      .getRawOne<RequestSummary>();
    if (!request)
      throw new NotFoundException('Insurance coverage request not found');
    return request;
  }

  private requestProjection() {
    return this.dataSource
      .getRepository(InsuranceCoverageRequest)
      .createQueryBuilder('request')
      .innerJoin('request.member', 'member')
      .leftJoin('member.center', 'center')
      .leftJoin(
        InsuranceMembership,
        'membership',
        'membership.memberId = member.id',
      )
      .innerJoin('request.submittedBy', 'submitter')
      .leftJoin('request.decidedBy', 'decider')
      .leftJoin(
        'request.expectedTerm',
        'expected',
        'expected.memberId = member.id',
      )
      .leftJoin(
        'request.approvedTerm',
        'approved',
        'approved.memberId = member.id',
      )
      .select('request.id', 'id')
      .addSelect('member.id', 'memberId')
      .addSelect(BORROWER_NAME, 'borrowerName')
      .addSelect('center.id', 'centerId')
      .addSelect('center.name', 'centerName')
      .addSelect('membership.membershipNumber', 'membershipNumber')
      .addSelect('request.kind', 'kind')
      .addSelect('request.status', 'status')
      .addSelect('(request.proposedOn)::text', 'proposedOn')
      .addSelect('request.membershipNumber', 'existingMembershipNumber')
      .addSelect('(request.existingValidUntil)::text', 'existingValidUntil')
      .addSelect('request.recordedPremium', 'recordedPremium')
      .addSelect('request.createdAt', 'createdAt')
      .addSelect('request.submittedById', 'submittedById')
      .addSelect(
        "CONCAT_WS(' ', submitter.firstName, submitter.lastName)",
        'submittedByName',
      )
      .addSelect('request.decidedById', 'decidedById')
      .addSelect(
        "CASE WHEN decider.id IS NOT NULL THEN CONCAT_WS(' ', decider.firstName, decider.lastName) END",
        'decidedByName',
      )
      .addSelect('request.decidedAt', 'decidedAt')
      .addSelect(termSummary('expected'), 'expectedTerm')
      .addSelect(termSummary('approved'), 'approvedTerm');
  }
}
