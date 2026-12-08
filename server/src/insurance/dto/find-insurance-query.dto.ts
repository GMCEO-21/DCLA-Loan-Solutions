import { Type } from 'class-transformer';
import { PickType } from '@nestjs/mapped-types';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  NotContains,
} from 'class-validator';

const MAX_PAGE_LIMIT = 100;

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

export class InsurancePremiumSummaryQueryDto extends PickType(
  FindInsuranceQueryDto,
  ['search', 'centerId'],
) {}
