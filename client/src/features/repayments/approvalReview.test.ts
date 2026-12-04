import { describe, expect, it } from "vitest";
import {
  buildPendingPostingCsv,
  getApprovalEntryPresentation,
  getRepaymentBorrowerName,
  getRepaymentReviewIssue,
  type RepaymentReviewEntry,
} from "./approvalReview";

const entry: RepaymentReviewEntry = {
  repayment: {
    id: "posting-a",
    amount: 550,
    status: "pending",
    createdAt: "2026-10-28T08:00:00Z",
    operationType: "payment",
    collectionDate: "2026-10-28",
    member: {
      id: "member-a",
      firstName: " Maria ",
      middleName: " A. ",
      lastName: " Cruz ",
    },
    loan: { id: "loan-a", status: "active", balance: "1000.00" },
  },
  preview: {
    repaymentId: "posting-a",
    loanId: "loan-a",
    asOfDate: "2026-10-28",
    allocation: {
      eligible: false,
      cashReceived: 550,
      savingsUsed: 0,
      totalApplied: 550,
      penalty: { amount: 0, cashPortion: 0, savingsPortion: 0 },
      pastDueInterest: { amount: 0, cashPortion: 0, savingsPortion: 0 },
      contractual: { amount: 550, cashPortion: 550, savingsPortion: 0 },
      unapplied: 0,
    },
  },
  error: null,
};

describe("Posting review", () => {
  it("maps every supported approval entry type and handles legacy or unknown values", () => {
    expect(getApprovalEntryPresentation("payment")).toEqual({
      kind: "payment",
      label: "Payment",
    });
    expect(getApprovalEntryPresentation("reversal")).toEqual({
      kind: "reversal",
      label: "Reversal",
    });
    expect(getApprovalEntryPresentation(undefined)).toEqual({
      kind: "payment",
      label: "Payment",
    });
    expect(getApprovalEntryPresentation("adjustment")).toEqual({
      kind: "unknown",
      label: "Unknown entry",
    });
  });

  it("uses the borrower attached to the posting, including a non-empty middle name", () => {
    expect(getRepaymentBorrowerName(entry.repayment)).toBe("Maria A. Cruz");
    expect(
      getRepaymentBorrowerName({ ...entry.repayment, member: undefined }),
    ).toBe("Borrower unavailable");
  });

  it("flags a legacy overpayment but allows the exact final balance", () => {
    const final = {
      ...entry,
      repayment: {
        ...entry.repayment,
        loan: { ...entry.repayment.loan!, balance: "450.00" },
      },
    };
    expect(getRepaymentReviewIssue(final)).toMatch(
      /exceeds the remaining loan balance/,
    );
    expect(
      getRepaymentReviewIssue({
        ...final,
        repayment: { ...final.repayment, amount: 450 },
      }),
    ).toBeNull();
  });

  it("allows cash above the contractual balance when a policy allocation legitimately pays charges", () => {
    expect(
      getRepaymentReviewIssue({
        ...entry,
        repayment: {
          ...entry.repayment,
          loan: { ...entry.repayment.loan!, balance: "450.00" },
        },
        preview: {
          ...entry.preview!,
          allocation: { ...entry.preview!.allocation, eligible: true },
        },
      }),
    ).toBeNull();
  });

  it("flags unapplied funds and unknown loan status while allowing a reversal on a paid loan", () => {
    expect(
      getRepaymentReviewIssue({
        ...entry,
        preview: {
          ...entry.preview!,
          allocation: { ...entry.preview!.allocation, unapplied: 10 },
        },
      }),
    ).toMatch(/exceed the total outstanding amount/);
    expect(
      getRepaymentReviewIssue({
        ...entry,
        repayment: { ...entry.repayment, loan: { id: "loan-a" } },
      }),
    ).toMatch(/Loan status is unavailable/);
    expect(
      getRepaymentReviewIssue({
        ...entry,
        repayment: {
          ...entry.repayment,
          loan: { id: "loan-a", status: "active" },
        },
      }),
    ).toMatch(/Loan balance is unavailable/);
    expect(
      getRepaymentReviewIssue({
        ...entry,
        repayment: {
          ...entry.repayment,
          operationType: "reversal",
          loan: { ...entry.repayment.loan!, status: "paid" },
        },
        preview: null,
      }),
    ).toBeNull();
  });

  it("exports names, amounts, and exact posting references without depending on list order", () => {
    const csv = buildPendingPostingCsv([
      entry,
      {
        ...entry,
        repayment: {
          ...entry.repayment,
          id: "posting-b",
          amount: 870,
          member: { id: "member-b", firstName: "Ana", lastName: "Reyes" },
        },
      },
    ]);
    expect(csv).toContain(
      '"Maria A. Cruz","posting-a","loan-a","payment","pending","550.00","0.00","550.00"',
    );
    expect(csv).toContain(
      '"Ana Reyes","posting-b","loan-a","payment","pending","870.00","0.00","870.00"',
    );
    expect(csv.split("\r\n")[0]).toContain('"Savings Debit"');
    expect(csv.split("\r\n")[1]).toMatch(/,"0\.00"$/);
  });

  it("exports authoritative savings debit and keeps cash received independent from it", () => {
    const csv = buildPendingPostingCsv([
      {
        ...entry,
        repayment: {
          ...entry.repayment,
          amount: 1000,
          useSavings: true,
          savingsDepositAmount: 200,
        },
        preview: {
          ...entry.preview!,
          allocation: {
            ...entry.preview!.allocation,
            cashReceived: 1000,
            savingsUsed: 630,
            totalApplied: 1630,
          },
        },
      },
    ]);

    expect(csv).toContain('"1000.00","200.00","1200.00","Yes"');
    expect(csv.split("\r\n")[1]).toMatch(/,"630\.00"$/);
  });

  it("marks a missing allocation preview explicitly instead of exporting zero savings debit", () => {
    const csv = buildPendingPostingCsv([
      {
        ...entry,
        preview: null,
        error: "Allocation unavailable",
      },
      {
        ...entry,
        repayment: {
          ...entry.repayment,
          id: "reversal-a",
          operationType: "reversal",
        },
        preview: null,
      },
    ]);
    const [, paymentRow, reversalRow] = csv.split("\r\n");

    expect(paymentRow).toMatch(/,"Unavailable"$/);
    expect(paymentRow).not.toMatch(/,"0\.00"$/);
    expect(reversalRow).toMatch(/,"Not applicable"$/);
  });

  it("allows a posting that both uses and deposits savings", () => {
    expect(
      getRepaymentReviewIssue({
        ...entry,
        repayment: {
          ...entry.repayment,
          useSavings: true,
          savingsDepositAmount: 100,
        },
      }),
    ).toBeNull();
  });

  it("quotes commas, newlines, and quotes and neutralizes formula cells in exported notes", () => {
    const csv = buildPendingPostingCsv([
      {
        ...entry,
        repayment: {
          ...entry.repayment,
          notes: '=HYPERLINK("example")\nreview, please',
        },
      },
    ]);
    expect(csv).toContain('"\'=HYPERLINK(""example"")\nreview, please"');
  });
});
