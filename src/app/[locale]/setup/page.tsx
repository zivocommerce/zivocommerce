"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import PageHero from "@/components/common/PageHero";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { adminHref } from "@/lib/admin/adminPaths";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  isBootstrapEmailValid,
  isBootstrapPasswordPolicyValid,
  normalizeBootstrapEmail,
} from "@/config/adminBootstrap";
import { localizedPath } from "@/i18n/localizedPath";

type SetupError =
  | "INVALID_EMAIL"
  | "PASSWORD_POLICY"
  | "PASSWORD_MISMATCH"
  | "INVALID_SETUP_SECRET"
  | "SETUP_SECRET_UNCONFIGURED"
  | "ALREADY_CLAIMED"
  | "USER_EXISTS"
  | "BOOTSTRAP_FAILED"
  | "SIGNIN_FAILED";

export default function SetupPage() {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const router = useRouter();
  const session = useGen3Session();
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [secret, setSecret] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"creating" | "signingIn" | null>(null);
  const [error, setError] = useState<SetupError | "">("");

  useEffect(() => {
    if (session.status === "configuring") return;
    let cancelled = false;

    void (async () => {
      try {
        const open = await getGen3BrowserClient().rpc(
          "first_catalog_admin_available",
        );
        if (cancelled) return;
        if (open.error) {
          setLoadError(true);
          setReady(true);
          return;
        }
        if (open.data === true) {
          setReady(true);
          return;
        }
        if (session.status === "authenticated") {
          const mine = await getGen3BrowserClient().rpc("can_manage_catalog");
          if (cancelled) return;
          if (mine.data === true) {
            router.replace(adminHref(locale, "/admin"));
            return;
          }
        }
        router.replace(localizedPath(locale, "/"));
      } catch {
        if (!cancelled) {
          setLoadError(true);
          setReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [locale, router, session.status]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const normalizedEmail = normalizeBootstrapEmail(email);
    if (!secret.trim()) {
      setError("INVALID_SETUP_SECRET");
      return;
    }
    if (!isBootstrapEmailValid(normalizedEmail)) {
      setError("INVALID_EMAIL");
      return;
    }
    if (password !== confirmPassword) {
      setError("PASSWORD_MISMATCH");
      return;
    }
    if (!isBootstrapPasswordPolicyValid(password)) {
      setError("PASSWORD_POLICY");
      return;
    }

    setBusy(true);
    setPhase("creating");
    try {
      const response = await fetch("/api/gen3/setup/first-admin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          secret: secret.trim(),
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: SetupError;
      } | null;
      if (!response.ok) {
        setPhase(null);
        setError(payload?.error ?? "BOOTSTRAP_FAILED");
        return;
      }

      setPhase("signingIn");
      const signedIn = await getGen3BrowserClient().auth.signIn.email({
        email: normalizedEmail,
        password,
      });
      if (signedIn.error || !signedIn.data?.session) {
        setPhase(null);
        setError("SIGNIN_FAILED");
        return;
      }
      window.location.assign(adminHref(locale, "/admin"));
    } catch {
      setPhase(null);
      setError("BOOTSTRAP_FAILED");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return <div className="zivo-signin-screen" aria-busy="true" />;
  }

  return (
    <div className="zivo-signin-screen">
      <PageHero title={t("bootstrap.heading")} />
      <div className="zivo-signin-holder">
        <p className="zivo-bootstrap-leadin">{t("bootstrap.leadin")}</p>
        <div className="zivo-signin-sheetform zivo-bootstrap-sheetform">
          {loadError ? (
            <p className="zivo-bootstrap-fault" role="alert">
              {t("bootstrap.faults.BOOTSTRAP_FAILED")}
            </p>
          ) : (
            <form onSubmit={submit}>
              <label className="zivo-bootstrap-slot">
                <span>{t("bootstrap.installkey")}</span>
                <input
                  type="password"
                  autoComplete="off"
                  value={secret}
                  onChange={(event) => setSecret(event.target.value)}
                  required
                  disabled={busy}
                />
              </label>
              <p className="zivo-bootstrap-cue">
                {t("bootstrap.installkeyCue")}
              </p>
              <label className="zivo-bootstrap-slot">
                <span>{t("bootstrap.mail")}</span>
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  disabled={busy}
                />
              </label>
              <label className="zivo-bootstrap-slot">
                <span>{t("bootstrap.secret")}</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={busy}
                />
              </label>
              <label className="zivo-bootstrap-slot">
                <span>{t("bootstrap.affirmSecret")}</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  disabled={busy}
                />
              </label>
              <p className="zivo-bootstrap-cue">{t("bootstrap.secretCue")}</p>
              {phase ? (
                <p className="zivo-bootstrap-phase" role="status">
                  {t(
                    phase === "signingIn"
                      ? "bootstrap.enteringInside"
                      : "bootstrap.making",
                  )}
                </p>
              ) : null}
              {error ? (
                <p className="zivo-bootstrap-fault" role="alert">
                  {t(`bootstrap.faults.${error}`)}
                </p>
              ) : null}
              {error === "SIGNIN_FAILED" || error === "ALREADY_CLAIMED" ? (
                <Link
                  className="zivo-signin-sendoff"
                  href={localizedPath(locale, "/login")}
                >
                  {t("bootstrap.headTowardSignin")}
                </Link>
              ) : (
                <button
                  className="zivo-signin-sendoff"
                  type="submit"
                  disabled={busy}
                >
                  {busy
                    ? t(
                        phase === "signingIn"
                          ? "bootstrap.enteringInsideCtl"
                          : "bootstrap.makingCtl",
                      )
                    : t("bootstrap.sendoff")}
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
