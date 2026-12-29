"use client";

import { useEffect, useState } from "react";
import {
  countOfficialImportSelection,
  type OfficialImportSelectionKind,
} from "@/lib/admin/countOfficialImportSelection";

/** Resolves how many importable content units are in the picked folder. */
export function useOfficialImportSelectionCount(
  folder: FileList | null,
  kind: OfficialImportSelectionKind,
): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (!folder || folder.length === 0) {
      setCount(null);
      return;
    }

    setCount(null);
    void countOfficialImportSelection(folder, kind)
      .then((value) => {
        if (!cancelled) setCount(value);
      })
      .catch(() => {
        if (!cancelled) setCount(0);
      });

    return () => {
      cancelled = true;
    };
  }, [folder, kind]);

  return count;
}
