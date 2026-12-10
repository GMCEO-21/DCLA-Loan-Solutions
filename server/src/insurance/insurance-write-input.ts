import { BadRequestException } from '@nestjs/common';
import { parseDateOnly } from '../common/date-only';
import { getInsuranceValidUntil } from './insurance-coverage';

export function normalizeInsuranceMembershipNumber(
  value?: string | null,
): string | null {
  if (value == null) return null;

  const number = typeof value === 'string' ? value.trim() : '';
  if (!number || number.includes(String.fromCharCode(0))) {
    throw new BadRequestException(
      'A valid insurance membership number is required',
    );
  }
  return number;
}

export function resolveInsuranceValidUntil(
  date: string,
  field: string,
  existingValidUntil?: string | null,
): string {
  if (typeof date !== 'string' || date.length !== 10) {
    throw new BadRequestException(`${field} must use YYYY-MM-DD format`);
  }
  if (existingValidUntil != null) {
    try {
      parseDateOnly(date);
      parseDateOnly(existingValidUntil);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      throw new BadRequestException(
        'Enrollment and Valid until must be valid calendar dates in YYYY-MM-DD format',
      );
    }
    if (existingValidUntil < date) {
      throw new BadRequestException(
        'Valid until cannot be before the enrollment date',
      );
    }
    return existingValidUntil;
  }
  try {
    return getInsuranceValidUntil(date);
  } catch (error) {
    if (error instanceof RangeError) {
      throw new BadRequestException(
        `${field} must support a valid 180-day coverage term in YYYY-MM-DD format`,
      );
    }
    throw error;
  }
}

export function normalizeInsuranceRecordedPremium(
  value?: string | null,
): string | null {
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
