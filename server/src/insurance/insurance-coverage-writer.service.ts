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
import { getInsuranceValidUntil } from './insurance-coverage';

interface EnrollmentInput {
  memberId: string;
  membershipNumber: string;
  enrolledOn: string;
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

  async recordEnrollment({
    memberId,
    membershipNumber,
    enrolledOn,
    recordedPremium,
  }: EnrollmentInput): Promise<InsuranceCoverageTerm> {
    const normalizedNumber =
      typeof membershipNumber === 'string' ? membershipNumber.trim() : '';
    if (
      !normalizedNumber ||
      normalizedNumber.includes(String.fromCharCode(0))
    ) {
      throw new BadRequestException(
        'A valid insurance membership number is required',
      );
    }
    const validUntil = this.resolveValidUntil(enrolledOn, 'enrolledOn');
    const premium = this.normalizePremium(recordedPremium);

    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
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
        if (membership.membershipNumber !== normalizedNumber) {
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

  async recordRenewal({
    memberId,
    expectedTermId,
    renewedOn,
    recordedPremium,
  }: RenewalInput): Promise<InsuranceCoverageTerm> {
    const validUntil = this.resolveValidUntil(renewedOn, 'renewedOn');
    const premium = this.normalizePremium(recordedPremium);

    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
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

  private resolveValidUntil(date: string, field: 'enrolledOn' | 'renewedOn') {
    if (typeof date !== 'string' || date.length !== 10) {
      throw new BadRequestException(`${field} must use YYYY-MM-DD format`);
    }
    try {
      return getInsuranceValidUntil(date);
    } catch (error) {
      if (error instanceof RangeError) {
        throw new BadRequestException(
          `${field} must support a valid six-month coverage term in YYYY-MM-DD format`,
        );
      }
      throw error;
    }
  }

  private normalizePremium(value?: string | null): string | null {
    if (value == null) return null;

    const parts =
      typeof value === 'string'
        ? /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim())
        : null;
    if (parts) {
      const integer = parts[1].replace(/^0+(?=\d)/, '');
      if (integer.length <= 10) {
        return `${integer}.${(parts[2] ?? '').padEnd(2, '0')}`;
      }
    }
    throw new BadRequestException(
      'Recorded premium must be between 0 and 9999999999.99 with at most two decimal places',
    );
  }
}
