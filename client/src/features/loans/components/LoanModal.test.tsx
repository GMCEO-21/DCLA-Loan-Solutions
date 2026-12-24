import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Member } from "@features/member/types";
import { TransactionsAPI } from "@features/transactions/api";
import { queryClient } from "../../../queryClient";
import { LoansAPI } from "../api";
import type { Loan, LoanBalanceSummary, LoanChargeBreakdown } from "../types";
import LoanModal from "./LoanModal";

vi.mock("../api", () => ({
  LoansAPI: {
    getByMember: vi.fn(),
    getCharges: vi.fn(),
    getRepaymentSchedule: vi.fn(),
  },
}));
vi.mock("@features/transactions/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@features/transactions/api")>()),
  TransactionsAPI: { getHistory: vi.fn() },
}));
vi.mock("@mui/icons-material", () => ({
  Close: () => <span aria-hidden="true" />,
  Add: () => <span aria-hidden="true" />,
  AccountBalance: () => <span aria-hidden="true" />,
  TrendingUp: () => <span aria-hidden="true" />,
  Savings: () => <span aria-hidden="true" />,
  Schedule: () => <span aria-hidden="true" />,
  History: () => <span aria-hidden="true" />,
}));
vi.mock("./LoanForm", () => ({ default: () => null }));
vi.mock("@components/export/loanPassbookPDF", () => ({
  generateLoanPassbookPDF: vi.fn(),
}));
vi.mock("@features/notifications/components/SendSmsConfirmationDialog", () => ({
  default: () => null,
}));

const member: Member = {
  id: "member-1",
  firstName: "Test",
  lastName: "Member",
  middleName: "",
  contactNumber: "",
  address: "",
  birthDate: new Date("1990-01-01"),
};

const summary: LoanBalanceSummary = {
  eligible: true,
  loanBalance: 5000,
  penaltyAccrued: 400,
  penaltyOutstanding: 250,
  pastDueInterestOutstanding: 80,
  totalPayable: 5330,
};

const loan: Loan = {
  id: "loan-12345",
  borrowerId: member.id,
  borrower: member,
  principalAmount: 10000,
  termWeeks: 12,
  interestRate: 0.3,
  totalAmount: 13000,
  serviceCharge: 0,
  notarialFee: 0,
  weeklyPaymentAmount: 1090,
  amountPaid: 8000,
  balance: 5000,
  savings: 400,
  weeksPaid: 7,
  status: "active",
  createdAt: new Date("2026-10-20"),
  updatedAt: new Date("2026-12-20"),
  balanceSummary: summary,
};

function renderLoan(value: Loan) {
  vi.mocked(LoansAPI.getByMember).mockResolvedValue({
    items: [value],
    page: 1,
    totalPages: 1,
    total: 1,
    limit: 1,
  });
  return render(<LoanModal open member={member} onClose={vi.fn()} />);
}

describe("Loan balance breakdown", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => queryClient.clear());

  it("shows the current loan balance, current charges and accumulated penalties without opening history", async () => {
    renderLoan(loan);
    const region = await screen.findByRole("region", {
      name: "Loan balance breakdown",
    });
    for (const value of ["₱5,330.00", "₱5,000.00", "₱250.00", "₱80.00"]) {
      expect(within(region).getByText(value)).toBeVisible();
    }
    expect(within(region).getByText("₱400.00 accrued in total")).toBeVisible();
    expect(LoansAPI.getCharges).not.toHaveBeenCalled();
  });

  it("uses the latest history response when opening a loan's detailed history", async () => {
    const latestSummary = { ...summary, penaltyOutstanding: 200, totalPayable: 5280 };
    const charges: LoanChargeBreakdown = {
      loanId: loan.id,
      policyVersion: "DCLA_2026_V1",
      policyEffectiveDate: "2026-10-20",
      eligible: true,
      legacy: false,
      penaltyAccrued: 400,
      penaltyPaid: 100,
      penaltyWaived: 100,
      penaltyOutstanding: 200,
      pastDueInterestAccrued: 80,
      pastDueInterestPaid: 0,
      pastDueInterestWaived: 0,
      pastDueInterestOutstanding: 80,
      totalOutstanding: 280,
      entries: [],
      reconciliation: { reconciled: true },
      balanceSummary: latestSummary,
    };
    vi.mocked(LoansAPI.getCharges).mockResolvedValue(charges);
    vi.mocked(LoansAPI.getRepaymentSchedule).mockResolvedValue([]);
    vi.mocked(TransactionsAPI.getHistory).mockResolvedValue({
      items: [],
      page: 1,
      totalPages: 1,
      total: 0,
      limit: 10,
    });
    renderLoan(loan);
    fireEvent.click(await screen.findByText("Click to view repayment history"));
    const history = await screen.findByRole("dialog", { name: /Loan History/ });
    const region = within(history).getByRole("region", {
      name: "Loan balance breakdown",
    });
    expect(await within(region).findByText("₱5,280.00")).toBeVisible();
  });

  it("identifies legacy loans and leaves unavailable charge amounts undetermined", async () => {
    const { unmount } = renderLoan({
      ...loan,
      balanceSummary: {
        eligible: false,
        loanBalance: 5000,
        penaltyAccrued: 0,
        penaltyOutstanding: 0,
        pastDueInterestOutstanding: 0,
        totalPayable: 5000,
      },
    });
    const region = await screen.findByRole("region", {
      name: "Loan balance breakdown",
    });
    expect(within(region).getByText("Overdue charge policy: Not applicable")).toBeVisible();
    unmount();

    renderLoan({ ...loan, balanceSummary: undefined });
    const fallback = await screen.findByRole("region", {
      name: "Loan balance breakdown",
    });
    expect(within(fallback).getByText("Charge breakdown unavailable.")).toBeVisible();
    expect(within(fallback).getAllByText("—")).toHaveLength(3);
  });
});
