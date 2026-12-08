import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@features/auth/authStore";
import api from "@utils/api";
import type { User } from "../../../types/auth";
import { insuranceKeys } from "../api";
import {
  useApproveInsuranceRequest,
  useInsuranceRequests,
} from "./useInsurance";

vi.mock("@utils/api", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const viewer: User = {
  id: "staff-1",
  firstName: "Rita",
  lastName: "Ramos",
  email: "rita@example.com",
  role: "manager",
};

function createHarness() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, cacheTime: Infinity } },
  });
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }
  return { queryClient, wrapper };
}

afterEach(() => {
  useAuthStore.setState({ user: null });
  vi.resetAllMocks();
});

describe("Insurance workflow queries", () => {
  it("scopes request history to the current viewer and role", async () => {
    const { wrapper } = createHarness();
    const list = (ids: string[]) => ({
      data: {
        items: ids.map((id) => ({ id })),
        total: ids.length,
        page: 1,
        limit: 10,
        totalPages: 1,
      },
    });
    vi.mocked(api.get)
      .mockResolvedValueOnce(list(["manager-request"]))
      .mockResolvedValueOnce(list(["cashier-request"]))
      .mockResolvedValueOnce(list([]));

    useAuthStore.setState({ user: viewer });
    const { result } = renderHook(() => useInsuranceRequests(), { wrapper });
    await waitFor(() =>
      expect(result.current.data?.items[0]?.id).toBe("manager-request"),
    );

    act(() => useAuthStore.setState({ user: { ...viewer, role: "cashier" } }));
    expect(result.current.data).toBeUndefined();
    await waitFor(() =>
      expect(result.current.data?.items[0]?.id).toBe("cashier-request"),
    );

    act(() =>
      useAuthStore.setState({
        user: { ...viewer, id: "staff-2", role: "cashier" },
      }),
    );
    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data?.items).toEqual([]));
    expect(api.get).toHaveBeenCalledTimes(3);
  });

  it("invalidates the coverage and workflow reads affected by approval", async () => {
    const { queryClient, wrapper } = createHarness();
    const memberId = "updated-member";
    const affectedKeys = [
      insuranceKeys.requests({ status: "pending", page: 2 }, viewer),
      insuranceKeys.requestMembers({ search: "Ramos" }, viewer),
      insuranceKeys.list({ search: "Ramos", page: 2 }),
      insuranceKeys.terms(memberId, { page: 2 }),
      insuranceKeys.premiumSummary({ centerId: "center-1" }),
      insuranceKeys.reloanReminder("loan-1"),
    ];
    const otherMemberHistory = insuranceKeys.terms("other-member", {});
    for (const key of [...affectedKeys, otherMemberHistory]) {
      queryClient.setQueryData(key, []);
    }

    vi.mocked(api.post).mockResolvedValue({
      data: { id: "request-1", memberId },
    });
    const { result } = renderHook(() => useApproveInsuranceRequest(), {
      wrapper,
    });
    await act(async () => {
      await result.current.mutateAsync("request-1");
    });

    expect(api.post).toHaveBeenCalledWith(
      "/insurance/requests/request-1/approve",
      {},
    );
    for (const key of affectedKeys) {
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
    }
    expect(queryClient.getQueryState(otherMemberHistory)?.isInvalidated).toBe(
      false,
    );
  });
});
