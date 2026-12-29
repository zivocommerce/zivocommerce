"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { getGen3EmailSettings } from "@/lib/admin/gen3EmailSettings";
import { SITE_CONFIG_KEYS } from "@/config/siteSettings";

const EmailSetupContext = createContext<boolean | null>(null);

export function EmailSetupProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getGen3EmailSettings()
      .then(({ values, passwordConfigured }) => {
        if (cancelled) return;
        const host = values[SITE_CONFIG_KEYS.smtpHost]?.trim();
        const user = values[SITE_CONFIG_KEYS.smtpUsername]?.trim();
        setReady(Boolean(host && user && passwordConfigured));
      })
      .catch(() => {
        if (!cancelled) setReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <EmailSetupContext.Provider value={ready}>
      {children}
    </EmailSetupContext.Provider>
  );
}

/** `null` while settings are loading, otherwise whether SMTP is saved. */
export function useEmailSetupReady() {
  return useContext(EmailSetupContext);
}
