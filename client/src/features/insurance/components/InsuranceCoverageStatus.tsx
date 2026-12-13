import { Typography } from "@mui/material";
import { getCoverageDaysRemaining } from "../coverage";
import type { InsuranceCoverageTerm } from "../types";
import { InsuranceStatusChip } from "./InsuranceListControls";
import { formatCoverageDate } from "./insuranceRequestDisplay";

const statusColors = {
  Active: "success",
  Upcoming: "info",
  Expired: "error",
  Suspended: "default",
} as const;

export default function InsuranceCoverageStatus({
  term,
  asOf,
}: {
  term: InsuranceCoverageTerm | null;
  asOf?: string;
}) {
  const status = term?.status;
  const expiring = term?.showRenewalReminder;
  const days =
    asOf && term?.status === "Active"
      ? getCoverageDaysRemaining(term.validUntil, asOf)
      : null;

  return (
    <>
      <InsuranceStatusChip
        label={expiring ? "Expiring soon" : (status ?? "No coverage recorded")}
        color={expiring ? "warning" : status ? statusColors[status] : "default"}
        variant="filled"
      />
      {days !== null && (
        <Typography
          variant="caption"
          display="block"
          color="text.secondary"
          sx={{ mt: 0.5, lineHeight: 1.4, whiteSpace: "nowrap" }}
        >
          {days === 0
            ? "Expires today"
            : `${days} ${days === 1 ? "day" : "days"} left`}
        </Typography>
      )}
      {term?.status === "Suspended" && term.suspendedOn && (
        <Typography variant="caption" display="block" color="text.secondary">
          {formatCoverageDate(term.suspendedOn)}
        </Typography>
      )}
    </>
  );
}
