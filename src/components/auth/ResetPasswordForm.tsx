"use client";
import { isValidNewPassword } from "@/config/passwordPolicy";
import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { loginCopy, authErrorText } from "@/i18n/login/authError";
import { localizedPath } from "@/i18n/localizedPath";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { useAuthFeedback, authField } from "./useAuthFeedback";
import PageHero from "@/components/common/PageHero";

export default function ResetPasswordForm() {
  const locale = useLocale();
  const t = useTranslations("frontend");
  const copy = loginCopy(locale);
  const token = useSearchParams().get("token");
  const [invalid, setInvalid] = useState(!token);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const { note, clear, attributes, hint } = useAuthFeedback();
  const login = localizedPath(locale, "/login");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || busy || done || invalid) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const newPassword = String(data.get("password"));
    if (newPassword !== data.get("confirm"))
      return note(t("persona.secretDiffer"), form, "confirm");
    if (!isValidNewPassword(newPassword))
      return note(copy["SecretRules"], form, "password");
    setBusy(true);
    clear();
    try {
      const { error } = await getGen3BrowserClient().auth.resetPassword({
        token,
        newPassword,
      });
      if (error) {
        if (/TOKEN|EXPIRED/.test(error.code?.toUpperCase() ?? ""))
          setInvalid(true);
        else
          note(
            error.status === 429
              ? copy["TooManyTriesPause"]
              : authErrorText(locale, error),
            form,
            authField(error),
          );
        return;
      }
      form.reset();
      setDone(true);
      window.history.replaceState(
        null,
        "",
        localizedPath(locale, "/reset-password"),
      );
    } catch {
      note(copy["ActionFailed"]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="zivo-signin-screen">
      <PageHero title={copy["RenewSecret"]} />
      <div className="zivo-signin-holder">
        <div className="zivo-signin-sheetform">
          <form
            className="zivo-signin-pane"
            method="post"
            onSubmit={submit}
            onInput={clear}
          >
            {done ? (
              <p role="status" className="zivo-signin-phase">
                {copy["SecretRenewed"]}
              </p>
            ) : invalid ? (
              <>
                <p role="alert" className="zivo-signin-notice">
                  {copy["RenewLinkExpired"]}
                </p>
                <a
                  className="zivo-signin-sendoff"
                  href={login + "?mode=forgot"}
                >
                  {copy["SendRenewLink"]}
                </a>
              </>
            ) : (
              <>
                {(["password", "confirm"] as const).map((name) => (
                  <label className="zivo-signin-slot" key={name}>
                    {copy[name === "password" ? "FreshSecret" : "RepeatSecret"]}
                    <input
                      type="password"
                      name={name}
                      {...attributes(name)}
                      required
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                    />
                    {hint(name)}
                  </label>
                ))}
                {hint()}
                <button
                  className="zivo-signin-sendoff"
                  type="submit"
                  disabled={busy}
                >
                  {copy["RenewSecret"]}
                </button>
              </>
            )}
            {done ? (
              <a className="zivo-signin-sendoff" href={login}>
                {copy["ReturnToEnter"]}
              </a>
            ) : (
              <div className="zivo-signin-anchors">
                <a href={login}>{copy["ReturnToEnter"]}</a>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
