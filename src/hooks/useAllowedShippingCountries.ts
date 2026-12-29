"use client";

import { useEffect, useState } from "react";
import { fetchAllowedShippingCountries } from "@/lib/shipping/fetchAllowedShippingCountries";

export function useAllowedShippingCountries() {
  const [allowedCodes, setAllowedCodes] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void fetchAllowedShippingCountries()
      .then((codes) => {
        if (!cancelled) setAllowedCodes(codes);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { allowedCodes, loading };
}
