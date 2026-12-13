const COVERAGE_DAYS = 180;
const RENEWAL_REMINDER_DAYS = 60;
const MILLISECONDS_PER_DAY = 86_400_000;

export function getCoverageDaysRemaining(validUntil: string, asOf: string) {
  return (Date.parse(validUntil) - Date.parse(asOf)) / MILLISECONDS_PER_DAY;
}
export type CoverageDates = {
  enrolledOn: string;
  validUntil: string;
  suspendedOn?: string;
};

export function getValidUntil(enrolledOn: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(enrolledOn)) return "";

  const validUntil = new Date(`${enrolledOn}T00:00:00Z`);
  if (
    Number.isNaN(validUntil.getTime()) ||
    validUntil.getUTCFullYear() === 0 ||
    validUntil.toISOString().slice(0, 10) !== enrolledOn
  ) {
    return "";
  }
  validUntil.setUTCDate(validUntil.getUTCDate() + COVERAGE_DAYS);
  return validUntil.getUTCFullYear() > 9999
    ? ""
    : validUntil.toISOString().slice(0, 10);
}

export function getCoverageState(term: CoverageDates, asOf: string) {
  if (term.suspendedOn && term.suspendedOn <= asOf) {
    return { status: "Suspended", showRenewalReminder: false } as const;
  }
  if (asOf < term.enrolledOn) {
    return { status: "Upcoming", showRenewalReminder: false } as const;
  }
  if (asOf > term.validUntil) {
    return { status: "Expired", showRenewalReminder: false } as const;
  }

  const daysRemaining = getCoverageDaysRemaining(term.validUntil, asOf);

  return {
    status: "Active",
    showRenewalReminder: daysRemaining < RENEWAL_REMINDER_DAYS,
  } as const;
}
