"use client";

import { isValidNewPassword } from "@/config/passwordPolicy";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import PageHero from "@/components/common/PageHero";
import LoginFormSkeleton from "@/components/user/skeleton/LoginFormSkeleton";
import { useGen3AuthStatus } from "@/hooks/useGen3AuthStatus";
import { parseAdminReturnPath } from "@/lib/admin/adminReturnPath";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { authErrorText, loginCopy, signInNotice } from "@/i18n/login/authError";
import { localizedPath } from "@/i18n/localizedPath";
import {
  getReferralCodeFromCookie,
  isValidReferralCode,
} from "@/utils/referral";
import { mergeLocalCartToServer } from "@/services/cartService";
import {
  consumeLoginReturnPath,
  peekLoginReturnPath,
} from "@/utils/requireAuth";
import { requestAuthMail } from "@/lib/auth/requestAuthMail";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import VerificationResend from "@/components/auth/VerificationResend";
import { useAuthFeedback, authField } from "@/components/auth/useAuthFeedback";
import AuthNoticeDialog from "@/components/auth/AuthNoticeDialog";
type Mode = "signIn" | "signUp" | "forgot";

type AuthNotice = {
  title: string;
  email: string;
  message: string;
  nextMode: Mode | null;
};

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFormSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6.5 0 10 6 10 6a18.4 18.4 0 0 1-4.1 4.6" />
      <path d="M6.1 6.8C3.8 8.4 2 12 2 12s3.5 6 10 6c1.6 0 3-.3 4.3-.9" />
    </svg>
  );
}

function LoginForm() {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const params = useSearchParams();
  const adminReturn = parseAdminReturnPath(params.get("next"));
  const authStatus = useGen3AuthStatus();
  const [mode, setMode] = useState<Mode>(
    params.get("mode") === "signUp"
      ? "signUp"
      : params.get("mode") === "forgot"
        ? "forgot"
        : "signIn",
  );
  const { note, clear, attributes, hint } = useAuthFeedback();
  const [notice, setNotice] = useState<AuthNotice | null>(null);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const copy = loginCopy(locale);
  const [pending, setPending] = useState<{
    email: string;
    callbackURL: string;
    initialWait: number;
  } | null>(null);
  const registered = mode === "signUp" && !!pending;
  const receipt = params.get("verification");
  const callbackError = params.has("error");

  useEffect(() => {
    if (!receipt) return;
    let active = true;
    async function confirmReturn() {
      let verified = false;
      if (!callbackError) {
        try {
          const result = await fetch(
            "/api/gen3/auth-mail?verification=" + encodeURIComponent(receipt!),
            { cache: "no-store" },
          );
          verified = result.ok && (await result.json()).verified === true;
        } catch {
          /* A failed lookup cannot confirm verification. */
        }
      }
      if (!active) return;
      const current = new URL(window.location.href);
      for (const key of ["verification", "error", "error_description", "mode"])
        current.searchParams.delete(key);
      window.history.replaceState(null, "", current.pathname + current.search);
      setMode("signIn");
      setPending(null);
      setNotice({
        title: copy[verified ? "MailConfirmed" : "MailConfirmFailed"],
        message: copy[verified ? "MailConfirmedHint" : "MailConfirmRetry"],
        email: "",
        nextMode: null,
      });
      setNoticeOpen(true);
    }
    void confirmReturn();
    return () => {
      active = false;
    };
  }, [receipt, callbackError, copy]);

  if (
    !receipt &&
    (params.has("token") || params.get("error") === "INVALID_TOKEN")
  )
    return <ResetPasswordForm />;

  function showNotice(
    email: string,
    message: string,
    nextMode: Mode | null = null,
  ) {
    clear();
    setNotice({
      title: copy["MailDispatched"],
      email,
      message,
      nextMode,
    });
    setNoticeOpen(true);
  }

  function showVerification(
    email: string,
    verificationURL: string,
    message: string,
    initialWait = 0,
  ) {
    setPending({ email, callbackURL: verificationURL, initialWait });
    setShowPassword(false);
    setNotice({
      title: copy["ConfirmYourMail"],
      email,
      message,
      nextMode: null,
    });
    setNoticeOpen(true);
  }

  function dismissNotice() {
    const nextMode = notice?.nextMode ?? null;
    setNoticeOpen(false);
    if (nextMode) {
      setMode(nextMode);
      setShowPassword(false);
    }
  }

  function switchMode(next: Mode) {
    if (busy || next === mode) return;
    if (next === "forgot" || (next === "signUp" && pending?.initialWait === 0))
      setPending(null);
    setMode(next);
    clear();
    setShowPassword(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || registered) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email")).trim();
    const password = String(values.get("password") ?? "");
    const confirm = String(values.get("confirm") ?? "");
    setBusy(true);
    clear();

    try {
      const { auth } = getGen3BrowserClient();
      const callback = new URL(
        localizedPath(locale, "/login"),
        window.location.origin,
      );
      if (adminReturn) callback.searchParams.set("next", adminReturn);
      const firstTouch = getReferralCodeFromCookie();
      if (firstTouch) callback.searchParams.set("signupRef", firstTouch);
      if (mode === "forgot") {
        const result = await requestAuthMail({
          action: "forgot",
          locale,
          email,
          callbackURL: new URL(
            localizedPath(locale, "/reset-password"),
            window.location.origin,
          ).href,
        });
        if (result.error) {
          note(
            result.error.status === 429
              ? copy["MailPause"].replace(
                  "{n}",
                  String(result.error.retryAfter ?? 60),
                )
              : authErrorText(locale, result.error),
            form,
            authField(result.error),
          );
          return;
        }
        form.reset();
        showNotice(email, copy["ResetMailHint"], "signIn");
        return;
      }

      if (mode === "signUp") {
        if (password !== confirm) {
          note(t("persona.secretDiffer"), form, "confirm");
          return;
        }
        if (!isValidNewPassword(password))
          return note(copy["SecretRules"], form, "password");
        const result = await requestAuthMail({
          action: "signup",
          locale,
          email,
          password,
          callbackURL: callback.href,
        });
        if (result.error) {
          note(
            result.error.status === 429
              ? copy["MailPause"].replace(
                  "{n}",
                  String(result.error.retryAfter ?? 60),
                )
              : authErrorText(locale, result.error),
            form,
            authField(result.error),
          );
          return;
        }
        if (!result.signedUp) {
          showVerification(email, callback.href, copy["SignupMailHint"], 60);
          return;
        }
      }

      const result = await auth.signIn.email({ email, password });
      if (result.error) {
        const reason = signInNotice(result.error.code);
        if (reason === "verification") {
          showVerification(email, callback.href, copy["MailStillOpen"]);
          return;
        }
        if (reason === "disabled") {
          setNotice({
            title: copy["AccountIsClosed"],
            email,
            message: copy["ClosedAccountHelp"],
            nextMode: null,
          });
          setNoticeOpen(true);
          return;
        }
        note(
          authErrorText(locale, result.error, true),
          form,
          authField(result.error, true),
        );
        return;
      }
      if (!result.data?.session) {
        note(t("gate.visitReloadMissed"));
        return;
      }

      const fromVerification = params.get("signupRef");
      const invite = isValidReferralCode(fromVerification)
        ? fromVerification
        : firstTouch;
      await Promise.all([
        mergeLocalCartToServer(),
        Promise.resolve(
          getGen3BrowserClient().rpc("register_signup_referral", {
            invite_code: invite ?? null,
          }),
        )
          .then(({ error }) => {
            if (error) console.warn("Referral registration failed", error.code);
          })
          .catch(() => console.warn("Referral registration unavailable")),
      ]);

      const { destination, hasSavedReturn } = peekLoginReturnPath(locale);
      consumeLoginReturnPath(locale);
      const target = new URL(
        adminReturn ??
          (hasSavedReturn ? destination : localizedPath(locale, "/cart")),
        window.location.origin,
      );
      window.location.assign(
        target.origin === window.location.origin
          ? target.href
          : localizedPath(locale, "/cart"),
      );
    } catch {
      note(t("gate.visitReloadMissed"));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    clear();
    try {
      const { error } = await getGen3BrowserClient().auth.signOut();
      if (error) note(authErrorText(locale, error));
    } catch {
      note(t("gate.visitReloadMissed"));
    } finally {
      setBusy(false);
    }
  }

  const passwordType = showPassword ? "text" : "password";

  return (
    <div className="zivo-signin-screen">
      <PageHero
        title={
          mode === "forgot"
            ? copy["RenewSecret"]
            : t(
                mode === "signUp"
                  ? "gate.enterAboveTowardMember"
                  : "gate.enterMember",
              )
        }
      />
      <div className="zivo-signin-holder">
        <div className="zivo-signin-sheetform">
          {authStatus === "authenticated" ? (
            <div className="zivo-signin-pane">
              <p className="zivo-signin-phase">{t("gate.helloAgain")}</p>
              <a
                className="zivo-signin-sendoff"
                href={adminReturn ?? localizedPath(locale, "/cart")}
              >
                {adminReturn ? t("gate.signinOkActProceed") : t("mast.bag")}
              </a>
              <div className="zivo-signin-anchors">
                <button type="button" disabled={busy} onClick={signOut}>
                  {t("gate.enterAway")}
                </button>
              </div>
              {hint()}
            </div>
          ) : (
            <>
              {mode !== "forgot" && (
                <div className="zivo-signin-panetabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signIn"}
                    className={mode === "signIn" ? "zivo-flag-lit" : undefined}
                    onClick={() => switchMode("signIn")}
                  >
                    {t("gate.enterInside")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signUp"}
                    className={mode === "signUp" ? "zivo-flag-lit" : undefined}
                    onClick={() => switchMode("signUp")}
                  >
                    {copy["CreateEntry"]}
                  </button>
                </div>
              )}
              <form
                className="zivo-signin-pane"
                method="post"
                action={localizedPath(locale, "/login")}
                onSubmit={submit}
                onInput={clear}
              >
                <label className="zivo-signin-slot">
                  {t("persona.mail")}
                  <input
                    name="email"
                    {...attributes("email")}
                    readOnly={busy}
                    onChange={(event) => {
                      if (
                        pending &&
                        event.currentTarget.value.trim().toLowerCase() !==
                          pending.email.toLowerCase()
                      )
                        setPending(null);
                    }}
                    type="email"
                    autoComplete="username"
                    required
                  />
                  {hint("email")}
                </label>
                {mode !== "forgot" && (
                  <label className="zivo-signin-slot">
                    {t("bootstrap.secret")}
                    <span className="zivo-signin-secret">
                      <input
                        name="password"
                        {...attributes("password")}
                        readOnly={busy || registered}
                        type={passwordType}
                        autoComplete={
                          mode === "signUp"
                            ? "new-password"
                            : "current-password"
                        }
                        minLength={mode === "signUp" ? 8 : undefined}
                        maxLength={128}
                        required
                      />
                      <button
                        type="button"
                        aria-label={
                          copy[showPassword ? "MaskSecret" : "RevealSecret"]
                        }
                        onClick={() => setShowPassword((visible) => !visible)}
                      >
                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                    </span>
                    {hint("password")}
                  </label>
                )}
                {mode === "signUp" && (
                  <label className="zivo-signin-slot">
                    {t("persona.affirmSecret")}
                    <input
                      name="confirm"
                      {...attributes("confirm")}
                      readOnly={busy || registered}
                      type={passwordType}
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                    />
                    {hint("confirm")}
                  </label>
                )}
                {hint()}
                {!registered && (
                  <button
                    className="zivo-signin-sendoff"
                    type="submit"
                    disabled={busy}
                  >
                    {mode === "forgot"
                      ? copy["SendRenewLink"]
                      : mode === "signUp"
                        ? copy["DispatchVerifyMail"]
                        : t("gate.enterInside")}
                  </button>
                )}
                {pending && (
                  <div
                    className={registered ? undefined : "zivo-signin-anchors"}
                  >
                    <VerificationResend
                      key={pending.email}
                      {...pending}
                      primary={registered}
                    />
                  </div>
                )}
                <div className="zivo-signin-anchors">
                  {mode === "signIn" && (
                    <button type="button" onClick={() => switchMode("forgot")}>
                      {copy["LostSecretAsk"]}
                    </button>
                  )}
                  {mode === "forgot" && (
                    <button type="button" onClick={() => switchMode("signIn")}>
                      {copy["ReturnToEnter"]}
                    </button>
                  )}
                </div>
              </form>
            </>
          )}
        </div>
      </div>
      <AuthNoticeDialog
        open={noticeOpen}
        title={notice?.title ?? ""}
        email={notice?.email}
        message={notice?.message ?? ""}
        confirmLabel={
          notice?.nextMode === "signIn"
            ? copy["ReturnToEnter"]
            : copy["Understood"]
        }
        onConfirm={dismissNotice}
      />
    </div>
  );
}
