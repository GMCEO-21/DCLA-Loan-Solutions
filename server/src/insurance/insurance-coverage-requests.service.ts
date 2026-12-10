import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource, type EntityManager } from 'typeorm';
import { Member } from '../members/entities/member.entity';
import { User } from '../users/user.entity';
import {
  InsuranceCoverageRequest,
  type InsuranceRequestKind,
} from './entities/insurance-coverage-request.entity';
import { InsuranceCoverageTerm } from './entities/insurance-coverage-term.entity';
import {
  InsuranceMembershipNumberCounter,
  type InsuranceMembershipNumberSeries,
} from './entities/insurance-membership-number-counter.entity';
import { InsuranceMembership } from './entities/insurance-membership.entity';
import { InsuranceCoverageWriter } from './insurance-coverage-writer.service';
import {
  normalizeInsuranceMembershipNumber,
  normalizeInsuranceRecordedPremium,
  resolveInsuranceValidUntil,
} from './insurance-write-input';

const LAST_2026_NUMBER = 250;
const MAX_COUNTER_VALUE = 2_147_483_647;
const FIRST_RISE_ENROLLMENT_DATE = '2026-01-01';
const FIRST_DATED_ENROLLMENT_DATE = '2027-01-01';

interface SubmitInsuranceRequestInput {
  memberId: string;
  submittedById: string;
  kind: InsuranceRequestKind;
  proposedOn: string;
  recordedPremium?: string | null;
  expectedTermId?: string | null;
  existingMembershipNumber?: string | null;
  existingValidUntil?: string | null;
}

interface DecideInsuranceRequestInput {
  requestId: string;
  decidedById: string;
}

interface ApproveInsuranceRequestInput extends DecideInsuranceRequestInput {
  allowSelfApproval?: boolean;
}

function validateId(id: string, field: string): void {
  if (!isUUID(id)) {
    throw new BadRequestException(`${field} must be a UUID`);
  }
}

function normalizeExistingRiseNumber(value?: string | null): string | null {
  const number = normalizeInsuranceMembershipNumber(value)?.toUpperCase();
  if (number === undefined) return null;

  const suffix = /^RISE-M-2026-(\d{6})$/.exec(number)?.[1];
  if (!suffix || Number(suffix) < 1 || Number(suffix) > LAST_2026_NUMBER) {
    throw new BadRequestException(
      'Enter an existing RISE membership number from RISE-M-2026-000001 through RISE-M-2026-000250.',
    );
  }
  return number;
}

@Injectable()
export class InsuranceCoverageRequestsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly writer: InsuranceCoverageWriter,
  ) {}

  async submit({
    memberId,
    submittedById,
    kind,
    proposedOn,
    recordedPremium,
    expectedTermId = null,
    existingMembershipNumber,
    existingValidUntil = null,
  }: SubmitInsuranceRequestInput): Promise<InsuranceCoverageRequest> {
    validateId(memberId, 'memberId');
    validateId(submittedById, 'submittedById');
    const premium = normalizeInsuranceRecordedPremium(recordedPremium);
    const existingNumber = normalizeExistingRiseNumber(
      existingMembershipNumber,
    );
    if (
      existingValidUntil !== null &&
      (kind !== 'enrollment' || !existingNumber)
    ) {
      throw new BadRequestException(
        'Valid until from Sheets requires an existing RISE number on a first enrollment',
      );
    }
    resolveInsuranceValidUntil(proposedOn, 'proposedOn', existingValidUntil);
    if (kind === 'enrollment') {
      if (expectedTermId !== null) {
        throw new BadRequestException(
          'Enrollment cannot reference a prior coverage term',
        );
      }
    } else if (kind === 'renewal') {
      if (existingNumber !== null) {
        throw new BadRequestException(
          'A renewal keeps its current membership number',
        );
      }
      if (expectedTermId === null) {
        throw new BadRequestException('Renewal requires a prior coverage term');
      }
      validateId(expectedTermId, 'expectedTermId');
    } else {
      throw new BadRequestException('Invalid insurance request kind');
    }

    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
      await this.requireActiveActor(manager, submittedById);
      const member = await manager.findOne(Member, {
        where: { id: memberId },
        select: { id: true },
        lock: { mode: 'for_key_share' },
      });
      if (!member) throw new NotFoundException('Member not found');
      if (existingNumber) {
        await this.lockMembershipCounter(manager, '2026');
        if (await this.is2026NumberClaimed(manager, existingNumber)) {
          throw new ConflictException(
            'This insurance membership number is already assigned or pending approval',
          );
        }
      }
      if (
        expectedTermId !== null &&
        !(await manager.exists(InsuranceCoverageTerm, {
          where: { id: expectedTermId, memberId },
        }))
      ) {
        throw new NotFoundException(
          'Insurance coverage term not found for member',
        );
      }

      return manager.save(InsuranceCoverageRequest, {
        memberId,
        submittedById,
        kind,
        status: 'pending',
        proposedOn,
        membershipNumber: existingNumber,
        existingValidUntil,
        recordedPremium: premium,
        expectedTermId,
        decidedById: null,
        decidedAt: null,
        approvedTermId: null,
      });
    });
  }

  async approve({
    requestId,
    decidedById,
    allowSelfApproval,
  }: ApproveInsuranceRequestInput): Promise<InsuranceCoverageRequest> {
    validateId(requestId, 'requestId');
    validateId(decidedById, 'decidedById');

    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
      const request = await this.lockPendingRequest(manager, requestId);
      const actor = await this.requireActiveActor(manager, decidedById);
      if (request.submittedById === actor.id && allowSelfApproval !== true) {
        throw new ForbiddenException(
          'Only an administrator can approve their own coverage request',
        );
      }
      const { memberId, proposedOn, recordedPremium, expectedTermId } = request;
      if (proposedOn === null) {
        throw new ConflictException(
          'The coverage request has no effective date. Reject it and submit a new request with a date.',
        );
      }

      let term: InsuranceCoverageTerm;
      if (request.kind === 'enrollment') {
        const membershipNumber = await this.membershipNumberForEnrollment(
          manager,
          memberId,
          proposedOn,
          normalizeExistingRiseNumber(request.membershipNumber),
        );
        term = await this.writer.recordEnrollment(
          {
            memberId,
            membershipNumber,
            enrolledOn: proposedOn,
            existingValidUntil: request.existingValidUntil,
            recordedPremium,
          },
          manager,
        );
      } else {
        if (expectedTermId === null) {
          throw new ConflictException(
            'Renewal request has no prior coverage term',
          );
        }
        term = await this.writer.recordRenewal(
          { memberId, expectedTermId, renewedOn: proposedOn, recordedPremium },
          manager,
        );
      }

      return this.saveDecision(manager, request, actor.id, term.id);
    });
  }

  async reject({
    requestId,
    decidedById,
  }: DecideInsuranceRequestInput): Promise<InsuranceCoverageRequest> {
    validateId(requestId, 'requestId');
    validateId(decidedById, 'decidedById');

    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
      const request = await this.lockPendingRequest(manager, requestId);
      await this.requireActiveActor(manager, decidedById);
      return this.saveDecision(manager, request, decidedById, null);
    });
  }

  private async membershipNumberForEnrollment(
    manager: EntityManager,
    memberId: string,
    enrolledOn: string,
    existingNumber: string | null,
  ): Promise<string> {
    const member = await manager.findOne(Member, {
      where: { id: memberId },
      select: { id: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!member) throw new NotFoundException('Member not found');

    const membership = await manager.findOneBy(InsuranceMembership, {
      memberId,
    });
    if (membership) {
      if (
        existingNumber !== null &&
        existingNumber !== membership.membershipNumber
      ) {
        throw new ConflictException(
          'This member already has a different insurance membership number',
        );
      }
      return membership.membershipNumber;
    }

    if (existingNumber) {
      // Imported IDs can also occupy a slot in the 2026 allocation range.
      await this.lockMembershipCounter(manager, '2026');
      if (
        await manager.existsBy(InsuranceMembership, {
          membershipNumber: existingNumber,
        })
      ) {
        throw new ConflictException(
          'This insurance membership number is already assigned',
        );
      }
      return existingNumber;
    }

    if (enrolledOn < FIRST_RISE_ENROLLMENT_DATE) {
      throw new BadRequestException(
        'Enter the existing membership number for coverage that began before 2026',
      );
    }
    const dated = enrolledOn >= FIRST_DATED_ENROLLMENT_DATE;
    const counter = await this.lockMembershipCounter(
      manager,
      dated ? 'dated' : '2026',
    );
    const lastNumber = dated ? MAX_COUNTER_VALUE : LAST_2026_NUMBER;
    for (
      let suffix = counter.lastIssued + 1;
      suffix <= lastNumber;
      suffix += 1
    ) {
      const membershipNumber = dated
        ? `${enrolledOn}-${suffix}`
        : `RISE-M-2026-${String(suffix).padStart(6, '0')}`;
      const claimed = dated
        ? await manager.existsBy(InsuranceMembership, { membershipNumber })
        : await this.is2026NumberClaimed(manager, membershipNumber);
      if (claimed) continue;

      counter.lastIssued = suffix;
      await manager.save(counter);
      return membershipNumber;
    }
    throw new ConflictException(
      dated
        ? 'The dated RISE membership number series is exhausted'
        : 'The 2026 RISE membership number series ends at 000250 and is exhausted',
    );
  }

  private lockMembershipCounter(
    manager: EntityManager,
    series: InsuranceMembershipNumberSeries,
  ) {
    return manager.findOneOrFail(InsuranceMembershipNumberCounter, {
      where: { series },
      lock: { mode: 'pessimistic_write' },
    });
  }

  private async is2026NumberClaimed(
    manager: EntityManager,
    membershipNumber: string,
  ) {
    return (
      (await manager.existsBy(InsuranceMembership, { membershipNumber })) ||
      manager.existsBy(InsuranceCoverageRequest, {
        membershipNumber,
        status: 'pending',
      })
    );
  }

  private async requireActiveActor(manager: EntityManager, id: string) {
    const actor = await manager.findOne(User, {
      where: { id, isActive: true },
      select: { id: true },
      loadEagerRelations: false,
      lock: { mode: 'pessimistic_read' },
    });
    if (!actor) throw new ForbiddenException('An active user is required');
    return actor;
  }

  private async lockPendingRequest(manager: EntityManager, id: string) {
    const request = await manager.findOne(InsuranceCoverageRequest, {
      where: { id },
      lock: { mode: 'for_no_key_update' },
    });
    if (!request)
      throw new NotFoundException('Insurance coverage request not found');
    if (request.status !== 'pending') {
      throw new ConflictException(
        'Insurance coverage request has already been decided',
      );
    }
    return request;
  }

  private saveDecision(
    manager: EntityManager,
    request: InsuranceCoverageRequest,
    decidedById: string,
    approvedTermId: string | null,
  ) {
    request.status = approvedTermId === null ? 'rejected' : 'approved';
    request.decidedById = decidedById;
    request.decidedAt = new Date();
    request.approvedTermId = approvedTermId;
    return manager.save(request);
  }
}
