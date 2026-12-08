import { differenceInDateOnlyDays, parseDateOnly } from '../common/date-only';
import type { InsuranceCoverageTerm } from './entities/insurance-coverage-term.entity';

const COVERAGE_MONTHS = 6;
const RENEWAL_REMINDER_DAYS = 60;

type CoverageDates = Pick<
  InsuranceCoverageTerm,
  'enrolledOn' | 'validUntil' | 'suspendedOn'
>;

export function getInsuranceValidUntil(enrolledOn: string): string {
  const enrollment = parseDateOnly(enrolledOn);
  const endDate = new Date(enrollment.utcTimestamp);

  // Day zero of the following month gives the last day of the target month.
  endDate.setUTCMonth(endDate.getUTCMonth() + COVERAGE_MONTHS + 1, 0);
  endDate.setUTCDate(Math.min(enrollment.day, endDate.getUTCDate()));

  const [validUntil] = endDate.toISOString().split('T');
  return parseDateOnly(validUntil).value;
}

export function getInsuranceCoverageState(term: CoverageDates, asOf: string) {
  if (term.suspendedOn && term.suspendedOn <= asOf) {
    return { status: 'Suspended', showRenewalReminder: false } as const;
  }
  if (asOf < term.enrolledOn) {
    return { status: 'Upcoming', showRenewalReminder: false } as const;
  }
  if (asOf > term.validUntil) {
    return { status: 'Expired', showRenewalReminder: false } as const;
  }

  const daysRemaining = differenceInDateOnlyDays(asOf, term.validUntil);
  return {
    status: 'Active',
    daysRemaining,
    showRenewalReminder: daysRemaining < RENEWAL_REMINDER_DAYS,
  } as const;
}
