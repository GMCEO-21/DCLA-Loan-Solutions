import {
  type QueryClient,
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from "react-query";
import { useAuthStore } from "@features/auth/authStore";
import { InsuranceAPI, insuranceKeys } from "../api";
import type {
  InsuranceMembershipFilters,
  InsuranceMembershipQuery,
  InsurancePageQuery,
  InsuranceRequestMemberQuery,
  InsuranceRequestQuery,
} from "../types";

export function useInsuranceList(query: InsuranceMembershipQuery = {}) {
  const viewer = useAuthStore((state) => state.user);
  return useQuery(insuranceKeys.list(query, viewer), ({ signal }) =>
    InsuranceAPI.getAll(query, signal),
  );
}

export function useInsuranceCoverageSummary(query: InsuranceMembershipFilters) {
  return useQuery(insuranceKeys.coverageSummary(query), ({ signal }) =>
    InsuranceAPI.getCoverageSummary(query, signal),
  );
}

export function useInsuranceMemberStatus(memberId: string) {
  const viewer = useAuthStore((state) => state.user);
  return useQuery(insuranceKeys.memberStatus(memberId, viewer), ({ signal }) =>
    InsuranceAPI.getMemberStatus(memberId, signal),
  );
}

export function useInsuranceTerms(
  memberId: string | null | undefined,
  open: boolean,
  query: InsurancePageQuery = {},
) {
  return useQuery(
    insuranceKeys.terms(memberId, query),
    ({ signal }) => {
      if (!memberId || !open) {
        throw new Error("Select a member to view coverage history.");
      }
      return InsuranceAPI.getTerms(memberId, query, signal);
    },
    { enabled: open && Boolean(memberId) },
  );
}

export function useInsurancePremiumSummary(
  query: InsuranceMembershipFilters = {},
  enabled = true,
) {
  return useQuery(
    insuranceKeys.premiumSummary(query),
    ({ signal }) => InsuranceAPI.getPremiumSummary(query, signal),
    { enabled },
  );
}

export function useInsuranceRequests(
  query: InsuranceRequestQuery = {},
  enabled = true,
) {
  const viewer = useAuthStore((state) => state.user);

  return useQuery(
    insuranceKeys.requests(query, viewer),
    ({ signal }) => InsuranceAPI.getRequests(query, signal),
    { enabled: enabled && Boolean(viewer?.id) },
  );
}

export function useInsuranceRequestMembers(
  query: InsuranceRequestMemberQuery = {},
  enabled = true,
) {
  const viewer = useAuthStore((state) => state.user);

  return useQuery(
    insuranceKeys.requestMembers(query, viewer),
    ({ signal }) => InsuranceAPI.getRequestMembers(query, signal),
    { enabled: enabled && Boolean(viewer?.id) },
  );
}

async function refreshInsuranceQueries(
  queryClient: QueryClient,
  keys: QueryKey[],
) {
  await Promise.all(
    keys.map(async (key) => {
      await queryClient.cancelQueries(key);
      await queryClient.invalidateQueries(key);
    }),
  );
}

export function useSubmitInsuranceRequest() {
  const queryClient = useQueryClient();

  return useMutation(InsuranceAPI.submitRequest, {
    onSuccess: () =>
      refreshInsuranceQueries(queryClient, [insuranceKeys.requestLists]),
  });
}

export function useApproveInsuranceRequest() {
  const queryClient = useQueryClient();

  return useMutation(InsuranceAPI.approveRequest, {
    onSuccess: ({ memberId }) =>
      refreshInsuranceQueries(queryClient, [
        insuranceKeys.requestLists,
        insuranceKeys.requestMemberLists,
        insuranceKeys.membershipLists,
        insuranceKeys.memberTerms(memberId),
        insuranceKeys.premiumSummaries,
        insuranceKeys.coverageSummaries,
        [...insuranceKeys.memberStatuses, memberId],
        insuranceKeys.reloanReminders,
      ]),
  });
}

export function useRejectInsuranceRequest() {
  const queryClient = useQueryClient();

  return useMutation(InsuranceAPI.rejectRequest, {
    onSuccess: () =>
      refreshInsuranceQueries(queryClient, [insuranceKeys.requestLists]),
  });
}
