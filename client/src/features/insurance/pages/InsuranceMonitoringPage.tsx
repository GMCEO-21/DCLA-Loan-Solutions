import { useEffect, useState } from "react";
import { useQuery } from "react-query";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Pagination,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import PageHeader from "@components/common/PageHeader";
import RequestErrorAlert from "@components/common/RequestErrorAlert";
import DashboardLayout from "@components/layout/PrivateLayout";
import { CentersAPI } from "@features/centers/api";
import { centerKeys } from "@features/centers/hooks/useCenters";
import { getApiErrorMessage } from "@utils/apiError";
import { InsuranceCoverageProofButton } from "../components/InsuranceCoverageProof";
import {
  useInsuranceList,
  useInsurancePremiumSummary,
  useInsuranceTerms,
} from "../hooks/useInsurance";
import type { InsuranceCoverageTerm, InsuranceMembership } from "../types";

const PAGE_SIZE = 10;
const currency = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
const date = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function formatPremiumTotal(value: string) {
  const [integer, fraction = ""] = value.split(".");
  return currency
    .formatToParts(BigInt(integer))
    .map((part) =>
      part.type === "fraction" ? fraction.padEnd(2, "0") : part.value,
    )
    .join("");
}

function CoverageTermCells({ term }: { term: InsuranceCoverageTerm | null }) {
  return (
    <>
      <TableCell align="right">
        {term?.recordedPremium != null
          ? currency.format(Number(term.recordedPremium))
          : "—"}
      </TableCell>
      <TableCell>
        {term ? date.format(new Date(term.enrolledOn)) : "—"}
      </TableCell>
      <TableCell>
        {term ? date.format(new Date(term.validUntil)) : "—"}
      </TableCell>
      <TableCell>
        {term?.status ?? "No coverage recorded"}
        {term?.showRenewalReminder && (
          <Typography variant="caption" display="block" color="text.secondary">
            Expiring soon
          </Typography>
        )}
        {term?.status === "Suspended" && term.suspendedOn && (
          <Typography variant="caption" display="block" color="text.secondary">
            {date.format(new Date(term.suspendedOn))}
          </Typography>
        )}
      </TableCell>
    </>
  );
}

export default function InsuranceMonitoringPage() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [centerId, setCenterId] = useState("");
  const [page, setPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [selectedRecord, setSelectedRecord] =
    useState<InsuranceMembership | null>(null);

  const searchTerm = search.trim();
  useEffect(() => {
    if (searchTerm === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [debouncedSearch, searchTerm]);

  const centersQuery = useQuery(
    centerKeys.options,
    ({ signal }) => CentersAPI.getOptions(signal),
    { staleTime: 5 * 60_000 },
  );
  const filters = {
    search: debouncedSearch || undefined,
    centerId: centerId || undefined,
  };
  const recordsQuery = useInsuranceList({ ...filters, page, limit: PAGE_SIZE });
  const premiumSummaryQuery = useInsurancePremiumSummary(filters);
  const historyQuery = useInsuranceTerms(
    selectedRecord?.memberId,
    selectedRecord !== null,
    {
      page: historyPage,
      limit: PAGE_SIZE,
    },
  );
  const records = recordsQuery.isError ? undefined : recordsQuery.data;
  const history = historyQuery.isError ? undefined : historyQuery.data;

  const openHistory = (record: InsuranceMembership) => {
    setHistoryPage(1);
    setSelectedRecord(record);
  };
  const closeHistory = () => setSelectedRecord(null);

  return (
    <DashboardLayout>
      <PageHeader title="Insurance Monitoring" />

      <Box
        role="group"
        aria-label="Insurance filters"
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          gap: 2,
          mb: 3,
        }}
      >
        <TextField
          size="small"
          label="Search by borrower or membership number"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={{ width: { xs: "100%", sm: 380 } }}
        />
        <TextField
          id="insurance-center-filter"
          size="small"
          select
          label="Center"
          value={centerId}
          disabled={
            !centersQuery.data &&
            (centersQuery.isLoading || centersQuery.isError)
          }
          helperText={centersQuery.isLoading ? "Loading centers…" : undefined}
          onChange={(event) => {
            setCenterId(event.target.value);
            setPage(1);
          }}
          sx={{ width: { xs: "100%", sm: 220 } }}
        >
          <MenuItem value="">All centers</MenuItem>
          {centersQuery.data?.map(({ id, name }) => (
            <MenuItem key={id} value={id}>
              {name}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      {centersQuery.isError && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => centersQuery.refetch()}
            >
              Retry centers
            </Button>
          }
        >
          Center filters are unavailable.{" "}
          {getApiErrorMessage(centersQuery.error)}
        </Alert>
      )}

      {premiumSummaryQuery.isError ? (
        <RequestErrorAlert
          message={`Unable to load the total for recorded insurance payments. ${getApiErrorMessage(premiumSummaryQuery.error)}`}
          onRetry={() => premiumSummaryQuery.refetch()}
        />
      ) : premiumSummaryQuery.data ? (
        <Typography variant="body2" sx={{ mb: 1 }}>
          Total recorded insurance payments for matching records{" "}
          <Box component="strong">
            {formatPremiumTotal(premiumSummaryQuery.data.totalRecordedPremium)}
          </Box>
        </Typography>
      ) : (
        <Typography
          role="status"
          variant="body2"
          color="text.secondary"
          sx={{ mb: 1 }}
        >
          Loading total recorded insurance payments…
        </Typography>
      )}

      {records && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Coverage status as of {date.format(new Date(records.asOf))} (Manila
          time).
        </Typography>
      )}

      {recordsQuery.isError ? (
        <RequestErrorAlert
          message={`Unable to load insurance records. ${getApiErrorMessage(recordsQuery.error)}`}
          onRetry={() => recordsQuery.refetch()}
        />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table
            size="small"
            aria-label="Insurance records"
            sx={{ minWidth: 880 }}
          >
            <TableHead>
              <TableRow>
                <TableCell>Borrower</TableCell>
                <TableCell>Center</TableCell>
                <TableCell>Membership number</TableCell>
                <TableCell align="right">Recorded insurance payment</TableCell>
                <TableCell>Enrollment date</TableCell>
                <TableCell>Valid until</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Coverage history</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {records?.items.map((record) => (
                <TableRow key={record.memberId} hover>
                  <TableCell component="th" scope="row">
                    {record.borrowerName}
                  </TableCell>
                  <TableCell>{record.centerName ?? "Unassigned"}</TableCell>
                  <TableCell>{record.membershipNumber}</TableCell>
                  <CoverageTermCells term={record.latestTerm} />
                  <TableCell align="right">
                    <Button
                      size="small"
                      aria-label={`View history for ${record.borrowerName}`}
                      onClick={() => openHistory(record)}
                    >
                      View history
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {recordsQuery.isLoading && (
                <TableRow>
                  <TableCell align="center" colSpan={8}>
                    <Typography role="status">
                      Loading insurance records…
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {records?.items.length === 0 && (
                <TableRow>
                  <TableCell align="center" colSpan={8}>
                    {debouncedSearch || centerId
                      ? "No matching insurance records."
                      : "No insurance records."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {records && records.totalPages > 1 && (
        <Pagination
          aria-label="Insurance records pagination"
          count={records.totalPages}
          page={page}
          onChange={(_, value) => setPage(value)}
          color="primary"
          sx={{ mt: 2, "& .MuiPagination-ul": { justifyContent: "center" } }}
        />
      )}

      <Dialog
        open={selectedRecord !== null}
        onClose={closeHistory}
        maxWidth="md"
        fullWidth
        aria-labelledby="insurance-history-title"
        aria-describedby="insurance-history-member"
      >
        <DialogTitle id="insurance-history-title">Coverage history</DialogTitle>
        <DialogContent>
          {selectedRecord && (
            <DialogContentText id="insurance-history-member" sx={{ mb: 2 }}>
              {selectedRecord.borrowerName} · {selectedRecord.membershipNumber}
            </DialogContentText>
          )}
          {historyQuery.isError && (
            <RequestErrorAlert
              message={`Unable to load coverage history. ${getApiErrorMessage(historyQuery.error)}`}
              onRetry={() => historyQuery.refetch()}
            />
          )}
          {historyQuery.isLoading && (
            <Typography role="status" color="text.secondary">
              Loading coverage history…
            </Typography>
          )}
          {history?.items.length === 0 && (
            <Typography color="text.secondary">
              No coverage terms recorded.
            </Typography>
          )}
          {selectedRecord && history && history.items.length > 0 && (
            <TableContainer>
              <Table size="small" aria-label="Insurance coverage terms" sx={{ minWidth: 620 }}>
                <TableHead>
                  <TableRow>
                    <TableCell align="right">
                      Recorded insurance payment
                    </TableCell>
                    <TableCell>Enrollment date</TableCell>
                    <TableCell>Valid until</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Coverage proof</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {history.items.map((term) => (
                    <TableRow key={term.id}>
                      <CoverageTermCells term={term} />
                      <TableCell align="right">
                        <InsuranceCoverageProofButton
                          borrowerName={selectedRecord.borrowerName}
                          membershipNumber={selectedRecord.membershipNumber}
                          term={term}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
          {history && history.totalPages > 1 && (
            <Pagination
              aria-label="Coverage history pagination"
              count={history.totalPages}
              page={historyPage}
              onChange={(_, value) => setHistoryPage(value)}
              color="primary"
              sx={{
                mt: 2,
                "& .MuiPagination-ul": { justifyContent: "center" },
              }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button autoFocus onClick={closeHistory}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </DashboardLayout>
  );
}
