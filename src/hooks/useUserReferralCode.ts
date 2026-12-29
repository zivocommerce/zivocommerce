"use client";

import { useEffect, useState } from "react";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { isValidReferralCode } from "@/utils/referral";

export function useUserReferralCode(): string | null {
  const { status, userId } = useGen3Session();
  const [referralCode, setReferralCode] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "authenticated" || !userId) {
      setReferralCode(null);
      return;
    }
    let cancelled = false;
    Promise.resolve(getGen3BrowserClient().rpc("ensure_my_referral_code"))
      .then(({ data, error }) => {
        if (cancelled) return;
        setReferralCode(
          !error && typeof data === "string" && isValidReferralCode(data)
            ? data
            : null,
        );
      })
      .catch(() => {
        if (!cancelled) setReferralCode(null);
      });
    return () => {
      cancelled = true;
    };
  }, [status, userId]);

  return referralCode;
}
