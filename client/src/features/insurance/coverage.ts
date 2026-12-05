const COVERAGE_MONTHS = 6;
const RENEWAL_REMINDER_DAYS = 60;
const MILLISECONDS_PER_DAY = 86_400_000;

export type CoverageDates = {
  enrolledOn: string;
  validUntil: string;
  suspendedOn?: string;
};

export function getValidUntil(enrolledOn: string): string {
  const lastDayOfTargetMonth = new Date(enrolledOn);
  const enrollmentDay = lastDayOfTargetMonth.getUTCDate();
  // Day zero of the following month gives the target month's last day.
  lastDayOfTargetMonth.setUTCMonth(
    lastDayOfTargetMonth.getUTCMonth() + COVERAGE_MONTHS + 1,
    0,
  );
  lastDayOfTargetMonth.setUTCDate(
    Math.min(enrollmentDay, lastDayOfTargetMonth.getUTCDate()),
  );
  return lastDayOfTargetMonth.toISOString().slice(0, 10);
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

  const daysRemaining =
    (Date.parse(term.validUntil) - Date.parse(asOf)) / MILLISECONDS_PER_DAY;

  return {
    status: "Active",
    showRenewalReminder: daysRemaining < RENEWAL_REMINDER_DAYS,
  } as const;
}
