import { Alert, Button } from "@mui/material";
import { useQuery } from "react-query";
import { InsuranceAPI, insuranceKeys } from "../api";

export function InsuranceReloanReminder({ loanId }: { loanId: string }) {
  const { data, isError, isFetchedAfterMount, refetch } = useQuery(
    insuranceKeys.reloanReminder(loanId),
    ({ signal }) => InsuranceAPI.getReloanReminder(loanId, signal),
    { refetchOnMount: "always", retry: false },
  );

  if (!isFetchedAfterMount) return null;

  if (isError) {
    return (
      <Alert
        severity="warning"
        variant="outlined"
        sx={{ mb: 2 }}
        action={
          <Button
            aria-label="Retry insurance reminder"
            color="inherit"
            size="small"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        }
      >
        Insurance reminder unavailable.
      </Alert>
    );
  }

  if (!data?.reminder) return null;

  const { validUntil, daysRemaining } = data.reminder;
  const remaining =
    daysRemaining === 0
      ? "today"
      : `in ${daysRemaining} ${daysRemaining === 1 ? "day" : "days"}`;
  const expiryDate = new Date(validUntil).toLocaleDateString("en-PH", {
    dateStyle: "medium",
    timeZone: "UTC",
  });

  return (
    <Alert severity="warning" variant="outlined" sx={{ mb: 2 }}>
      Insurance coverage expires {remaining}. Valid until {expiryDate}.
    </Alert>
  );
}
