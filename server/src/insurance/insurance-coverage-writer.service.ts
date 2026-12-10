import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DataSource,
  type EntityManager,
  IsNull,
  LessThanOrEqual,
  MoreThan,
  MoreThanOrEqual,
  Not,
  Or,
} from 'typeorm';
import { Member } from '../members/entities/member.entity';
import { InsuranceCoverageTerm } from './entities/insurance-coverage-term.entity';
import { InsuranceMembership } from './entities/insurance-membership.entity';
import {
  normalizeInsuranceMembershipNumber,
  normalizeInsuranceRecordedPremium,
  resolveInsuranceValidUntil,
} from './insurance-write-input';

interface EnrollmentInput {
  memberId: string;
  membershipNumber: string;
  enrolledOn: string;
  existingValidUntil?: string | null;
  recordedPremium?: string | null;
}

interface RenewalInput {
  memberId: string;
  expectedTermId: string;
  renewedOn: string;
  recordedPremium?: string | null;
}

@Injectable()
export class InsuranceCoverageWriter {
  constructor(private readonly dataSource: DataSource) {}

  async recordEnrollment(
    {
      memberId,
      membershipNumber,
      enrolledOn,
      existingValidUntil,
      recordedPremium,
    }: EnrollmentInput,
    transactionManager?: EntityManager,
  ): Promise<InsuranceCoverageTerm> {
    const normalizedNumber =
      normalizeInsuranceMembershipNumber(membershipNumber);
    if (!normalizedNumber) {
      throw new BadRequestException(
        'A valid insurance membership number is required',
      );
    }
    const validUntil = resolveInsuranceValidUntil(
      enrolledOn,
      'enrolledOn',
      existingValidUntil,
    );
    const premium = normalizeInsuranceRecordedPremium(recordedPremium);

    return this.withTransaction(transactionManager, async (manager) => {
      await this.lockMember(manager, memberId);
      const membership = await manager.findOneBy(InsuranceMembership, {
        memberId,
      });
      if (membership) {
        if (
          await manager.exists(InsuranceCoverageTerm, { where: { memberId } })
        ) {
          throw new ConflictException(
            'Insurance enrollment is already recorded',
          );
        }
        if (membership.membershipNumber.trim() !== normalizedNumber) {
          throw new ConflictException(
            'A different insurance membership number is already recorded',
          );
        }
      } else {
        await manager.insert(InsuranceMembership, {
          memberId,
          membershipNumber: normalizedNumber,
        });
      }

      return manager.save(InsuranceCoverageTerm, {
        memberId,
        enrolledOn,
        validUntil,
        suspendedOn: null,
        recordedPremium: premium,
      });
    });
  }

  async recordRenewal(
    { memberId, expectedTermId, renewedOn, recordedPremium }: RenewalInput,
    transactionManager?: EntityManager,
  ): Promise<InsuranceCoverageTerm> {
    const validUntil = resolveInsuranceValidUntil(renewedOn, 'renewedOn');
    const premium = normalizeInsuranceRecordedPremium(recordedPremium);

    return this.withTransaction(transactionManager, async (manager) => {
      await this.lockMember(manager, memberId);
      if (
        !(await manager.exists(InsuranceMembership, { where: { memberId } }))
      ) {
        throw new NotFoundException('Insurance membership not found');
      }
      const previousTerm = await manager.findOne(InsuranceCoverageTerm, {
        where: { memberId },
        order: { enrolledOn: 'DESC', createdAt: 'DESC', id: 'DESC' },
      });
      if (!previousTerm || previousTerm.id !== expectedTermId) {
        throw new ConflictException(
          'The expected insurance coverage term is no longer the latest term',
        );
      }
      if (renewedOn < previousTerm.enrolledOn) {
        throw new ConflictException(
          'Renewal cannot precede the latest term’s enrollment date',
        );
      }
      const overlappingTerm = await manager.exists(InsuranceCoverageTerm, {
        where: {
          memberId,
          id: Not(previousTerm.id),
          enrolledOn: LessThanOrEqual(renewedOn),
          validUntil: MoreThanOrEqual(renewedOn),
          suspendedOn: Or(IsNull(), MoreThan(renewedOn)),
        },
      });
      if (overlappingTerm) {
        throw new ConflictException(
          'Another insurance coverage term is effective on the renewal date',
        );
      }

      if (!previousTerm.suspendedOn || previousTerm.suspendedOn > renewedOn) {
        previousTerm.suspendedOn = renewedOn;
        await manager.save(InsuranceCoverageTerm, previousTerm);
      }
      return manager.save(InsuranceCoverageTerm, {
        memberId,
        enrolledOn: renewedOn,
        validUntil,
        suspendedOn: null,
        recordedPremium: premium,
      });
    });
  }

  private withTransaction(
    manager: EntityManager | undefined,
    write: (manager: EntityManager) => Promise<InsuranceCoverageTerm>,
  ): Promise<InsuranceCoverageTerm> {
    if (!manager) {
      return this.dataSource.transaction('READ COMMITTED', write);
    }
    if (!manager.queryRunner?.isTransactionActive) {
      throw new Error(
        'Insurance coverage writes require an active transaction',
      );
    }
    return write(manager);
  }

  private async lockMember(manager: EntityManager, memberId: string) {
    if (typeof memberId !== 'string' || !memberId) {
      throw new NotFoundException('Member not found');
    }
    const member = await manager.findOne(Member, {
      where: { id: memberId },
      select: { id: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!member) {
      throw new NotFoundException('Member not found');
    }
  }
}
