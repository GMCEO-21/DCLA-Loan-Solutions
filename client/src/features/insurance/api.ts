import api from "@utils/api";
import type {
  InsuranceBorrowerQuery,
  InsuranceCoverageTerm,
  InsuranceCoverageSummary,
  InsuranceMemberStatus,
  InsuranceMembership,
  InsuranceMembershipFilters,
  InsuranceMembershipQuery,
  InsurancePage,
  InsurancePageQuery,
  InsurancePagedResult,
  InsurancePremiumSummary,
  InsuranceReloanReminderResponse,
  InsuranceRequest,
  InsuranceRequestMember,
  InsuranceRequestMemberQuery,
  InsuranceRequestQuery,
  SubmitInsuranceRequestInput,
} from "./types";

const MAX_PAGE_LIMIT = 100;
const MAX_PAGE = Math.floor(Number.MAX_SAFE_INTEGER / MAX_PAGE_LIMIT);
const REQUESTS_PATH = "/insurance/requests";

type InsuranceViewer = { id: string; role: string } | null;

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

function membershipFilters(query: InsuranceMembershipFilters) {
  return {
    search: query.search?.trim() || undefined,
    centerId: query.centerId?.trim() || undefined,
  };
}

function borrowerParams(query: InsuranceBorrowerQuery) {
  return { ...pageParams(query), ...membershipFilters(query) };
}

function requestMemberParams(query: InsuranceRequestMemberQuery) {
  return { ...borrowerParams(query), memberId: query.memberId };
}

function membershipParams(query: InsuranceMembershipQuery) {
  return {
    ...borrowerParams(query),
    sortBy: query.sortBy,
    sortDirection: query.sortDirection,
    coverage: query.coverage,
  };
}

function requestParams(query: InsuranceRequestQuery) {
  return {
    ...pageParams(query),
    status: query.status,
    sortBy: query.sortBy,
    sortDirection: query.sortDirection,
  };
}

const membershipListsKey = ["insurance", "memberships"] as const;
const termsKey = ["insurance", "terms"] as const;
const reloanRemindersKey = ["insurance", "reloan-reminder"] as const;
const premiumSummariesKey = ["insurance", "premium-summary"] as const;
const coverageSummariesKey = ["insurance", "coverage-summary"] as const;
const memberStatusKey = ["insurance", "member-status"] as const;
const requestListsKey = ["insurance", "requests"] as const;
const requestMemberListsKey = ["insurance", "request-members"] as const;

export const insuranceKeys = {
  membershipLists: membershipListsKey,
  list: (query: InsuranceMembershipQuery, viewer: InsuranceViewer = null) =>
    [
      ...membershipListsKey,
      viewer?.id ?? null,
      viewer?.role ?? null,
      membershipParams(query),
    ] as const,
  memberTerms: (memberId: string | null | undefined) =>
    [...termsKey, memberId || null] as const,
  terms: (memberId: string | null | undefined, query: InsurancePageQuery) =>
    [...termsKey, memberId || null, pageParams(query)] as const,
  reloanReminders: reloanRemindersKey,
  reloanReminder: (loanId: string) => [...reloanRemindersKey, loanId] as const,
  premiumSummaries: premiumSummariesKey,
  premiumSummary: (query: InsuranceMembershipFilters) =>
    [...premiumSummariesKey, membershipFilters(query)] as const,
  coverageSummaries: coverageSummariesKey,
  coverageSummary: (query: InsuranceMembershipFilters) =>
    [...coverageSummariesKey, membershipFilters(query)] as const,
  memberStatuses: memberStatusKey,
  memberStatus: (memberId: string, viewer: InsuranceViewer) =>
    [
      ...memberStatusKey,
      memberId,
      viewer?.id ?? null,
      viewer?.role ?? null,
    ] as const,
  requestLists: requestListsKey,
  requests: (query: InsuranceRequestQuery, viewer: InsuranceViewer) =>
    [
      ...requestListsKey,
      viewer?.id ?? null,
      viewer?.role ?? null,
      requestParams(query),
    ] as const,
  requestMemberLists: requestMemberListsKey,
  requestMembers: (
    query: InsuranceRequestMemberQuery,
    viewer: InsuranceViewer,
  ) =>
    [
      ...requestMemberListsKey,
      viewer?.id ?? null,
      viewer?.role ?? null,
      requestMemberParams(query),
    ] as const,
};

export const InsuranceAPI = {
  async getCoverageSummary(
    query: InsuranceMembershipFilters,
    signal?: AbortSignal,
  ) {
    const response = await api.get<InsuranceCoverageSummary>(
      "/insurance/coverage-summary",
      {
        params: membershipFilters(query),
        signal,
      },
    );
    return response.data;
  },

  async getMemberStatus(memberId: string, signal?: AbortSignal) {
    const response = await api.get<InsuranceMemberStatus>(
      `/insurance/${encodeURIComponent(memberId)}/status`,
      { signal },
    );
    return response.data;
  },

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

  async getPremiumSummary(
    query: InsuranceMembershipFilters = {},
    signal?: AbortSignal,
  ) {
    const response = await api.get<InsurancePremiumSummary>(
      "/insurance/premium-summary",
      { params: membershipFilters(query), signal },
    );
    return response.data;
  },

  async getRequests(query: InsuranceRequestQuery = {}, signal?: AbortSignal) {
    const response = await api.get<InsurancePagedResult<InsuranceRequest>>(
      REQUESTS_PATH,
      { params: requestParams(query), signal },
    );
    return response.data;
  },

  async getRequestMembers(
    query: InsuranceRequestMemberQuery = {},
    signal?: AbortSignal,
  ) {
    const response = await api.get<
      InsurancePagedResult<InsuranceRequestMember>
    >(`${REQUESTS_PATH}/members`, {
      params: requestMemberParams(query),
      signal,
    });
    return response.data;
  },

  async submitRequest(input: SubmitInsuranceRequestInput) {
    const response = await api.post<InsuranceRequest>(REQUESTS_PATH, input);
    return response.data;
  },

  async approveRequest(requestId: string) {
    const response = await api.post<InsuranceRequest>(
      `${REQUESTS_PATH}/${encodeURIComponent(requestId)}/approve`,
      {},
    );
    return response.data;
  },

  async rejectRequest(requestId: string) {
    const response = await api.post<InsuranceRequest>(
      `${REQUESTS_PATH}/${encodeURIComponent(requestId)}/reject`,
      {},
    );
    return response.data;
  },
};
