import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import type {
  InsuranceRequestKind,
  InsuranceRequestStatus,
} from '../entities/insurance-coverage-request.entity';
import { InsurancePageQueryDto } from './find-insurance-query.dto';

export class SubmitInsuranceRequestDto {
  @IsUUID()
  memberId: string;

  @IsIn(['enrollment', 'renewal'])
  kind: InsuranceRequestKind;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  proposedOn: string;

  @IsOptional()
  @IsUUID()
  expectedTermId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  existingMembershipNumber?: string | null;

  @IsOptional()
  @IsString()
  recordedPremium?: string | null;
}

export class FindInsuranceRequestsQueryDto extends InsurancePageQueryDto {
  @IsOptional()
  @IsIn(['pending', 'approved', 'rejected'])
  status?: InsuranceRequestStatus;
}

// The global whitelist rejects client inputs for a decision.
export class DecideInsuranceRequestDto {}
