"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Alert, Button, Snackbar } from "@mui/material";
import {
  revalidateStorefront,
  STOREFRONT_REFRESH_FAILED_EVENT,
} from "@/lib/admin/revalidateStorefront";

type NoticeState = "hidden" | "failed" | "retrying" | "retried";

/** The admin write already succeeded, so a failed bump is a warning with a retry, not an error. */
export default function StorefrontRefreshFailedNotice() {
  const t = useTranslations("admin");
  const [state, setState] = useState<NoticeState>("hidden");

  useEffect(() => {
    const onFailed = () => setState("failed");
    window.addEventListener(STOREFRONT_REFRESH_FAILED_EVENT, onFailed);
    return () =>
      window.removeEventListener(STOREFRONT_REFRESH_FAILED_EVENT, onFailed);
  }, []);

  const retry = async () => {
    setState("retrying");
    // A failed retry dispatches the event again and puts the notice back.
    if (await revalidateStorefront("site")) setState("retried");
  };

  const close = () => setState("hidden");

  return (
    <Snackbar
      open={state !== "hidden"}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      autoHideDuration={state === "retried" ? 3000 : null}
      onClose={(_, reason) => {
        if (reason !== "clickaway") close();
      }}
    >
      {state === "retried" ? (
        <Alert severity="success" onClose={close}>
          {t("common.storefrontRefreshRetried")}
        </Alert>
      ) : (
        <Alert
          severity="warning"
          action={
            <>
              <Button
                color="inherit"
                size="small"
                disabled={state === "retrying"}
                onClick={retry}
              >
                {t("common.retry")}
              </Button>
              <Button color="inherit" size="small" onClick={close}>
                {t("common.close")}
              </Button>
            </>
          }
        >
          {t("common.storefrontRefreshFailed")}
        </Alert>
      )}
    </Snackbar>
  );
}
