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
import {
  FindInsuranceQueryDto,
  INSURANCE_SORT_DIRECTIONS,
  InsurancePageQueryDto,
  type InsuranceSortDirection,
} from './find-insurance-query.dto';

const REQUEST_SORT_FIELDS = ['borrower', 'proposedOn', 'createdAt'] as const;

export class FindInsuranceRequestMembersQueryDto extends FindInsuranceQueryDto {
  @IsOptional()
  @IsUUID()
  memberId?: string;
}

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
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  existingValidUntil?: string | null;

  @IsOptional()
  @IsString()
  recordedPremium?: string | null;
}

export class FindInsuranceRequestsQueryDto extends InsurancePageQueryDto {
  @IsOptional()
  @IsIn(['pending', 'approved', 'rejected'])
  status?: InsuranceRequestStatus;

  @IsOptional()
  @IsIn(REQUEST_SORT_FIELDS)
  sortBy?: (typeof REQUEST_SORT_FIELDS)[number];

  @IsOptional()
  @IsIn(INSURANCE_SORT_DIRECTIONS)
  sortDirection?: InsuranceSortDirection;
}

// The global whitelist rejects client inputs for a decision.
export class DecideInsuranceRequestDto {}
