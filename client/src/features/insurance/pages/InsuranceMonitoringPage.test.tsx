import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { AxiosError } from "axios";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "@utils/api";
import type { InsuranceCoverageTerm, InsuranceMembership } from "../types";
import InsuranceMonitoringPage from "./InsuranceMonitoringPage";

vi.mock("@components/layout/PrivateLayout", () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@utils/api", () => ({ default: { get: vi.fn() } }));

const center = { id: "center-1", name: "Mabini Center" };
const summaryPath = "/insurance/premium-summary";
const term: InsuranceCoverageTerm = {
  id: "term-1",
  enrolledOn: "2026-12-04",
  validUntil: "2027-06-04",
  suspendedOn: null,
  recordedPremium: "400.25",
  status: "Active",
  showRenewalReminder: true,
};
const ada: InsuranceMembership = {
  memberId: "member-1",
  borrowerName: "Ada Rivera",
  centerId: center.id,
  centerName: center.name,
  membershipNumber: "INS-0104",
  latestTerm: term,
};
const ben: InsuranceMembership = {
  memberId: "member-2",
  borrowerName: "Ben Santos",
  centerId: null,
  centerName: null,
  membershipNumber: "INS-0127",
  latestTerm: null,
};

function page<T>(items: T[], options: { page?: number; total?: number } = {}) {
  const total = options.total ?? items.length;
  return {
    data: {
      items,
      page: options.page ?? 1,
      limit: 10,
      total,
      totalPages: Math.ceil(total / 10) || 1,
      asOf: "2027-04-06",
    },
  };
}

function premiumSummary(totalRecordedPremium = "0.00") {
  return { data: { totalRecordedPremium } };
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <InsuranceMonitoringPage />
    </QueryClientProvider>,
  );
}

const get = vi.mocked(api.get);

describe("Insurance monitoring API integration", () => {
  beforeEach(() => {
    get.mockReset();
  });

  it("requests filtered pages from the server and resets pagination on filter changes", async () => {
    get.mockImplementation(async (url, config) => {
      if (url === "/centers/options") return { data: [center] };
      if (url === summaryPath) {
        if (config?.params?.centerId) return premiumSummary("400.25");
        if (config?.params?.search) return premiumSummary("690.25");
        return premiumSummary("8970.25");
      }
      if (url !== "/insurance") throw new Error(`Unexpected request ${url}`);
      if (config?.params?.search) return page([ada]);
      return config?.params?.page === 2
        ? page([ben], { page: 2, total: 11 })
        : page([ada], { total: 11 });
    });

    renderPage();
    const firstRow = await screen.findByRole("row", { name: /Ada Rivera/i });
    expect(within(firstRow).getByText(/400\.25/)).toBeInTheDocument();
    expect(within(firstRow).getByText("Expiring soon")).toBeInTheDocument();
    expect(await screen.findByText(/8,970\.25/)).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Borrower" }),
    ).toHaveAttribute("aria-sort", "ascending");

    fireEvent.click(screen.getByRole("button", { name: /next page/i }));
    const secondRow = await screen.findByRole("row", { name: /Ben Santos/i });
    expect(
      within(secondRow).getByText("No coverage recorded"),
    ).toBeInTheDocument();
    expect(screen.getByText(/8,970\.25/)).toBeInTheDocument();
    expect(screen.getByText("11–11 of 11")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Valid until" }));
    await screen.findByRole("row", { name: /Ada Rivera/i });
    expect(get).toHaveBeenCalledWith(
      "/insurance",
      expect.objectContaining({
        params: expect.objectContaining({
          page: 1,
          sortBy: "validUntil",
          sortDirection: "asc",
        }),
      }),
    );
    expect(
      screen.getByRole("columnheader", { name: "Valid until" }),
    ).toHaveAttribute("aria-sort", "ascending");

    fireEvent.mouseDown(
      screen.getByRole("combobox", { name: "Rows per page" }),
    );
    fireEvent.click(await screen.findByRole("option", { name: "25" }));
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/insurance",
        expect.objectContaining({
          params: expect.objectContaining({
            page: 1,
            limit: 25,
            sortBy: "validUntil",
          }),
        }),
      ),
    );

    fireEvent.change(screen.getByRole("textbox", { name: /search/i }), {
      target: { value: "  INS-0104 " },
    });
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/insurance",
        expect.objectContaining({
          params: expect.objectContaining({ search: "INS-0104", page: 1 }),
        }),
      ),
    );
    expect(await screen.findByText(/690\.25/)).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Center" }));
    fireEvent.click(await screen.findByRole("option", { name: center.name }));
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/insurance",
        expect.objectContaining({
          params: expect.objectContaining({ centerId: center.id, page: 1 }),
        }),
      ),
    );
    expect(get).toHaveBeenCalledWith(
      summaryPath,
      expect.objectContaining({
        params: { search: "INS-0104", centerId: center.id },
      }),
    );
    const total = await screen.findByText(
      /^Total recorded insurance payments for matching records$/,
    );
    expect(await within(total).findByText(/400\.25/)).toBeInTheDocument();
  });

  it("loads coverage history on demand and keeps members separate if an old request finishes late", async () => {
    let resolveAda: (
      value: ReturnType<typeof page<InsuranceCoverageTerm>>,
    ) => void = () => undefined;
    const pendingAda = new Promise<
      ReturnType<typeof page<InsuranceCoverageTerm>>
    >((resolve) => {
      resolveAda = resolve;
    });
    let adaSignal: AbortSignal | undefined;
    get.mockImplementation(async (url, config) => {
      if (url === "/centers/options") return { data: [] };
      if (url === summaryPath) return premiumSummary();
      if (url === "/insurance") return page([ada, ben]);
      if (url === `/insurance/${ada.memberId}/terms`) {
        adaSignal = config?.signal as AbortSignal | undefined;
        return pendingAda;
      }
      if (url === `/insurance/${ben.memberId}/terms`) return page([]);
      throw new Error(`Unexpected request ${url}`);
    });

    renderPage();
    const adaHistory = await screen.findByRole("button", {
      name: "View history for Ada Rivera",
    });
    expect(get).not.toHaveBeenCalledWith(
      expect.stringContaining("/terms"),
      expect.anything(),
    );

    fireEvent.click(adaHistory);
    const firstDialog = await screen.findByRole("dialog", {
      name: "Coverage history",
    });
    await waitFor(() => expect(adaSignal).toBeDefined());
    fireEvent.click(within(firstDialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(firstDialog).not.toBeInTheDocument());
    expect(adaSignal?.aborted).toBe(true);

    fireEvent.click(
      screen.getByRole("button", { name: "View history for Ben Santos" }),
    );
    const secondDialog = await screen.findByRole("dialog", {
      name: "Coverage history",
    });
    expect(
      await within(secondDialog).findByText(/no coverage/i),
    ).toBeInTheDocument();
    await act(async () => resolveAda(page([term])));
    expect(within(secondDialog).queryByText(/400\.25/)).not.toBeInTheDocument();
    expect(
      within(secondDialog).queryByRole("button", { name: /view proof/i }),
    ).not.toBeInTheDocument();
  });

  it("offers a reprint for a suspended historical term", async () => {
    const previous: InsuranceCoverageTerm = {
      id: "term-2",
      enrolledOn: "2026-01-31",
      validUntil: "2026-07-31",
      suspendedOn: "2026-06-20",
      recordedPremium: "380.00",
      status: "Suspended",
      showRenewalReminder: false,
    };
    get.mockImplementation(async (url) => {
      if (url === "/centers/options") return { data: [] };
      if (url === summaryPath) return premiumSummary("780.25");
      if (url === "/insurance") return page([ada]);
      if (url === `/insurance/${ada.memberId}/terms`)
        return page([term, previous]);
      throw new Error(`Unexpected request ${url}`);
    });

    renderPage();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "View history for Ada Rivera",
      }),
    );
    const history = screen.getByRole("dialog", { name: "Coverage history" });
    const previousRow = await within(history).findByRole("row", {
      name: /suspended/i,
    });
    expect(
      within(previousRow).getByRole("button", {
        name: /view proof for Ada Rivera, 2026-01-31/i,
      }),
    ).toBeInTheDocument();
  });

  it("shows a retryable error and handles a successful empty response", async () => {
    let failed = false;
    get.mockImplementation(async (url) => {
      if (url === "/centers/options") return { data: [] };
      if (url === summaryPath) return premiumSummary();
      if (!failed) {
        failed = true;
        throw new AxiosError("Network Error");
      }
      return page([]);
    });

    renderPage();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/unable to connect/i);
    fireEvent.click(within(alert).getByRole("button", { name: /retry/i }));
    expect(
      await screen.findByText(/no insurance (memberships|records)/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps coverage history available while retrying a failed payment total", async () => {
    let summaryFailed = false;
    get.mockImplementation(async (url) => {
      if (url === "/centers/options") return { data: [] };
      if (url === "/insurance") return page([ada]);
      if (url === summaryPath && summaryFailed) return premiumSummary("450.00");
      if (url === summaryPath) {
        summaryFailed = true;
        throw new AxiosError("Network Error");
      }
      throw new Error(`Unexpected request ${url}`);
    });

    renderPage();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/unable to load the total/i);
    expect(
      await screen.findByRole("button", {
        name: "View history for Ada Rivera",
      }),
    ).toBeEnabled();
    fireEvent.click(within(alert).getByRole("button", { name: /retry/i }));
    expect(await screen.findByText(/450\.00/)).toBeInTheDocument();
  });
});
