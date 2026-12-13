import type { ReactNode } from "react";
import {
  Box,
  Chip,
  MenuItem,
  Pagination,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { InsurancePagedResult, InsuranceSort } from "../types";

export function InsuranceStatusChip({
  label,
  color,
  variant = "outlined",
}: {
  label: string;
  color: "default" | "success" | "warning" | "error" | "info";
  variant?: "outlined" | "filled";
}) {
  return (
    <Chip
      label={label}
      color={color}
      variant={variant}
      size="small"
      sx={(theme) => ({
        color: "text.primary",
        fontWeight: 600,
        bgcolor:
          color === "default"
            ? "action.hover"
            : alpha(theme.palette[color].main, 0.12),
      })}
    />
  );
}

export function InsuranceTableHead({ children }: { children: ReactNode }) {
  return (
    <TableHead
      sx={{
        "& .MuiTableCell-head": {
          bgcolor: "action.hover",
          color: "text.primary",
          fontWeight: 600,
          whiteSpace: "nowrap",
        },
      }}
    >
      <TableRow>{children}</TableRow>
    </TableHead>
  );
}

export function InsuranceSortHeader<Field extends string>({
  label,
  field,
  sort,
  onSort,
  defaultDirection = "asc",
}: {
  label: string;
  field: Field;
  sort: InsuranceSort<Field>;
  onSort: (sort: InsuranceSort<Field>) => void;
  defaultDirection?: "asc" | "desc";
}) {
  const active = sort.sortBy === field;
  const direction = active ? sort.sortDirection : defaultDirection;
  const reverseDirection = direction === "asc" ? "desc" : "asc";

  return (
    <TableCell scope="col" sortDirection={active ? direction : false}>
      <TableSortLabel
        active={active}
        direction={direction}
        onClick={() =>
          onSort({
            sortBy: field,
            sortDirection: active ? reverseDirection : defaultDirection,
          })
        }
        sx={{
          "&.Mui-active, &.Mui-active .MuiTableSortLabel-icon": {
            color: "primary.main",
          },
          "&:not(.Mui-active) .MuiTableSortLabel-icon": { opacity: 0.35 },
        }}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );
}

export function InsuranceListPagination({
  label,
  result,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  label: string;
  result: Pick<
    InsurancePagedResult<unknown>,
    "total" | "page" | "totalPages" | "limit"
  >;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const page = Math.min(result.page, result.totalPages);
  const start = (page - 1) * result.limit + 1;
  const end = Math.min(page * result.limit, result.total);

  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 2,
        p: 2,
        borderTop: 1,
        borderColor: "divider",
      }}
    >
      <Typography variant="body2" color="text.secondary" role="status">
        {result.total === 0
          ? "0 results"
          : `${start}–${end} of ${result.total}`}
      </Typography>
      {result.totalPages > 1 && (
        <Pagination
          aria-label={label}
          color="primary"
          count={result.totalPages}
          page={page}
          onChange={(_, nextPage) => onPageChange(nextPage)}
          size="small"
        />
      )}
      <TextField
        id="insurance-rows-per-page"
        select
        size="small"
        label="Rows per page"
        value={pageSize}
        onChange={(event) => onPageSizeChange(Number(event.target.value))}
        sx={{ minWidth: 120 }}
      >
        {[10, 25, 50].map((size) => (
          <MenuItem key={size} value={size}>
            {size}
          </MenuItem>
        ))}
      </TextField>
    </Box>
  );
}
