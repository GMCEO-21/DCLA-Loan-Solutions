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
import { InsuranceCoverageWriter } from './insurance-coverage-writer.service';
import {
  normalizeInsuranceMembershipNumber,
  normalizeInsuranceRecordedPremium,
  resolveInsuranceValidUntil,
} from './insurance-write-input';

interface SubmitInsuranceRequestInput {
  memberId: string;
  submittedById: string;
  kind: InsuranceRequestKind;
  proposedOn?: string | null;
  recordedPremium?: string | null;
  membershipNumber?: string | null;
  expectedTermId?: string | null;
}

interface DecideInsuranceRequestInput {
  requestId: string;
  decidedById: string;
}

interface ApproveInsuranceRequestInput extends DecideInsuranceRequestInput {
  effectiveOn: string;
  membershipNumber?: string | null;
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
    proposedOn = null,
    recordedPremium,
    membershipNumber,
    expectedTermId = null,
  }: SubmitInsuranceRequestInput): Promise<InsuranceCoverageRequest> {
    validateId(memberId, 'memberId');
    validateId(submittedById, 'submittedById');
    if (proposedOn !== null) {
      resolveInsuranceValidUntil(proposedOn, 'proposedOn');
    }
    const number = normalizeInsuranceMembershipNumber(membershipNumber);
    const premium = normalizeInsuranceRecordedPremium(recordedPremium);
    if (kind === 'enrollment') {
      if (expectedTermId !== null) {
        throw new BadRequestException(
          'Enrollment cannot reference a prior coverage term',
        );
      }
    } else if (kind === 'renewal') {
      if (number !== null || expectedTermId === null) {
        throw new BadRequestException(
          'Renewal requires a prior coverage term and keeps the membership number',
        );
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
        membershipNumber: number,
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
    effectiveOn,
    membershipNumber,
  }: ApproveInsuranceRequestInput): Promise<InsuranceCoverageRequest> {
    validateId(requestId, 'requestId');
    validateId(decidedById, 'decidedById');
    const reviewerNumber = normalizeInsuranceMembershipNumber(membershipNumber);

    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
      const request = await this.lockPendingRequest(manager, requestId);
      await this.requireActiveActor(manager, decidedById);
      const { memberId, recordedPremium, expectedTermId } = request;

      let term: InsuranceCoverageTerm;
      if (request.kind === 'enrollment') {
        if (
          request.membershipNumber !== null &&
          reviewerNumber !== null &&
          request.membershipNumber !== reviewerNumber
        ) {
          throw new BadRequestException(
            'Reviewer membership number must match the submitted membership number',
          );
        }
        const number = request.membershipNumber ?? reviewerNumber;
        if (number === null) {
          throw new BadRequestException(
            'An insurance membership number is required',
          );
        }
        term = await this.writer.recordEnrollment(
          {
            memberId,
            membershipNumber: number,
            enrolledOn: effectiveOn,
            recordedPremium,
          },
          manager,
        );
      } else {
        if (reviewerNumber !== null) {
          throw new BadRequestException('Renewal keeps the membership number');
        }
        if (expectedTermId === null) {
          throw new ConflictException(
            'Renewal request has no prior coverage term',
          );
        }
        term = await this.writer.recordRenewal(
          { memberId, expectedTermId, renewedOn: effectiveOn, recordedPremium },
          manager,
        );
      }

      return this.saveDecision(manager, request, decidedById, term.id);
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

  private async requireActiveActor(manager: EntityManager, id: string) {
    const actor = await manager.findOne(User, {
      where: { id, isActive: true },
      select: { id: true },
      loadEagerRelations: false,
      lock: { mode: 'pessimistic_read' },
    });
    if (!actor) throw new ForbiddenException('An active user is required');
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
