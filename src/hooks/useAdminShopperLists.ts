"use client";

import { useEffect, useState } from "react";
import {
  listGen3ShopperItems,
  listGen3ShopperSummaries,
  SHOPPER_LIST_PAGE_SIZE,
  type ShopperListKind,
  type ShopperListSummary,
} from "@/lib/admin/gen3ShopperLists";

export function useAdminShopperLists(kind: ShopperListKind) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [summaries, setSummaries] = useState<Awaited<
    ReturnType<typeof listGen3ShopperSummaries>
  > | null>(null);
  const [loading, setLoading] = useState(true);
  const [listFailed, setListFailed] = useState(false);
  const [selected, setSelected] = useState<ShopperListSummary | null>(null);
  const [details, setDetails] = useState<Awaited<
    ReturnType<typeof listGen3ShopperItems>
  > | null>(null);
  const [detailFailed, setDetailFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setListFailed(false);
    const timer = window.setTimeout(
      () => {
        void listGen3ShopperSummaries(kind, search.trim(), page)
          .then((data) => {
            if (!active) return;
            const lastPage = Math.max(
              0,
              Math.ceil(data.matched / SHOPPER_LIST_PAGE_SIZE) - 1,
            );
            if (page > lastPage) {
              setPage(lastPage);
              return;
            }
            setSummaries(data);
          })
          .catch((error) => {
            if (!active) return;
            console.error("Cannot read shopper summaries:", error);
            setListFailed(true);
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      },
      search ? 220 : 0,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [kind, page, search]);

  useEffect(() => {
    if (!selected) return;
    let active = true;
    void listGen3ShopperItems(kind, selected.owner)
      .then((items) => {
        if (active) setDetails(items);
      })
      .catch((error) => {
        if (!active) return;
        console.error("Cannot read shopper details:", error);
        setDetailFailed(true);
      });
    return () => {
      active = false;
    };
  }, [kind, selected]);

  return {
    search,
    page: Math.min(
      page,
      Math.max(
        0,
        Math.ceil((summaries?.matched ?? 0) / SHOPPER_LIST_PAGE_SIZE) - 1,
      ),
    ),
    setPage,
    loading,
    summaries,
    listFailed,
    selected,
    details,
    detailFailed,
    setSearch(value: string) {
      setSearch(value);
      setPage(0);
    },
    select(row: ShopperListSummary | null) {
      setDetails(null);
      setDetailFailed(false);
      setSelected(row);
    },
  };
}
