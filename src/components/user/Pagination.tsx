"use client";

import { useTranslations } from "next-intl";

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
}

export default function Pagination({
  currentPage,
  totalItems,
  itemsPerPage,
  onPageChange,
}: PaginationProps) {
  const t = useTranslations("frontend");
  const totalPages = Math.ceil(totalItems / itemsPerPage);

  if (totalPages <= 1) return null;

  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <div className="zivo-pager">
      <div className="zivo-pager-facts">
        {t("pager.listing", {
          start: startItem,
          end: endItem,
          total: totalItems,
        })}
      </div>
      <div className="zivo-pager-handles">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="zivo-pager-ctl"
        >
          {t("pager.earlier")}
        </button>
        <span className="zivo-pager-now">
          {currentPage} / {totalPages}
        </span>
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="zivo-pager-ctl"
        >
          {t("pager.later")}
        </button>
      </div>
    </div>
  );
}
