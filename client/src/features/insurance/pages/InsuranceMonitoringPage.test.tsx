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
import { useAuthStore } from "@features/auth/authStore";
import type { InsuranceCoverageTerm, InsuranceMembership } from "../types";
import InsuranceMonitoringPage from "./InsuranceMonitoringPage";

vi.mock("@components/layout/PrivateLayout", () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@utils/api", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const center = { id: "center-1", name: "Mabini Center" };
const summaryPath = "/insurance/premium-summary";
const coveragePath = "/insurance/coverage-summary";
const coverageTotals = { data: { covered: 1, expiringSoon: 1, expired: 0 } };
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

function renderPage(role = "admin") {
  useAuthStore.setState({
    user: { id: "staff-1", email: "staff@example.test", role },
  });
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
const post = vi.mocked(api.post);

describe("Insurance monitoring API integration", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("lets a cashier open the expiry queue and inspect a member without payment or history access", async () => {
    get.mockImplementation(async (url) => {
      if (url === coveragePath) return coverageTotals;
      if (url === "/centers/options") return { data: [center] };
      if (url === "/insurance") return page([ada]);
      if (url === `/insurance/${ada.memberId}/status`) {
        return {
          data: {
            asOf: "2027-04-06",
            membershipNumber: ada.membershipNumber,
            term,
          },
        };
      }
      throw new Error(`Unexpected request ${url}`);
    });

    renderPage("cashier");
    const summary = screen.getByRole("region", {
      name: "Coverage summary for matching members",
    });
    const expiry = within(summary).getByRole("button", {
      name: /^expiring soon/i,
    });
    expect(await within(expiry).findByText("1")).toBeVisible();
    fireEvent.click(expiry);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/insurance",
        expect.objectContaining({
          params: expect.objectContaining({
            coverage: "expiringSoon",
            sortBy: "validUntil",
            sortDirection: "asc",
            page: 1,
          }),
        }),
      ),
    );
    expect(
      screen.queryByText("Recorded insurance payments"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /view insurance history/i }),
    ).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith(summaryPath, expect.anything());

    fireEvent.click(
      await screen.findByRole("button", { name: ada.borrowerName }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Insurance status",
    });
    expect(await within(dialog).findByText("59 days left")).toBeVisible();
    expect(within(dialog).getByText("Jun 4, 2027")).toBeVisible();
  });

  it.each(["cashier", "admin"])(
    "submits a renewal for the selected expiring member as %s",
    async (role) => {
      get.mockImplementation(async (url) => {
        if (url === coveragePath) return coverageTotals;
        if (url === summaryPath) return premiumSummary();
        if (url === "/centers/options") return { data: [center] };
        if (url === "/insurance") {
          return page([
            ada,
            { ...ben, latestTerm: { ...term, showRenewalReminder: false } },
          ]);
        }
        if (url === "/insurance/requests/members") return page([ada]);
        throw new Error(`Unexpected request ${url}`);
      });
      post.mockResolvedValue({ data: { status: "pending" } });
      renderPage(role);

      const table = screen.getByRole("table", { name: "Insurance records" });
      const renewal = await within(table).findByRole("button", {
        name: "Request renewal for Ada Rivera",
      });
      expect(
        within(table)
          .getAllByRole("columnheader")
          .map((cell) => cell.textContent),
      ).toEqual([
        "Borrower",
        "Status",
        "Center",
        "Membership number",
        ...(role === "admin" ? ["Recorded payment"] : []),
        "Enrollment date",
        "Valid until",
        "Actions",
      ]);
      const expiring = within(table).getByRole("row", { name: /Ada Rivera/ });
      const statusCell = within(expiring).getByRole("cell", {
        name: /expiring soon/i,
      });
      expect(statusCell).toHaveTextContent("59 days left");
      expect(within(statusCell).queryByRole("button")).not.toBeInTheDocument();
      const actions = within(expiring).getAllByRole("cell").at(-1)!;
      expect(actions).toContainElement(renewal);
      const active = within(table).getByRole("row", { name: /Ben Santos/ });
      const activeActions = within(active).getAllByRole("cell").at(-1)!;
      if (role === "admin") {
        expect(
          within(actions).getByRole("button", {
            name: "View insurance history for Ada Rivera",
          }),
        ).toHaveTextContent("History");
        expect(
          within(activeActions).getByRole("button", {
            name: "View insurance history for Ben Santos",
          }),
        ).toBeVisible();
      } else {
        expect(
          within(actions).queryByRole("button", { name: /history/i }),
        ).not.toBeInTheDocument();
        expect(activeActions).toHaveTextContent("—");
      }

      fireEvent.click(renewal);
      const dialog = await screen.findByRole("dialog", {
        name: "Request insurance renewal",
      });
      expect(await within(dialog).findByText("Ada Rivera")).toBeVisible();
      expect(get).toHaveBeenCalledWith(
        "/insurance/requests/members",
        expect.objectContaining({
          params: expect.objectContaining({ memberId: ada.memberId, limit: 1 }),
        }),
      );
      expect(post).not.toHaveBeenCalled();
      expect(within(dialog).getByLabelText(/insurance payment/i)).toHaveValue(
        "",
      );
      fireEvent.change(within(dialog).getByLabelText(/coverage start date/i), {
        target: { value: "2027-05-20" },
      });
      expect(within(dialog).getByLabelText("Valid until")).toHaveValue(
        "2027-11-16",
      );
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Submit request" }),
      );
      expect(
        await screen.findByText("Renewal request submitted for confirmation."),
      ).toBeVisible();
      expect(post).toHaveBeenCalledExactlyOnceWith("/insurance/requests", {
        memberId: ada.memberId,
        kind: "renewal",
        expectedTermId: term.id,
        proposedOn: "2027-05-20",
        recordedPremium: null,
      });
      expect(
        screen.queryByRole("button", {
          name: "Request renewal for Ben Santos",
        }),
      ).not.toBeInTheDocument();
    },
  );

  it("blocks a second submit while a renewal is sending and shows the existing error", async () => {
    get.mockImplementation(async (url) => {
      if (url === coveragePath) return coverageTotals;
      if (url === "/centers/options") return { data: [center] };
      if (url === "/insurance" || url === "/insurance/requests/members") {
        return page([ada]);
      }
      throw new Error(`Unexpected request ${url}`);
    });
    let failSubmission!: (error: Error) => void;
    post.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          failSubmission = reject;
        }),
    );
    renderPage("cashier");

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Request renewal for Ada Rivera",
      }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Request insurance renewal",
    });
    const submit = await within(dialog).findByRole("button", {
      name: "Submit request",
    });
    fireEvent.change(within(dialog).getByLabelText(/coverage start date/i), {
      target: { value: "2027-05-20" },
    });
    fireEvent.click(submit);
    const sending = await within(dialog).findByRole("button", {
      name: "Submitting…",
    });
    expect(sending).toBeDisabled();
    fireEvent.click(sending);
    expect(post).toHaveBeenCalledOnce();

    failSubmission(new AxiosError("Network Error"));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /unable to connect/i,
    );
    expect(
      within(dialog).getByRole("button", { name: "Submit request" }),
    ).toBeEnabled();
    expect(
      screen.queryByText("Renewal request submitted for confirmation."),
    ).not.toBeInTheDocument();
  });

  it("stops a shortcut for a term that has already been replaced by a newer term", async () => {
    get.mockImplementation(async (url) => {
      if (url === coveragePath) return coverageTotals;
      if (url === "/centers/options") return { data: [center] };
      if (url === "/insurance") return page([ada]);
      if (url === "/insurance/requests/members") {
        return page([{ ...ada, latestTerm: { ...term, id: "newer-term" } }]);
      }
      throw new Error(`Unexpected request ${url}`);
    });
    renderPage("cashier");

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Request renewal for Ada Rivera",
      }),
    );
    expect(
      await screen.findByText(/this coverage term is no longer the latest/i),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Submit request" }),
    ).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it.each(["loan processor", "manager"])(
    "shows expiry without the renewal shortcut for %s",
    async (role) => {
      get.mockImplementation(async (url) => {
        if (url === coveragePath) return coverageTotals;
        if (url === summaryPath) return premiumSummary();
        if (url === "/centers/options") return { data: [center] };
        if (url === "/insurance") return page([ada]);
        throw new Error(`Unexpected request ${url}`);
      });
      renderPage(role);

      const row = await screen.findByRole("row", { name: /Ada Rivera/i });
      expect(within(row).getByText("Expiring soon")).toBeVisible();
      expect(
        within(row).queryByRole("button", { name: /request renewal/i }),
      ).not.toBeInTheDocument();
    },
  );

  it("requests filtered pages from the server and resets pagination on filter changes", async () => {
    get.mockImplementation(async (url, config) => {
      if (url === coveragePath) return coverageTotals;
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
    const totals = screen.getByRole("region", {
      name: "Coverage summary for matching members",
    });
    expect(await within(totals).findByText(/400\.25/)).toBeInTheDocument();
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
      if (url === coveragePath) return coverageTotals;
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
      name: "View insurance history for Ada Rivera",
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
      screen.getByRole("button", {
        name: "View insurance history for Ben Santos",
      }),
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
      if (url === coveragePath) return coverageTotals;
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
        name: "View insurance history for Ada Rivera",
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
      if (url === coveragePath) return coverageTotals;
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

  it.each([
    ["admin", 8],
    ["cashier", 7],
    ["loan processor", 6],
  ] as const)(
    "spans every visible column while loading and empty as %s",
    async (role, columns) => {
      get.mockImplementation(async (url) => {
        if (url === coveragePath) return coverageTotals;
        if (url === summaryPath) return premiumSummary();
        if (url === "/centers/options") return { data: [] };
        return page([]);
      });
      renderPage(role);

      const table = within(
        screen.getByRole("table", { name: "Insurance records" }),
      );
      expect(
        table.getByRole("cell", { name: /loading insurance records/i }),
      ).toHaveAttribute("colspan", String(columns));
      expect(
        await table.findByRole("cell", { name: "No insurance records." }),
      ).toHaveAttribute("colspan", String(columns));
    },
  );

  it("keeps coverage history available while retrying a failed payment total", async () => {
    let summaryFailed = false;
    get.mockImplementation(async (url) => {
      if (url === coveragePath) return coverageTotals;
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
        name: "View insurance history for Ada Rivera",
      }),
    ).toBeEnabled();
    fireEvent.click(within(alert).getByRole("button", { name: /retry/i }));
    expect(await screen.findByText(/450\.00/)).toBeInTheDocument();
  });
});
