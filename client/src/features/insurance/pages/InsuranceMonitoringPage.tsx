import { useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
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
import DashboardLayout from "@components/layout/PrivateLayout";
import { getManilaBusinessDate } from "@utils/dateTime";
import { getCoverageState, getValidUntil } from "../coverage";
import type { CoverageDates } from "../coverage";

type CoverageTerm = CoverageDates & {
  recordedPremium: number;
};

type InsuranceRecord = {
  memberId: string;
  borrowerName: string;
  center: string;
  membershipNumber: string;
  latestTerm: CoverageTerm;
  previousTerms: CoverageTerm[];
};

function sampleTerm(enrolledOn: string, suspendedOn?: string): CoverageTerm {
  return {
    enrolledOn,
    validUntil: getValidUntil(enrolledOn),
    suspendedOn,
    recordedPremium: 400,
  };
}

const sampleRecords: InsuranceRecord[] = [
  {
    memberId: "sample-member-1",
    borrowerName: "Ella Villamor",
    center: "Mabini Center",
    membershipNumber: "INS-0104",
    latestTerm: sampleTerm("2026-07-22"),
    previousTerms: [sampleTerm("2026-01-23", "2026-07-22")],
  },
  {
    memberId: "sample-member-2",
    borrowerName: "Jonas Alipio",
    center: "Mabini Center",
    membershipNumber: "INS-0127",
    latestTerm: sampleTerm("2026-12-04"),
    previousTerms: [],
  },
  {
    memberId: "sample-member-3",
    borrowerName: "Rina Abad",
    center: "Riverside Center",
    membershipNumber: "INS-0138",
    latestTerm: sampleTerm("2026-08-31"),
    previousTerms: [],
  },
];

const centerOptions = [...new Set(sampleRecords.map(({ center }) => center))];
const currency = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
const date = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function CoverageTermCells({
  term,
  asOf,
}: {
  term: CoverageTerm;
  asOf: string;
}) {
  const { status, showRenewalReminder } = getCoverageState(term, asOf);
  return (
    <>
      <TableCell align="right">
        {currency.format(term.recordedPremium)}
      </TableCell>
      <TableCell>{date.format(new Date(term.enrolledOn))}</TableCell>
      <TableCell>{date.format(new Date(term.validUntil))}</TableCell>
      <TableCell>
        {showRenewalReminder ? "Expiring soon" : status}
        {status === "Suspended" && term.suspendedOn && (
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
  const [center, setCenter] = useState("all");
  const [selectedRecord, setSelectedRecord] = useState<InsuranceRecord | null>(
    null,
  );

  const asOf = getManilaBusinessDate();
  const query = search.trim().toLowerCase();
  const matchingRecords = sampleRecords.filter((record) => {
    const matchesSearch =
      record.borrowerName.toLowerCase().includes(query) ||
      record.membershipNumber.toLowerCase().includes(query);
    return matchesSearch && (center === "all" || record.center === center);
  });

  return (
    <DashboardLayout>
      <PageHeader
        title="Insurance Monitoring"
        description="Prototype with fictional records. Coverage status uses the current Manila date."
      />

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
          value={center}
          onChange={(event) => setCenter(event.target.value)}
          sx={{ width: { xs: "100%", sm: 220 } }}
        >
          <MenuItem value="all">All centers</MenuItem>
          {centerOptions.map((name) => (
            <MenuItem key={name} value={name}>
              {name}
            </MenuItem>
          ))}
        </TextField>
      </Box>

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
              <TableCell align="right">Recorded premium</TableCell>
              <TableCell>Enrollment date</TableCell>
              <TableCell>Valid until</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Coverage history</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {matchingRecords.map((record) => (
              <TableRow key={record.memberId} hover>
                <TableCell component="th" scope="row">
                  {record.borrowerName}
                </TableCell>
                <TableCell>{record.center}</TableCell>
                <TableCell>{record.membershipNumber}</TableCell>
                <CoverageTermCells term={record.latestTerm} asOf={asOf} />
                <TableCell align="right">
                  <Button
                    size="small"
                    aria-label={`View history for ${record.borrowerName}`}
                    onClick={() => setSelectedRecord(record)}
                  >
                    View history
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {matchingRecords.length === 0 && (
              <TableRow>
                <TableCell align="center" colSpan={8}>
                  No matching insurance records.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={selectedRecord !== null}
        onClose={() => setSelectedRecord(null)}
        maxWidth="sm"
        fullWidth
        aria-labelledby="insurance-history-title"
      >
        <DialogTitle id="insurance-history-title">Coverage history</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {selectedRecord?.borrowerName} · {selectedRecord?.membershipNumber}
          </DialogContentText>
          {selectedRecord && selectedRecord.previousTerms.length > 0 ? (
            <Table size="small" aria-label="Previous insurance terms">
              <TableHead>
                <TableRow>
                  <TableCell align="right">Recorded premium</TableCell>
                  <TableCell>Enrollment date</TableCell>
                  <TableCell>Valid until</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {selectedRecord.previousTerms.map((term) => (
                  <TableRow key={term.enrolledOn}>
                    <CoverageTermCells term={term} asOf={asOf} />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Typography color="text.secondary">
              No previous coverage terms.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedRecord(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </DashboardLayout>
  );
}
