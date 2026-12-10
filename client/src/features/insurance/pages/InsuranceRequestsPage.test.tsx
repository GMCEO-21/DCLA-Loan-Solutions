import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@features/auth/authStore";
import api from "@utils/api";
import { getManilaBusinessDate } from "@utils/dateTime";
import type { InsuranceRequest, InsuranceRequestMember } from "../types";
import InsuranceRequestsPage from "./InsuranceRequestsPage";

vi.mock("@components/layout/PrivateLayout", () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@utils/api", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const requestPath = "/insurance/requests";
const actorId = "staff-1";
const previousTerm = {
  id: "term-1",
  enrolledOn: "2026-12-04",
  validUntil: "2027-06-04",
  suspendedOn: null,
};
const borrower: InsuranceRequestMember = {
  memberId: "member-1",
  borrowerName: "Ada Rivera",
  centerId: "center-1",
  centerName: "Mabini Center",
  membershipNumber: "INS-0104",
  latestTerm: previousTerm,
};
const pending: InsuranceRequest = {
  id: "request-1",
  memberId: borrower.memberId,
  borrowerName: borrower.borrowerName,
  centerId: borrower.centerId,
  centerName: borrower.centerName,
  membershipNumber: borrower.membershipNumber,
  kind: "renewal",
  status: "pending",
  proposedOn: "2027-05-20",
  recordedPremium: "400.25",
  createdAt: "2027-05-19T16:20:00Z",
  submittedById: actorId,
  submittedByName: "Fictional Staff",
  decidedById: null,
  decidedByName: null,
  decidedAt: null,
  expectedTerm: previousTerm,
  approvedTerm: null,
};

function page<T>(items: T[]) {
  return {
    data: { items, page: 1, limit: 10, total: items.length, totalPages: 1 },
  };
}

function renderPage(role: string) {
  useAuthStore.setState({
    user: { id: actorId, email: "staff@example.test", role },
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <InsuranceRequestsPage />
    </QueryClientProvider>,
  );
}

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);

describe("Insurance request staff workflow", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("indicates the newest-first default and reverses the request sort", async () => {
    get.mockResolvedValue(page([pending]));
    renderPage("admin");

    const row = await screen.findByRole("row", { name: /Ada Rivera/ });
    expect(within(row).getByText("Pending confirmation")).toBeVisible();
    const submitted = screen.getByRole("columnheader", { name: "Submitted" });
    expect(submitted).toHaveAttribute("aria-sort", "descending");

    fireEvent.click(within(submitted).getByRole("button"));
    expect(submitted).toHaveAttribute("aria-sort", "ascending");
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        requestPath,
        expect.objectContaining({
          params: expect.objectContaining({
            sortBy: "createdAt",
            sortDirection: "asc",
            page: 1,
          }),
        }),
      ),
    );
  });

  it("submits a renewal with the selected term, date and insurance payment as a cashier", async () => {
    let submitted = false;
    get.mockImplementation(async (url, config) => {
      if (url === `${requestPath}/members`) {
        return page(config?.params?.search ? [borrower] : []);
      }
      return page(submitted ? [pending] : []);
    });
    post.mockImplementation(async () => {
      submitted = true;
      return { data: pending };
    });

    renderPage("cashier");
    fireEvent.click(
      screen.getByRole("button", { name: "New insurance request" }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: /search/i }), {
      target: { value: "  Ada Rivera  " },
    });
    fireEvent.click(
      await within(dialog).findByRole("button", { name: /Ada Rivera/ }),
    );
    expect(get).toHaveBeenCalledWith(
      `${requestPath}/members`,
      expect.objectContaining({
        params: expect.objectContaining({ search: "Ada Rivera" }),
      }),
    );

    const date = within(dialog).getByLabelText(/coverage start date/i);
    expect(date).toHaveValue(getManilaBusinessDate());
    expect(
      within(dialog).queryByLabelText(/existing membership number/i),
    ).toBeNull();
    fireEvent.change(date, { target: { value: "2027-05-20" } });
    expect(within(dialog).getByLabelText("Valid until")).toHaveValue(
      "2027-11-16",
    );
    expect(within(dialog).getByLabelText("Valid until")).toHaveAttribute(
      "readonly",
    );
    fireEvent.change(within(dialog).getByLabelText(/insurance payment/i), {
      target: { value: "400.25" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Submit request" }),
    );

    expect(
      await screen.findByText("Insurance request submitted for confirmation."),
    ).toBeVisible();
    expect(post).toHaveBeenCalledOnce();
    expect(post).toHaveBeenCalledWith(requestPath, {
      memberId: borrower.memberId,
      kind: "renewal",
      expectedTermId: previousTerm.id,
      proposedOn: "2027-05-20",
      recordedPremium: "400.25",
    });
    await screen.findByRole("row", { name: /Ada Rivera/ });
    expect(screen.queryByRole("button", { name: /review request/ })).toBeNull();
  });

  it("fills the Sheets expiry from enrollment and shows both dates for review", async () => {
    const existingNumber = "RISE-M-2026-000228";
    const member = { ...borrower, membershipNumber: null, latestTerm: null };
    const otherMember = {
      ...member,
      memberId: "member-2",
      borrowerName: "Ben Santos",
    };
    const enrollment: InsuranceRequest = {
      ...pending,
      memberId: otherMember.memberId,
      borrowerName: otherMember.borrowerName,
      membershipNumber: null,
      kind: "enrollment",
      proposedOn: "2026-07-23",
      recordedPremium: null,
      existingMembershipNumber: existingNumber,
      existingValidUntil: "2027-01-19",
      expectedTerm: null,
    };
    let submitted = false;
    get.mockImplementation(async (url) =>
      url === `${requestPath}/members`
        ? page([member, otherMember])
        : page(submitted ? [enrollment] : []),
    );
    post.mockImplementation(async () => {
      submitted = true;
      return { data: enrollment };
    });

    renderPage("admin");
    fireEvent.click(
      screen.getByRole("button", { name: "New insurance request" }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      await within(dialog).findByRole("button", { name: /Ada Rivera/ }),
    );
    fireEvent.change(
      within(dialog).getByLabelText(/existing membership number/i),
      {
        target: { value: "RISE-M-2026-000124" },
      },
    );
    fireEvent.change(
      within(dialog).getByLabelText(/valid until from sheets/i),
      {
        target: { value: "2027-01-18" },
      },
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Change borrower" }),
    );
    fireEvent.click(
      await within(dialog).findByRole("button", { name: /Ben Santos/ }),
    );
    const existingNumberInput = within(dialog).getByLabelText(
      /existing membership number/i,
    );
    expect(existingNumberInput).toHaveValue("");
    fireEvent.change(existingNumberInput, {
      target: { value: "  rise-m-2026-000228  " },
    });
    const sheetStart = within(dialog).getByLabelText(
      /enrollment date from sheets/i,
    );
    const sheetEnd = within(dialog).getByLabelText(/valid until from sheets/i);
    const submit = within(dialog).getByRole("button", {
      name: "Submit request",
    });
    expect(sheetStart).toHaveValue("");
    expect(sheetEnd).toHaveValue("");
    expect(submit).toBeDisabled();
    fireEvent.change(sheetStart, { target: { value: "2026-07-22" } });
    expect(sheetEnd).toHaveValue("2027-01-18");
    fireEvent.change(sheetStart, {
      target: { value: enrollment.proposedOn },
    });
    expect(sheetEnd).toHaveValue("2027-01-19");
    expect(submit).toBeEnabled();
    fireEvent.change(sheetEnd, { target: { value: "2026-07-22" } });
    expect(submit).toBeDisabled();
    fireEvent.change(sheetEnd, {
      target: { value: enrollment.existingValidUntil },
    });
    fireEvent.click(submit);

    expect(
      await screen.findByText("Insurance request submitted for confirmation."),
    ).toBeVisible();
    expect(post).toHaveBeenCalledExactlyOnceWith(requestPath, {
      memberId: otherMember.memberId,
      kind: "enrollment",
      proposedOn: enrollment.proposedOn,
      recordedPremium: null,
      existingMembershipNumber: existingNumber,
      existingValidUntil: "2027-01-19",
    });
    fireEvent.click(
      await screen.findByRole("button", {
        name: /review request for Ben Santos/i,
      }),
    );
    const review = await screen.findByRole("dialog", {
      name: "Review insurance request",
    });
    expect(
      within(review).getByText("Membership number from Sheets"),
    ).toBeVisible();
    expect(within(review).getByText(existingNumber)).toBeVisible();
    expect(within(review).getByText("Jul 23, 2026")).toBeVisible();
    expect(within(review).getByText("Jan 19, 2027")).toBeVisible();
  });

  it("confirms an admin's own request without sending overrides, then shows the proof action", async () => {
    let saved: InsuranceRequest = pending;
    get.mockImplementation(async () => page([saved]));
    post.mockImplementation(async () => {
      saved = {
        ...pending,
        status: "approved",
        decidedById: actorId,
        decidedByName: "Fictional Staff",
        decidedAt: "2027-05-20T01:00:00Z",
        approvedTerm: {
          id: "term-2",
          enrolledOn: "2027-05-20",
          validUntil: "2027-11-16",
          suspendedOn: null,
        },
      };
      return { data: saved };
    });

    renderPage("admin");
    fireEvent.click(
      await screen.findByRole("button", {
        name: /review request for Ada Rivera/i,
      }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Review insurance request",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm approval" }),
    );
    expect(
      await screen.findByRole("button", { name: /view proof for Ada Rivera/i }),
    ).toBeVisible();
    expect(post).toHaveBeenCalledExactlyOnceWith(
      `${requestPath}/${pending.id}/approve`,
      {},
    );
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  });

  it("lets a manager reject after confirmation and prevents self-approval", async () => {
    let saved: InsuranceRequest = pending;
    get.mockImplementation(async () => page([saved]));
    post.mockImplementation(async () => {
      saved = { ...pending, status: "rejected" };
      return { data: saved };
    });

    renderPage("manager");
    expect(
      screen.queryByRole("button", { name: "New insurance request" }),
    ).toBeNull();
    fireEvent.click(
      await screen.findByRole("button", {
        name: /review request for Ada Rivera/i,
      }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Review insurance request",
    });
    expect(
      within(dialog).getByRole("button", { name: "Approve" }),
    ).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm rejection" }),
    );
    expect(
      await screen.findByText("Insurance request rejected."),
    ).toBeVisible();
    expect(post).toHaveBeenCalledExactlyOnceWith(
      `${requestPath}/${pending.id}/reject`,
      {},
    );
  });
});
