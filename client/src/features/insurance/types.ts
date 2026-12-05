export type InsuranceCoverageStatus =
  | "Active"
  | "Expired"
  | "Suspended"
  | "Upcoming";

export type InsuranceCoverageTerm = {
  id: string;
  enrolledOn: string;
  validUntil: string;
  suspendedOn: string | null;
  recordedPremium: string | null;
  status: InsuranceCoverageStatus;
  showRenewalReminder: boolean;
};

export type InsuranceMembership = {
  memberId: string;
  borrowerName: string;
  centerId: string | null;
  centerName: string | null;
  membershipNumber: string;
  latestTerm: InsuranceCoverageTerm | null;
};

export type InsurancePage<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  asOf: string;
};

export type InsurancePageQuery = {
  page?: number;
  limit?: number;
};

export type InsuranceMembershipQuery = InsurancePageQuery & {
  search?: string;
  centerId?: string;
};

export type InsuranceReloanReminderResponse = {
  reminder: { validUntil: string; daysRemaining: number } | null;
};
