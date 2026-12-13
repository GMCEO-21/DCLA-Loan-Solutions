import { useEffect, useState } from "react";
import { useQuery } from "react-query";
import HistoryIcon from "@mui/icons-material/History";
import {
  Alert,
  Box,
  Button,
  CardActionArea,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Pagination,
  Paper,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import PageHeader from "@components/common/PageHeader";
import RequestErrorAlert from "@components/common/RequestErrorAlert";
import DashboardLayout from "@components/layout/PrivateLayout";
import { CentersAPI } from "@features/centers/api";
import { centerKeys } from "@features/centers/hooks/useCenters";
import { canSubmitInsuranceRequests } from "@features/auth/access";
import { useAuthStore } from "@features/auth/authStore";
import { getApiErrorMessage } from "@utils/apiError";
import InsuranceCoverageStatus from "../components/InsuranceCoverageStatus";
import InsuranceMemberStatusDialog from "../components/InsuranceMemberStatusDialog";
import { InsuranceCoverageProofButton } from "../components/InsuranceCoverageProof";
import { InsuranceRequestSubmitDialog } from "../components/InsuranceRequestSubmitDialog";
import {
  InsuranceListPagination,
  InsuranceSortHeader,
  InsuranceTableHead,
} from "../components/InsuranceListControls";
import {
  useInsuranceCoverageSummary,
  useInsuranceList,
  useInsurancePremiumSummary,
  useInsuranceTerms,
} from "../hooks/useInsurance";
import type {
  InsuranceCoverageFilter,
  InsuranceCoverageTerm,
  InsuranceMembership,
  InsuranceMembershipSortField,
  InsuranceSort,
} from "../types";

const PAGE_SIZE = 10;
const rowActionSx = {
  px: 0.75,
  py: 0,
  minHeight: 32,
  minWidth: 0,
  whiteSpace: "nowrap",
  "@media (min-width: 1400px)": { px: 1 },
  "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main" },
};
const coverageOptions = [
  {
    value: "covered",
    label: "Covered now",
    detail: "Includes expiring soon",
    color: "success.dark",
  },
  {
    value: "expiringSoon",
    label: "Expiring soon",
    detail: "Fewer than 60 days left",
    color: "warning.dark",
  },
  {
    value: "expired",
    label: "Expired",
    detail: "Past the valid-until date",
    color: "error.dark",
  },
] as const satisfies ReadonlyArray<{
  value: InsuranceCoverageFilter;
  label: string;
  detail: string;
  color: string;
}>;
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

function CoverageTermCells({
  term,
  showPayment = true,
}: {
  term: InsuranceCoverageTerm | null;
  showPayment?: boolean;
}) {
  return (
    <>
      {showPayment && (
        <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
          {term?.recordedPremium != null
            ? currency.format(Number(term.recordedPremium))
            : "—"}
        </TableCell>
      )}
      <TableCell sx={{ whiteSpace: "nowrap" }}>
        {term ? date.format(new Date(term.enrolledOn)) : "—"}
      </TableCell>
      <TableCell sx={{ whiteSpace: "nowrap" }}>
        {term ? date.format(new Date(term.validUntil)) : "—"}
      </TableCell>
    </>
  );
}

export default function InsuranceMonitoringPage() {
  const role = useAuthStore((state) => state.user?.role);
  const canViewPayments = role === "admin" || role === "manager";
  const canSubmitRenewal = canSubmitInsuranceRequests(role);
  const showActions = canViewPayments || canSubmitRenewal;
  const [coverage, setCoverage] = useState<InsuranceCoverageFilter | "">("");
  const [statusMember, setStatusMember] = useState<InsuranceMembership | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [centerId, setCenterId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [sort, setSort] = useState<InsuranceSort<InsuranceMembershipSortField>>(
    {
      sortBy: "borrower",
      sortDirection: "asc",
    },
  );
  const [historyPage, setHistoryPage] = useState(1);
  const [selectedRecord, setSelectedRecord] =
    useState<InsuranceMembership | null>(null);
  const [renewalRecord, setRenewalRecord] =
    useState<InsuranceMembership | null>(null);
  const [renewalSubmitted, setRenewalSubmitted] = useState(false);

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
  const recordsQuery = useInsuranceList({
    ...filters,
    ...sort,
    coverage: coverage || undefined,
    page,
    limit: pageSize,
  });
  const coverageSummary = useInsuranceCoverageSummary(filters);
  const premiumSummaryQuery = useInsurancePremiumSummary(
    filters,
    canViewPayments,
  );
  const historyQuery = useInsuranceTerms(
    selectedRecord?.memberId,
    canViewPayments && selectedRecord !== null,
    {
      page: historyPage,
      limit: PAGE_SIZE,
    },
  );
  const records = recordsQuery.isError ? undefined : recordsQuery.data;
  const history =
    canViewPayments && !historyQuery.isError ? historyQuery.data : undefined;
  const tableColumns = 6 + Number(canViewPayments) + Number(showActions);
  const lastPage = records?.totalPages;
  useEffect(() => {
    if (lastPage !== undefined && page > lastPage) setPage(lastPage);
  }, [lastPage, page]);

  const changeSort = (
    nextSort: InsuranceSort<InsuranceMembershipSortField>,
  ) => {
    setSort(nextSort);
    setPage(1);
  };

  const selectCoverage = (value: InsuranceCoverageFilter | "") => {
    setCoverage(value);
    setPage(1);
    if (value === "expiringSoon") {
      setSort({ sortBy: "validUntil", sortDirection: "asc" });
    }
  };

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
          flexWrap: "wrap",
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
          SelectProps={{ displayEmpty: true }}
          InputLabelProps={{ shrink: true }}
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
        <TextField
          id="insurance-status-filter"
          size="small"
          select
          label="Coverage status"
          SelectProps={{ displayEmpty: true }}
          InputLabelProps={{ shrink: true }}
          value={coverage}
          onChange={(event) =>
            selectCoverage(event.target.value as InsuranceCoverageFilter | "")
          }
          sx={{ width: { xs: "100%", sm: 185 } }}
        >
          <MenuItem value="">All coverage</MenuItem>
          {coverageOptions.map(({ value, label }) => (
            <MenuItem key={value} value={value}>
              {label}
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

      {coverageSummary.isError && (
        <RequestErrorAlert
          message={`Unable to load coverage totals. ${getApiErrorMessage(coverageSummary.error)}`}
          onRetry={() => coverageSummary.refetch()}
        />
      )}
      {canViewPayments && premiumSummaryQuery.isError && (
        <RequestErrorAlert
          message={`Unable to load the total for recorded insurance payments. ${getApiErrorMessage(premiumSummaryQuery.error)}`}
          onRetry={() => premiumSummaryQuery.refetch()}
        />
      )}
      <Box
        component="section"
        aria-label="Coverage summary for matching members"
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            lg: `repeat(${canViewPayments ? 4 : 3}, minmax(0, 1fr))`,
          },
          gap: { xs: 1, sm: 2 },
          mb: 2,
        }}
      >
        {coverageOptions.map(({ value, label, detail, color }) => (
          <Paper
            key={value}
            variant="outlined"
            sx={{
              borderColor: coverage === value ? "primary.main" : "divider",
            }}
          >
            <CardActionArea
              aria-pressed={coverage === value}
              onClick={() => selectCoverage(coverage === value ? "" : value)}
              sx={{
                p: { xs: 1.5, sm: 2 },
                height: "100%",
                borderRadius: "inherit",
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                justifyContent: "flex-start",
              }}
            >
              <Typography variant="body2" fontWeight={600}>
                {label}
              </Typography>
              <Typography
                variant="h5"
                component="p"
                color={color}
                sx={{ my: 0.25, fontVariantNumeric: "tabular-nums" }}
              >
                {coverageSummary.data?.[value].toLocaleString() ?? "—"}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {detail}
              </Typography>
            </CardActionArea>
          </Paper>
        ))}
        {canViewPayments && (
          <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
            <Typography variant="body2" fontWeight={600}>
              Recorded insurance payments
            </Typography>
            <Typography
              variant="h5"
              component="p"
              color="primary.main"
              sx={{
                my: 0.25,
                fontVariantNumeric: "tabular-nums",
                overflowWrap: "anywhere",
              }}
            >
              {premiumSummaryQuery.data
                ? formatPremiumTotal(
                    premiumSummaryQuery.data.totalRecordedPremium,
                  )
                : "—"}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              All terms for matching members
            </Typography>
          </Paper>
        )}
      </Box>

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
        <Paper variant="outlined" sx={{ overflow: "hidden" }}>
          <TableContainer
            role="region"
            aria-label="Insurance records table"
            tabIndex={0}
            sx={{
              maxWidth: "100%",
              overflowX: "auto",
              "&:focus-visible": {
                outline: "2px solid",
                outlineColor: "primary.main",
                outlineOffset: -2,
              },
            }}
          >
            <Table
              size="small"
              aria-label="Insurance records"
              sx={{
                minWidth: canViewPayments ? 920 : 740,
                "& .MuiTableCell-root": {
                  px: 1,
                  verticalAlign: "middle",
                  "@media (min-width: 1400px)": { px: 1.5 },
                },
                "& .MuiTableBody-root .MuiTableRow-root": { height: 64 },
                "& .MuiTableBody-root .MuiTableCell-root": { py: 1.25 },
                "& .MuiTableHead-root .MuiTableCell-head": {
                  whiteSpace: "normal",
                  lineHeight: 1.4,
                },
                "& .MuiTableSortLabel-icon": { flexShrink: 0 },
                "& .MuiTableSortLabel-root.Mui-focusVisible": {
                  outline: "2px solid",
                  outlineColor: "primary.main",
                  outlineOffset: 2,
                },
              }}
            >
              <InsuranceTableHead>
                <InsuranceSortHeader
                  label="Borrower"
                  field="borrower"
                  sort={sort}
                  onSort={changeSort}
                />
                <TableCell>Status</TableCell>
                <InsuranceSortHeader
                  label="Center"
                  field="center"
                  sort={sort}
                  onSort={changeSort}
                />
                <InsuranceSortHeader
                  label="Membership number"
                  field="membershipNumber"
                  sort={sort}
                  onSort={changeSort}
                />
                {canViewPayments && (
                  <TableCell align="right">Recorded payment</TableCell>
                )}
                <InsuranceSortHeader
                  label="Enrollment date"
                  field="enrolledOn"
                  sort={sort}
                  onSort={changeSort}
                />
                <InsuranceSortHeader
                  label="Valid until"
                  field="validUntil"
                  sort={sort}
                  onSort={changeSort}
                />
                {showActions && (
                  <TableCell align="right" scope="col" sx={{ width: "1%" }}>
                    Actions
                  </TableCell>
                )}
              </InsuranceTableHead>
              <TableBody>
                {records?.items.map((record) => (
                  <TableRow key={record.memberId} hover>
                    <TableCell
                      component="th"
                      scope="row"
                      sx={{ fontWeight: 600, minWidth: 120 }}
                    >
                      <Button
                        size="small"
                        onClick={() => setStatusMember(record)}
                        sx={{
                          p: 0,
                          minWidth: 0,
                          textAlign: "left",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {record.borrowerName}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <InsuranceCoverageStatus
                        term={record.latestTerm}
                        asOf={records.asOf}
                      />
                    </TableCell>
                    <TableCell sx={{ minWidth: 80, overflowWrap: "anywhere" }}>
                      {record.centerName ?? "Unassigned"}
                    </TableCell>
                    <TableCell
                      sx={{
                        minWidth: 132,
                        overflowWrap: "anywhere",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {record.membershipNumber}
                    </TableCell>
                    <CoverageTermCells
                      term={record.latestTerm}
                      showPayment={canViewPayments}
                    />
                    {showActions && (
                      <TableCell align="right">
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            gap: 0.75,
                          }}
                        >
                          {canSubmitRenewal &&
                            record.latestTerm?.showRenewalReminder && (
                              <Button
                                size="small"
                                variant="outlined"
                                aria-label={`Request renewal for ${record.borrowerName}`}
                                onClick={() => setRenewalRecord(record)}
                                sx={rowActionSx}
                              >
                                Request renewal
                              </Button>
                            )}
                          {canViewPayments && (
                            <Button
                              size="small"
                              startIcon={<HistoryIcon />}
                              aria-label={`View insurance history for ${record.borrowerName}`}
                              onClick={() => openHistory(record)}
                              sx={rowActionSx}
                            >
                              History
                            </Button>
                          )}
                          {!canViewPayments &&
                            !record.latestTerm?.showRenewalReminder && (
                              <Typography
                                component="span"
                                color="text.secondary"
                              >
                                —
                              </Typography>
                            )}
                        </Box>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {recordsQuery.isLoading && (
                  <TableRow>
                    <TableCell align="center" colSpan={tableColumns}>
                      <Typography role="status">
                        Loading insurance records…
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {records?.items.length === 0 && (
                  <TableRow>
                    <TableCell align="center" colSpan={tableColumns}>
                      {coverage === "expiringSoon"
                        ? "No matching coverage is expiring soon."
                        : debouncedSearch || centerId || coverage
                          ? "No matching insurance records."
                          : "No insurance records."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {records && (
            <InsuranceListPagination
              label="Insurance records pagination"
              result={records}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          )}
        </Paper>
      )}

      {statusMember && (
        <InsuranceMemberStatusDialog
          memberId={statusMember.memberId}
          borrowerName={statusMember.borrowerName}
          onClose={() => setStatusMember(null)}
        />
      )}

      {canSubmitRenewal && renewalRecord?.latestTerm && (
        <InsuranceRequestSubmitDialog
          renewalTarget={{
            memberId: renewalRecord.memberId,
            termId: renewalRecord.latestTerm.id,
          }}
          onClose={() => setRenewalRecord(null)}
          onSubmitted={() => {
            setRenewalRecord(null);
            setRenewalSubmitted(true);
          }}
        />
      )}
      <Snackbar
        open={renewalSubmitted}
        autoHideDuration={5000}
        onClose={() => setRenewalSubmitted(false)}
      >
        <Alert severity="success" onClose={() => setRenewalSubmitted(false)}>
          Renewal request submitted for confirmation.
        </Alert>
      </Snackbar>

      <Dialog
        open={canViewPayments && selectedRecord !== null}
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
              <Table
                size="small"
                aria-label="Insurance coverage terms"
                sx={{ minWidth: 620 }}
              >
                <InsuranceTableHead>
                  <TableCell align="right">
                    Recorded insurance payment
                  </TableCell>
                  <TableCell>Enrollment date</TableCell>
                  <TableCell>Valid until</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Coverage proof</TableCell>
                </InsuranceTableHead>
                <TableBody>
                  {history.items.map((term) => (
                    <TableRow key={term.id}>
                      <CoverageTermCells term={term} />
                      <TableCell>
                        <InsuranceCoverageStatus term={term} />
                      </TableCell>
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
