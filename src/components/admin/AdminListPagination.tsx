"use client";

import { Box, Pagination, Typography } from "@mui/material";
import { useTranslations } from "next-intl";

export default function AdminListPagination({
  page,
  pageSize,
  total,
  onPageChange,
  disabled = false,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("admin");
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(page, 1), pages);
  if (pages <= 1) return null;

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1,
        pt: 2,
      }}
    >
      <Typography variant="body2" color="text.secondary">
        {total === 0
          ? t("common.listTotal", { total: 0 })
          : t("common.listSummary", { total, page: current, pages })}
      </Typography>
      {total > 0 && (
        <Pagination
          count={pages}
          page={current}
          onChange={(_, next) => onPageChange(next)}
          disabled={disabled}
          color="primary"
          shape="rounded"
          siblingCount={1}
          boundaryCount={1}
        />
      )}
    </Box>
  );
}
