import { BadRequestException } from '@nestjs/common';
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
): string {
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
