import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Pagination,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import RequestErrorAlert from "@components/common/RequestErrorAlert";
import { getApiErrorMessage } from "@utils/apiError";
import { getManilaBusinessDate } from "@utils/dateTime";
import { getValidUntil } from "../coverage";
import {
  useInsuranceRequestMembers,
  useSubmitInsuranceRequest,
} from "../hooks/useInsurance";
import type { InsuranceRequestMember } from "../types";
import { formatCoverageDate } from "./insuranceRequestDisplay";

const PAGE_SIZE = 10;
const FORM_ID = "insurance-request-submission";

interface InsuranceRequestSubmitDialogProps {
  renewalTarget?: { memberId: string; termId: string };
  onClose: () => void;
  onSubmitted: () => void;
}

function borrowerDetails(borrower: InsuranceRequestMember) {
  return [borrower.centerName ?? "Unassigned center", borrower.membershipNumber]
    .filter(Boolean)
    .join(" · ");
}

export function InsuranceRequestSubmitDialog({
  renewalTarget,
  onClose,
  onSubmitted,
}: InsuranceRequestSubmitDialogProps) {
  const [search, setSearch] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [selectedBorrower, setSelectedBorrower] =
    useState<InsuranceRequestMember | null>(null);
  const [proposedOn, setProposedOn] = useState(getManilaBusinessDate);
  const [premium, setPremium] = useState("");
  const [existingMembershipNumber, setExistingMembershipNumber] = useState("");
  const [sheetEnrollmentDate, setSheetEnrollmentDate] = useState("");
  const [sheetValidUntil, setSheetValidUntil] = useState("");

  const members = useInsuranceRequestMembers(
    renewalTarget
      ? { memberId: renewalTarget.memberId, limit: 1 }
      : { page, limit: PAGE_SIZE, search: searchTerm || undefined },
    Boolean(renewalTarget) || selectedBorrower === null,
  );
  const renewalBorrower =
    renewalTarget && !members.isError
      ? members.data?.items.find(
          (member) =>
            member.memberId === renewalTarget.memberId &&
            member.latestTerm?.id === renewalTarget.termId,
        )
      : undefined;
  const borrower = renewalTarget ? (renewalBorrower ?? null) : selectedBorrower;
  const submit = useSubmitInsuranceRequest();
  const latest = borrower?.latestTerm;
  const canEnterMembershipNumber =
    borrower && !latest && !borrower.membershipNumber;
  const membershipNumber = canEnterMembershipNumber
    ? existingMembershipNumber.trim().toUpperCase()
    : "";
  const useSheetDates = membershipNumber !== "";
  const coverageStartDate = useSheetDates ? sheetEnrollmentDate : proposedOn;
  const validUntil = useSheetDates
    ? sheetValidUntil
    : getValidUntil(proposedOn);
  const sheetDatesOutOfOrder =
    useSheetDates &&
    Boolean(sheetEnrollmentDate && sheetValidUntil) &&
    sheetValidUntil < sheetEnrollmentDate;
  const canSubmit =
    Boolean(borrower && coverageStartDate && validUntil) &&
    !sheetDatesOutOfOrder &&
    !(renewalTarget && members.isFetching) &&
    !submit.isLoading;
  const title =
    renewalTarget || latest
      ? "Request insurance renewal"
      : borrower
        ? "Request insurance enrollment"
        : "New insurance request";

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === searchTerm) return;
    const timer = setTimeout(() => {
      setPage(1);
      setSearchTerm(trimmed);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, searchTerm]);

  const selectBorrower = (member: InsuranceRequestMember) => {
    setSelectedBorrower(member);
    setProposedOn(getManilaBusinessDate());
    setPremium("");
    setExistingMembershipNumber("");
    setSheetEnrollmentDate("");
    setSheetValidUntil("");
    submit.reset();
  };

  const changeCoverageStart = (value: string) => {
    if (useSheetDates) {
      setSheetEnrollmentDate(value);
      setSheetValidUntil(getValidUntil(value));
    } else {
      setProposedOn(value);
    }
  };

  const submitRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!borrower || !canSubmit) return;

    const details = {
      memberId: borrower.memberId,
      proposedOn: coverageStartDate,
      recordedPremium: premium.trim() || null,
    };
    submit.mutate(
      latest
        ? { ...details, kind: "renewal", expectedTermId: latest.id }
        : {
            ...details,
            kind: "enrollment",
            ...(useSheetDates
              ? {
                  existingMembershipNumber: membershipNumber,
                  existingValidUntil: sheetValidUntil,
                }
              : {}),
          },
      { onSuccess: onSubmitted },
    );
  };

  return (
    <Dialog
      open
      onClose={submit.isLoading ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="insurance-request-submission-title"
    >
      <DialogTitle id="insurance-request-submission-title">{title}</DialogTitle>
      <DialogContent dividers>
        {borrower ? (
          <Stack
            component="form"
            id={FORM_ID}
            onSubmit={submitRequest}
            spacing={2}
            sx={{ pt: 1 }}
          >
            <Box>
              <Typography variant="subtitle1">
                {borrower.borrowerName}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {borrowerDetails(borrower)}
              </Typography>
              {latest && (
                <Typography variant="body2" color="text.secondary">
                  Latest term · {formatCoverageDate(latest.enrolledOn)} to{" "}
                  {formatCoverageDate(latest.validUntil)}
                </Typography>
              )}
              {!renewalTarget && (
                <Button
                  size="small"
                  disabled={submit.isLoading}
                  onClick={() => setSelectedBorrower(null)}
                >
                  Change borrower
                </Button>
              )}
            </Box>
            {submit.isError && (
              <RequestErrorAlert message={getApiErrorMessage(submit.error)} />
            )}
            {canEnterMembershipNumber && (
              <TextField
                label="Existing membership number (optional)"
                value={existingMembershipNumber}
                disabled={submit.isLoading}
                onChange={(event) =>
                  setExistingMembershipNumber(event.target.value)
                }
                inputProps={{ autoCapitalize: "characters", spellCheck: false }}
                placeholder="RISE-M-2026-000228"
                helperText="Enter the member’s number from Google Sheets. Leave blank to assign a new number on approval."
              />
            )}
            <TextField
              autoFocus
              required
              type="date"
              label={
                useSheetDates
                  ? "Enrollment date from Sheets"
                  : "Coverage start date"
              }
              value={coverageStartDate}
              disabled={submit.isLoading}
              onChange={(event) => changeCoverageStart(event.target.value)}
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: latest?.enrolledOn }}
              helperText={
                useSheetDates
                  ? "Copy the Enrollment date for this membership number."
                  : "Enter the actual enrollment or renewal start date in Manila."
              }
            />
            <TextField
              required={useSheetDates}
              type="date"
              label={useSheetDates ? "Valid until from Sheets" : "Valid until"}
              value={validUntil}
              disabled={submit.isLoading}
              error={sheetDatesOutOfOrder}
              onChange={
                useSheetDates
                  ? (event) => setSheetValidUntil(event.target.value)
                  : undefined
              }
              InputLabelProps={{ shrink: true }}
              InputProps={{ readOnly: !useSheetDates }}
              inputProps={{ min: sheetEnrollmentDate || undefined }}
              helperText={
                sheetDatesOutOfOrder
                  ? "Valid until cannot be before the enrollment date."
                  : useSheetDates
                    ? "Filled in as 180 days after enrollment. Correct it if the Sheets row shows a different date."
                    : "Calculated as 180 days after the coverage start date."
              }
            />
            <TextField
              label="Insurance payment (optional)"
              value={premium}
              disabled={submit.isLoading}
              onChange={(event) => setPremium(event.target.value)}
              inputProps={{
                inputMode: "decimal",
                pattern: "[0-9]+([.][0-9]{1,2})?",
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">₱</InputAdornment>
                ),
              }}
              helperText="Leave blank if no amount was recorded."
            />
          </Stack>
        ) : renewalTarget ? (
          members.isError ? (
            <RequestErrorAlert
              message={`Unable to load renewal details. ${getApiErrorMessage(members.error)}`}
              onRetry={() => members.refetch()}
            />
          ) : members.isFetching ? (
            <Typography role="status" color="text.secondary">
              Checking the latest coverage…
            </Typography>
          ) : (
            <Alert severity="info">
              This coverage term is no longer the latest. Check the member’s
              coverage before requesting a renewal.
            </Alert>
          )
        ) : (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="Search by borrower or membership number"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {members.isError ? (
              <RequestErrorAlert
                message={`Unable to load borrowers. ${getApiErrorMessage(members.error)}`}
                onRetry={() => members.refetch()}
              />
            ) : members.isLoading ? (
              <Typography role="status">Loading borrowers…</Typography>
            ) : members.data?.items.length ? (
              <List dense disablePadding aria-label="Matching borrowers">
                {members.data.items.map((member) => (
                  <ListItem key={member.memberId} disablePadding>
                    <ListItemButton
                      component="button"
                      onClick={() => selectBorrower(member)}
                      sx={{ width: "100%", textAlign: "left" }}
                    >
                      <ListItemText
                        primary={member.borrowerName}
                        secondary={borrowerDetails(member)}
                      />
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography color="text.secondary">
                No matching borrowers.
              </Typography>
            )}
            {!members.isError &&
              members.data &&
              members.data.totalPages > 1 && (
                <Pagination
                  aria-label="Borrower search pagination"
                  count={members.data.totalPages}
                  page={page}
                  onChange={(_, value) => setPage(value)}
                  color="primary"
                />
              )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button disabled={submit.isLoading} onClick={onClose}>
          Cancel
        </Button>
        {borrower && (
          <Button
            form={FORM_ID}
            type="submit"
            variant="contained"
            disabled={!canSubmit}
          >
            {submit.isLoading ? "Submitting…" : "Submit request"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
