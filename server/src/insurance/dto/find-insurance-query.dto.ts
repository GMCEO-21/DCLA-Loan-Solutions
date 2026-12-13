import { Type } from 'class-transformer';
import { PickType } from '@nestjs/mapped-types';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  NotContains,
} from 'class-validator';

const MAX_PAGE_LIMIT = 100;
export const MONITORING_SORT_FIELDS = [
  'borrower',
  'center',
  'membershipNumber',
  'enrolledOn',
  'validUntil',
] as const;

export const INSURANCE_SORT_DIRECTIONS = ['asc', 'desc'] as const;
const COVERAGE_FILTERS = ['covered', 'expiringSoon', 'expired'] as const;
export type InsuranceCoverageFilter = (typeof COVERAGE_FILTERS)[number];
export type InsuranceSortDirection = (typeof INSURANCE_SORT_DIRECTIONS)[number];

export class InsurancePageQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Math.floor(Number.MAX_SAFE_INTEGER / MAX_PAGE_LIMIT))
  @IsOptional()
  page?: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_LIMIT)
  @IsOptional()
  limit?: number = 10;
}

export class FindInsuranceQueryDto extends InsurancePageQueryDto {
  @IsString()
  @NotContains(String.fromCharCode(0), {
    message: 'search must not contain a null character',
  })
  @IsOptional()
  search?: string;

  @IsUUID()
  @IsOptional()
  centerId?: string;
}

export class FindInsuranceMonitoringQueryDto extends FindInsuranceQueryDto {
  @IsOptional()
  @IsIn(COVERAGE_FILTERS)
  coverage?: InsuranceCoverageFilter;

  @IsOptional()
  @IsIn(MONITORING_SORT_FIELDS)
  sortBy?: (typeof MONITORING_SORT_FIELDS)[number];

  @IsOptional()
  @IsIn(INSURANCE_SORT_DIRECTIONS)
  sortDirection?: InsuranceSortDirection;
}

export class InsurancePremiumSummaryQueryDto extends PickType(
  FindInsuranceQueryDto,
  ['search', 'centerId'],
) {}
