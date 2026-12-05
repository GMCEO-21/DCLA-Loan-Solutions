import { useQuery } from "react-query";
import { InsuranceAPI, insuranceKeys } from "../api";
import type { InsuranceMembershipQuery, InsurancePageQuery } from "../types";

export function useInsuranceList(query: InsuranceMembershipQuery = {}) {
  return useQuery(insuranceKeys.list(query), ({ signal }) =>
    InsuranceAPI.getAll(query, signal),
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
