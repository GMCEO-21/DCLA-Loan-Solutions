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
import { InsuranceMembership } from './entities/insurance-membership.entity';
import { InsuranceCoverageWriter } from './insurance-coverage-writer.service';
import {
  normalizeInsuranceRecordedPremium,
  resolveInsuranceValidUntil,
} from './insurance-write-input';

const MEMBERSHIP_NUMBER_SEQUENCE = 'insurance_membership_number_seq';

interface SubmitInsuranceRequestInput {
  memberId: string;
  submittedById: string;
  kind: InsuranceRequestKind;
  proposedOn: string;
  recordedPremium?: string | null;
  expectedTermId?: string | null;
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
  }: SubmitInsuranceRequestInput): Promise<InsuranceCoverageRequest> {
    validateId(memberId, 'memberId');
    validateId(submittedById, 'submittedById');
    resolveInsuranceValidUntil(proposedOn, 'proposedOn');
    const premium = normalizeInsuranceRecordedPremium(recordedPremium);
    if (kind === 'enrollment') {
      if (expectedTermId !== null) {
        throw new BadRequestException(
          'Enrollment cannot reference a prior coverage term',
        );
      }
    } else if (kind === 'renewal') {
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
        membershipNumber: null,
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
        );
        term = await this.writer.recordEnrollment(
          {
            memberId,
            membershipNumber,
            enrolledOn: proposedOn,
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
    if (membership) return membership.membershipNumber;

    const schema = manager.connection.getMetadata(InsuranceMembership).schema;
    for (;;) {
      const [{ suffix }] = await manager.query<{ suffix: string }[]>(
        `
          SELECT nextval(
            format('%I.%I', COALESCE($1::text, current_schema()), $2::text)::regclass
          )::text AS suffix
        `,
        [schema ?? null, MEMBERSHIP_NUMBER_SEQUENCE],
      );
      const membershipNumber = `DCLA-INS-${suffix}`;
      if (
        !(await manager.exists(InsuranceMembership, {
          where: { membershipNumber },
        }))
      ) {
        return membershipNumber;
      }
    }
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
