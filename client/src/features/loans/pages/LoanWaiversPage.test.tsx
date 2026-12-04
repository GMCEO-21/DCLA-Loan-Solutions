import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoansAPI } from "../api";
import type { LoanWaiverCandidate } from "../types";
import LoanWaiversPage from "./LoanWaiversPage";

vi.mock("@components/layout/PrivateLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("../api", () => ({
  LoansAPI: {
    getWaiverCandidates: vi.fn(),
    getLoanWaivers: vi.fn(),
    previewPenaltyWaiver: vi.fn(),
    applyPenaltyWaiverPreset: vi.fn(),
    applyWaiver: vi.fn(),
  },
}));

const candidate: LoanWaiverCandidate = {
  id: "loan-1",
  borrower: { id: "borrower-1", firstName: "Mara", lastName: "Reyes" },
  status: "active",
  balance: 1200,
  pastDueInterestAccrued: 30,
  pastDueInterestPaid: 10,
  pastDueInterestWaived: 0,
  penaltyAccrued: 400,
  penaltyPaid: 180,
  penaltyWaived: 20,
  pastDueInterestOutstanding: 20,
  penaltyOutstanding: 200,
  totalOutstanding: 1420,
  updatedAt: "2026-11-30T00:00:00Z",
};
const initialPreview = {
  penaltyPercentage: 50,
  penaltyOutstanding: 200,
  waiverAmount: 100,
  remainingPenalty: 100,
} as const;
const refreshedPreview = {
  ...initialPreview,
  penaltyOutstanding: 150,
  waiverAmount: 75,
  remainingPenalty: 75,
};
const reason = "Approved hardship adjustment";
const applyPreset = vi.mocked(LoansAPI.applyPenaltyWaiverPreset);
const previewPreset = vi.mocked(LoansAPI.previewPenaltyWaiver);

async function openDialog() {
  render(<LoanWaiversPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Apply Waiver" }));
  return within(screen.getByRole("dialog"));
}

async function openPreset() {
  const dialog = await openDialog();
  fireEvent.mouseDown(dialog.getByRole("combobox", { name: "Waiver method" }));
  fireEvent.click(screen.getByRole("option", { name: "50% penalty waiver" }));
  await dialog.findByText("Penalty to waive: PHP 100.00");
  expect(dialog.getByRole("button", { name: "Apply" })).toBeDisabled();
  expect(
    dialog.queryByRole("spinbutton", { name: "Past Due Interest Waiver" }),
  ).toBeNull();
  fireEvent.change(dialog.getByRole("textbox", { name: "Reason" }), {
    target: { value: reason },
  });
  return dialog;
}

describe("LoanWaiversPage penalty presets", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(LoansAPI.getWaiverCandidates).mockResolvedValue([candidate]);
    previewPreset.mockResolvedValue(initialPreview);
  });

  it("refreshes a stale preview and waits for a new confirmation", async () => {
    previewPreset
      .mockResolvedValueOnce(initialPreview)
      .mockResolvedValueOnce(refreshedPreview);
    applyPreset
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: {
          status: 409,
          data: { code: "PENALTY_WAIVER_PREVIEW_STALE" },
        },
      })
      .mockResolvedValueOnce({ waiverId: "waiver-1", ...refreshedPreview });
    const dialog = await openPreset();
    const apply = dialog.getByRole("button", { name: "Apply" });
    fireEvent.click(apply);

    expect(await dialog.findByText(/review the new preview/i)).toBeVisible();
    expect(
      await dialog.findByText("Penalty to waive: PHP 75.00"),
    ).toBeVisible();
    expect(applyPreset).toHaveBeenCalledTimes(1);
    expect(previewPreset).toHaveBeenCalledTimes(2);

    fireEvent.click(apply);
    expect(
      await screen.findByText("Penalty waiver applied successfully."),
    ).toBeVisible();
    expect(applyPreset).toHaveBeenCalledTimes(2);
    const first = applyPreset.mock.calls[0][1];
    const second = applyPreset.mock.calls[1][1];
    expect(first.expectedPenaltyOutstanding).toBe(200);
    expect(second).toMatchObject({
      expectedPenaltyOutstanding: 150,
      penaltyPercentage: 50,
      reason,
    });
    expect(second.requestId).not.toBe(first.requestId);
  });

  it("retries a timed-out confirmation with the exact original payload", async () => {
    applyPreset
      .mockRejectedValueOnce(new Error("Request timed out"))
      .mockResolvedValueOnce({ waiverId: "waiver-1", ...initialPreview });
    const dialog = await openPreset();
    fireEvent.click(dialog.getByRole("button", { name: "Apply" }));

    const retry = await dialog.findByRole("button", {
      name: "Retry confirmation",
    });
    expect(dialog.getByRole("textbox", { name: "Reason" })).toBeDisabled();
    fireEvent.click(retry);

    expect(
      await screen.findByText("Penalty waiver applied successfully."),
    ).toBeVisible();
    expect(applyPreset).toHaveBeenCalledTimes(2);
    expect(applyPreset.mock.calls[1]).toEqual(applyPreset.mock.calls[0]);
    expect(previewPreset).toHaveBeenCalledTimes(1);
  });

  it("still submits a manual PDI waiver without requiring a reason", async () => {
    const dialog = await openDialog();
    fireEvent.change(
      dialog.getByRole("spinbutton", { name: "Past Due Interest Waiver" }),
      {
        target: { value: "15" },
      },
    );
    fireEvent.click(dialog.getByRole("button", { name: "Apply" }));

    expect(
      await screen.findByText("Waiver applied successfully."),
    ).toBeVisible();
    expect(LoansAPI.applyWaiver).toHaveBeenCalledWith("loan-1", {
      pastDueInterestWaiver: 15,
      penaltyWaiver: undefined,
      reason: undefined,
    });
    expect(previewPreset).not.toHaveBeenCalled();
    expect(applyPreset).not.toHaveBeenCalled();
  });

  it("offers the recorded history after a Full waiver removes the loan from candidates", async () => {
    const fullPreview = {
      penaltyPercentage: 100,
      penaltyOutstanding: 200,
      waiverAmount: 200,
      remainingPenalty: 0,
    } as const;
    vi.mocked(LoansAPI.getWaiverCandidates)
      .mockResolvedValueOnce([
        {
          ...candidate,
          balance: 0,
          pastDueInterestAccrued: 10,
          pastDueInterestOutstanding: 0,
          totalOutstanding: 200,
        },
      ])
      .mockResolvedValueOnce([]);
    previewPreset.mockResolvedValueOnce(fullPreview);
    applyPreset.mockResolvedValueOnce({ waiverId: "waiver-1", ...fullPreview });
    vi.mocked(LoansAPI.getLoanWaivers).mockResolvedValueOnce([
      {
        id: "waiver-1",
        loanId: "loan-1",
        pastDueInterestWaived: 0,
        penaltyWaived: 200,
        totalWaived: 200,
        beforeBalance: 200,
        afterBalance: 0,
        reason,
        penaltyPercentage: 100,
        penaltyBasis: 200,
        createdAt: "2026-11-30T00:00:00Z",
      },
    ]);

    const dialog = await openDialog();
    fireEvent.mouseDown(
      dialog.getByRole("combobox", { name: "Waiver method" }),
    );
    fireEvent.click(
      screen.getByRole("option", { name: "Full penalty waiver" }),
    );
    await dialog.findByText("Remaining penalty: PHP 0.00");
    fireEvent.change(dialog.getByRole("textbox", { name: "Reason" }), {
      target: { value: reason },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Apply" }));

    await screen.findByText(/no loans currently have outstanding/i);
    fireEvent.click(
      await screen.findByRole("button", { name: "View history" }),
    );

    const history = within(
      screen.getByRole("dialog", { name: "Waiver History" }),
    );
    expect(
      await history.findByText("Full penalty waiver · PHP 200.00 reviewed"),
    ).toBeVisible();
    expect(history.getByText(reason)).toBeVisible();
    expect(LoansAPI.getLoanWaivers).toHaveBeenCalledWith("loan-1");
  });
});
