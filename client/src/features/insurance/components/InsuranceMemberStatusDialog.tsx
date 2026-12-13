import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import RequestErrorAlert from "@components/common/RequestErrorAlert";
import { getApiErrorMessage } from "@utils/apiError";
import { useInsuranceMemberStatus } from "../hooks/useInsurance";
import InsuranceCoverageStatus from "./InsuranceCoverageStatus";
import { formatCoverageDate } from "./insuranceRequestDisplay";

export default function InsuranceMemberStatusDialog({
  memberId,
  borrowerName,
  onClose,
}: {
  memberId: string;
  borrowerName: string;
  onClose: () => void;
}) {
  const status = useInsuranceMemberStatus(memberId);

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="member-coverage-title"
    >
      <DialogTitle id="member-coverage-title">Insurance status</DialogTitle>
      <DialogContent>
        <Typography variant="h6" component="p" sx={{ mb: 2 }}>
          {borrowerName}
        </Typography>
        {status.isError ? (
          <RequestErrorAlert
            message={`Unable to load insurance status. ${getApiErrorMessage(status.error)}`}
            onRetry={() => status.refetch()}
          />
        ) : status.data ? (
          <Stack spacing={2}>
            <Box>
              <InsuranceCoverageStatus
                term={status.data.term}
                asOf={status.data.asOf}
              />
            </Box>
            {status.data.membershipNumber && (
              <Typography variant="body2">
                RISE membership number · {status.data.membershipNumber}
              </Typography>
            )}
            {status.data.term && (
              <Box
                component="dl"
                sx={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto",
                  gap: 1,
                  m: 0,
                  "& dd": { m: 0, fontWeight: 600 },
                }}
              >
                <dt>Coverage start</dt>
                <dd>{formatCoverageDate(status.data.term.enrolledOn)}</dd>
                <dt>Valid until</dt>
                <dd>{formatCoverageDate(status.data.term.validUntil)}</dd>
              </Box>
            )}
            <Typography variant="caption" color="text.secondary">
              As of {formatCoverageDate(status.data.asOf)} (Manila time)
            </Typography>
          </Stack>
        ) : (
          <Typography role="status" color="text.secondary">
            Loading insurance status…
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
