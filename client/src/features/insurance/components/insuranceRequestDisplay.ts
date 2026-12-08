import type { InsuranceRequestKind, InsuranceRequestStatus } from "../types";

export const requestKindLabels: Record<InsuranceRequestKind, string> = {
  enrollment: "Enrollment",
  renewal: "Renewal",
};

export const requestStatusLabels: Record<InsuranceRequestStatus, string> = {
  pending: "Pending confirmation",
  approved: "Approved",
  rejected: "Rejected",
};

const dateFormatter = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "UTC",
});

const premiumFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

export function formatCoverageDate(date: string | null) {
  return date ? dateFormatter.format(new Date(date)) : "—";
}

export function formatRecordedPremium(premium: string | null) {
  return premium === null ? "—" : premiumFormatter.format(Number(premium));
}
