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

type InsuranceBorrower = {
  memberId: string;
  borrowerName: string;
  centerId: string | null;
  centerName: string | null;
};

export type InsuranceMembership = InsuranceBorrower & {
  membershipNumber: string;
  latestTerm: InsuranceCoverageTerm | null;
};

export type InsurancePagedResult<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type InsurancePage<T> = InsurancePagedResult<T> & {
  asOf: string;
};

export type InsurancePageQuery = {
  page?: number;
  limit?: number;
};

export type InsuranceSort<Field extends string> = {
  sortBy: Field;
  sortDirection: "asc" | "desc";
};

export type InsuranceMembershipSortField =
  | "borrower"
  | "center"
  | "membershipNumber"
  | "enrolledOn"
  | "validUntil";

export type InsuranceRequestSortField = "borrower" | "proposedOn" | "createdAt";

export type InsuranceMembershipFilters = {
  search?: string;
  centerId?: string;
};

export type InsuranceBorrowerQuery = InsurancePageQuery &
  InsuranceMembershipFilters;

export type InsuranceMembershipQuery = InsuranceBorrowerQuery &
  Partial<InsuranceSort<InsuranceMembershipSortField>> & {
    coverage?: InsuranceCoverageFilter;
  };

export type InsuranceCoverageFilter = "covered" | "expiringSoon" | "expired";

export type InsuranceCoverageSummary = Record<InsuranceCoverageFilter, number>;

export type InsuranceMemberStatus = {
  asOf: string;
  membershipNumber: string | null;
  term: InsuranceCoverageTerm | null;
};

export type InsuranceReloanReminderResponse = {
  reminder: { validUntil: string; daysRemaining: number } | null;
};

export type InsurancePremiumSummary = {
  totalRecordedPremium: string;
};

export type InsuranceRequestKind = "enrollment" | "renewal";

export type InsuranceRequestStatus = "pending" | "approved" | "rejected";

export type InsuranceRequestMemberQuery = InsuranceBorrowerQuery & {
  memberId?: string;
};

export type InsuranceRequestQuery = InsurancePageQuery &
  Partial<InsuranceSort<InsuranceRequestSortField>> & {
    status?: InsuranceRequestStatus;
  };

export type InsuranceTermSummary = Pick<
  InsuranceCoverageTerm,
  "id" | "enrolledOn" | "validUntil" | "suspendedOn"
>;

type InsuranceRequestBorrower = InsuranceBorrower & {
  membershipNumber: string | null;
};

export type InsuranceRequestMember = InsuranceRequestBorrower & {
  latestTerm: InsuranceTermSummary | null;
};

export type InsuranceRequest = InsuranceRequestBorrower & {
  id: string;
  kind: InsuranceRequestKind;
  status: InsuranceRequestStatus;
  proposedOn: string | null;
  existingMembershipNumber?: string | null;
  existingValidUntil?: string | null;
  recordedPremium: string | null;
  createdAt: string;
  submittedById: string;
  submittedByName: string;
  decidedById: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  expectedTerm: InsuranceTermSummary | null;
  approvedTerm: InsuranceTermSummary | null;
};

export type SubmitInsuranceRequestInput = {
  memberId: string;
  proposedOn: string;
  recordedPremium?: string | null;
} & (
  | {
      kind: "enrollment";
      expectedTermId?: never;
      existingMembershipNumber?: string;
      existingValidUntil?: string;
    }
  | {
      kind: "renewal";
      expectedTermId: string;
      existingMembershipNumber?: never;
      existingValidUntil?: never;
    }
);
