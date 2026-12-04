import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

const PENALTY_WAIVER_PERCENTAGES = [25, 50, 75, 100] as const;
type PenaltyWaiverPercentage = (typeof PENALTY_WAIVER_PERCENTAGES)[number];

export class PenaltyWaiverPreviewDto {
  @Type(() => Number)
  @IsIn(PENALTY_WAIVER_PERCENTAGES)
  penaltyPercentage: PenaltyWaiverPercentage;
}

export class ApplyPenaltyWaiverPresetDto {
  @IsIn(PENALTY_WAIVER_PERCENTAGES)
  penaltyPercentage: PenaltyWaiverPercentage;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  expectedPenaltyOutstanding: number;

  @IsUUID('4')
  requestId: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}
