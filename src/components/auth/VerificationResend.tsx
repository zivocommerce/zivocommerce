"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { loginCopy } from "@/i18n/login/authError";
import { requestAuthMail } from "@/lib/auth/requestAuthMail";

export default function VerificationResend({
  email,
  callbackURL,
  initialWait = 60,
  primary = false,
}: {
  email: string;
  callbackURL: string;
  initialWait?: number;
  primary?: boolean;
}) {
  const locale = useLocale();
  const copy = loginCopy(locale);
  const [seconds, setSeconds] = useState(initialWait);
  const [deadline, setDeadline] = useState(() =>
    initialWait ? Date.now() + initialWait * 1000 : 0,
  );
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  async function resend() {
    if (sending || seconds > 0) return;
    setSending(true);
    setStatus("");
    try {
      const { error } = await requestAuthMail({
        action: "resend",
        locale,
        email,
        callbackURL,
      });
      if (error && error.status !== 429) {
        setStatus(copy["ActionFailed"]);
        return;
      }
      const wait = Math.max(1, error?.retryAfter ?? 60);
      setSeconds(wait);
      setDeadline(Date.now() + wait * 1000);
      setStatus(error ? copy["VerifyInboxHint"] : copy["ResendMailHint"]);
    } catch {
      setStatus(copy["ActionFailed"]);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        className={primary ? "zivo-signin-sendoff" : undefined}
        type="button"
        disabled={sending || seconds > 0}
        onClick={resend}
      >
        {sending ? copy["Dispatching"] : copy["SendVerifyAgain"]}
        {seconds > 0 &&
          " (" + copy["SecsLeft"].replace("{n}", String(seconds)) + ")"}
      </button>
      <span role="status" className="zivo-signin-phase">
        {status}
      </span>
    </>
  );
}
