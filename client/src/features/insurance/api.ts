import api from "@utils/api";
import type {
  InsuranceCoverageTerm,
  InsuranceMembership,
  InsuranceMembershipQuery,
  InsurancePage,
  InsurancePageQuery,
  InsuranceReloanReminderResponse,
} from "./types";

const MAX_PAGE_LIMIT = 100;
const MAX_PAGE = Math.floor(Number.MAX_SAFE_INTEGER / MAX_PAGE_LIMIT);

function pageParams({ page = 1, limit = 10 }: InsurancePageQuery) {
  return {
    page: Number.isFinite(page)
      ? Math.max(1, Math.min(MAX_PAGE, Math.trunc(page)))
      : 1,
    limit: Number.isFinite(limit)
      ? Math.max(1, Math.min(MAX_PAGE_LIMIT, Math.trunc(limit)))
      : 10,
  };
}

function membershipParams(query: InsuranceMembershipQuery) {
  return {
    ...pageParams(query),
    search: query.search?.trim() || undefined,
    centerId: query.centerId?.trim() || undefined,
  };
}

export const insuranceKeys = {
  list: (query: InsuranceMembershipQuery) =>
    ["insurance", "memberships", membershipParams(query)] as const,
  terms: (memberId: string | null | undefined, query: InsurancePageQuery) =>
    ["insurance", "terms", memberId || null, pageParams(query)] as const,
  reloanReminder: (loanId: string) =>
    ["insurance", "reloan-reminder", loanId] as const,
};

export const InsuranceAPI = {
  async getAll(query: InsuranceMembershipQuery = {}, signal?: AbortSignal) {
    const response = await api.get<InsurancePage<InsuranceMembership>>(
      "/insurance",
      { params: membershipParams(query), signal },
    );
    return response.data;
  },

  async getTerms(
    memberId: string,
    query: InsurancePageQuery = {},
    signal?: AbortSignal,
  ) {
    const response = await api.get<InsurancePage<InsuranceCoverageTerm>>(
      `/insurance/${encodeURIComponent(memberId)}/terms`,
      { params: pageParams(query), signal },
    );
    return response.data;
  },

  async getReloanReminder(loanId: string, signal?: AbortSignal) {
    const response = await api.get<InsuranceReloanReminderResponse>(
      `/insurance/reloan-reminder/${encodeURIComponent(loanId)}`,
      { signal },
    );
    return response.data;
  },
};
