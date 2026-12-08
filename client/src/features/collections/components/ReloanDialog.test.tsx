import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { QueryClient, QueryClientProvider } from "react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "@utils/api";
import { loansClient } from "../api";
import type { MemberWithLoans } from "../types";
import { ReloanDialog } from "./ReloanDialog";

vi.mock("@utils/api", () => ({ default: { get: vi.fn() } }));
vi.mock("../api", () => ({
  loansClient: {
    checkEligibilityByLoan: vi.fn(),
    reloan: vi.fn(),
  },
}));

const borrower: MemberWithLoans = {
  id: "member-1",
  firstName: "Ada",
  lastName: "Rivera",
  middleName: "",
  contactNumber: "",
  address: "",
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
  loans: [
    {
      id: "loan-1",
      amount: 10000,
      balance: 5000,
      status: "active",
      dueDate: "2027-07-01",
    },
  ],
  totalLoanAmount: 10000,
  totalBalance: 5000,
};
const otherBorrower: MemberWithLoans = {
  ...borrower,
  id: "member-2",
  firstName: "Ben",
  loans: [{ ...borrower.loans[0], id: "loan-2" }],
};
const reminder = { validUntil: "2027-06-04", daysRemaining: 59 };
const get = vi.mocked(api.get);
const checkEligibility = vi.mocked(loansClient.checkEligibilityByLoan);
const reloan = vi.mocked(loansClient.reloan);

function renderReloan(member = borrower, open = true) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onSuccess = vi.fn();
  const onClose = vi.fn();
  const view = (selectedMember: MemberWithLoans, isOpen: boolean) => (
    <QueryClientProvider client={queryClient}>
      <ReloanDialog
        open={isOpen}
        member={selectedMember}
        onClose={onClose}
        onSuccess={onSuccess}
        formatCurrency={(amount) => `PHP ${amount.toFixed(2)}`}
      />
    </QueryClientProvider>
  );
  const result = render(view(member, open));
  return {
    show: (selectedMember: MemberWithLoans, isOpen = true) => {
      result.rerender(view(selectedMember, isOpen));
    },
    onSuccess,
  };
}

function enterAmount(label: string, value: string) {
  fireEvent.change(screen.getByRole("spinbutton", { name: label }), {
    target: { value },
  });
}

async function confirmButton() {
  const confirm = await screen.findByRole("button", { name: "Confirm Reloan" });
  await waitFor(() => expect(confirm).toBeEnabled());
  return confirm;
}

describe("Reloan insurance reminder", () => {
  beforeEach(() => {
    get.mockReset();
    checkEligibility.mockReset().mockResolvedValue({ eligible: true });
    reloan.mockReset().mockResolvedValue({});
  });

  it("shows the warning and submits the existing net-off loan values", async () => {
    get.mockResolvedValue({ data: { reminder } });
    const { onSuccess } = renderReloan();
    expect(
      await screen.findByText(/insurance coverage expires in 59 days/i),
    ).toBeVisible();
    expect(screen.getByText(/valid until Jun 4, 2027/i)).toBeVisible();
    enterAmount("New Principal Amount", "12000");
    enterAmount("Service Charge", "100");
    enterAmount("Notarial Fee", "50");

    expect(screen.getByText("PHP 6850.00")).toBeVisible();
    fireEvent.click(await confirmButton());
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(reloan).toHaveBeenCalledExactlyOnceWith("loan-1", {
      newPrincipalAmount: 12000,
      newTermWeeks: 12,
      mode: "netoff",
      serviceCharge: 100,
      notarialFee: 50,
    });
  });

  it.each(["pending", "failed"])(
    "allows an eligible reloan while the reminder request is %s",
    async (requestState) => {
      if (requestState === "pending") {
        get.mockImplementation(() => new Promise(() => undefined));
      } else {
        get.mockRejectedValue(new AxiosError("Network Error"));
      }
      const { onSuccess } = renderReloan();
      if (requestState === "failed") {
        expect(await screen.findByText(/insurance reminder unavailable/i)).toBeVisible();
        expect(screen.getByRole("button", { name: "Retry insurance reminder" })).toBeEnabled();
      }
      enterAmount("New Principal Amount", "12000");
      fireEvent.click(await confirmButton());
      await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    },
  );

  it("waits for an open dialog and an active loan, and ignores the previous borrower's response", async () => {
    let finishPrevious: (value: { data: { reminder: typeof reminder } }) => void =
      () => undefined;
    const pendingPrevious = new Promise<{ data: { reminder: typeof reminder } }>(
      (resolve) => {
        finishPrevious = resolve;
      },
    );
    let previousSignal: AbortSignal | undefined;
    get.mockImplementation(async (url, config) => {
      if (url === "/insurance/reloan-reminder/loan-1") {
        previousSignal = config?.signal as AbortSignal | undefined;
        return pendingPrevious;
      }
      return { data: { reminder: null } };
    });
    const { show } = renderReloan(borrower, false);
    expect(get).not.toHaveBeenCalled();
    show({ ...borrower, loans: [] });
    expect(get).not.toHaveBeenCalled();

    show(borrower);
    await waitFor(() => expect(previousSignal).toBeDefined());
    show(otherBorrower);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/insurance/reloan-reminder/loan-2",
        expect.anything(),
      ),
    );
    expect(previousSignal?.aborted).toBe(true);
    await act(async () => finishPrevious({ data: { reminder } }));
    expect(screen.queryByText(/insurance coverage expires/i)).not.toBeInTheDocument();
  });

  it("refreshes the reminder when the same reloan dialog is reopened", async () => {
    get
      .mockResolvedValueOnce({ data: { reminder: { ...reminder, daysRemaining: 0 } } })
      .mockResolvedValueOnce({ data: { reminder: null } });
    const { show } = renderReloan();
    expect(await screen.findByText(/insurance coverage expires today/i)).toBeVisible();
    show(borrower, false);
    show(borrower);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/insurance coverage expires/i)).not.toBeInTheDocument();
  });
});
