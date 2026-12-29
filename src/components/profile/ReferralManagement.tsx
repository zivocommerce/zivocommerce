"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Typography, IconButton, Tooltip, Button } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import { buildReferralLink } from "@/utils/referral";
import { formatMoney } from "@/utils/money";
import { localeToLang } from "@/i18n/localeRegistry";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import { REFERRAL_PAYOUT_CONFIG_KEYS as keys } from "@/config/publicSystemConfigKeys";
import ReferralShare from "./ReferralShare";
import {
  loadMyReferralAccount,
  requestReferralPayout,
  type ReferralAccount,
} from "@/lib/referrals/gen3Referrals";

export default function ReferralManagement() {
  const t = useTranslations("frontend");
  const lang = localeToLang(useLocale());
  const [account, setAccount] = useState<ReferralAccount | null>(null);
  const [policy, setPolicy] = useState<{
    enabled: boolean;
    minimum: number;
  } | null>(null);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [amount, setAmount] = useState("");
  const [email, setEmail] = useState("");
  const [failed, setFailed] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [submission, setSubmission] = useState<
    "idle" | "busy" | "success" | "error"
  >("idle");

  useEffect(() => {
    let active = true;
    void loadMyReferralAccount()
      .then((data) => {
        if (active) setAccount(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    void fetchPublicConfig(Object.values(keys))
      .then((config) => {
        if (active)
          setPolicy({
            enabled: config[keys.enabled] === "true",
            minimum: Number(config[keys.minAmount]) || 10,
          });
      })
      .catch(() => {
        if (active) setPolicy({ enabled: false, minimum: 10 });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(text: string, field: "code" | "link") {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(field);
    } catch {
      setCopyFailed(true);
    }
  }

  async function submit() {
    if (!account || !policy?.enabled || submission === "busy") return;
    setSubmission("busy");
    try {
      await requestReferralPayout(Number(amount), "TRANSFER", {
        contactEmail: email.trim(),
      });
    } catch {
      setSubmission("error");
      return;
    }
    setAmount("");
    setSubmission("success");
    try {
      setAccount(await loadMyReferralAccount());
    } catch {
      setFailed(true);
    }
  }

  const code = account?.code;
  const link = code ? buildReferralLink(window.location.origin, code) : "";
  const statusLabels: Record<string, string> = {
    PAID: t("persona.cashoutPhaseSettled"),
    PENDING: t("persona.cashoutPhaseWaiting"),
    REJECTED: t("persona.cashoutPhaseDeclined"),
    CANCELLED: t("persona.cashoutPhaseDropped"),
  };
  const canWithdraw =
    !!account &&
    !!policy?.enabled &&
    account.available >= policy.minimum &&
    !failed &&
    submission !== "busy";

  function copyButton(field: "code" | "link", text: string) {
    const label =
      copied === field
        ? t("persona.inviteDuplicated")
        : t(
            field === "code"
              ? "persona.duplicateInviteToken"
              : "persona.duplicateInviteAnchor",
          );
    return (
      <Tooltip title={label}>
        <IconButton
          className="zivo-inviteflow-text-ctl"
          aria-label={label}
          onClick={() => void copy(text, field)}
        >
          {copied === field ? (
            <CheckIcon fontSize="small" />
          ) : (
            <ContentCopyIcon fontSize="small" />
          )}
        </IconButton>
      </Tooltip>
    );
  }

  return (
    <div className="zivo-persona-matter zivo-inviteflow-screen">
      <Typography variant="h5" className="zivo-persona-bandsec-headingtext">
        {t("persona.inviteAdminpanel")}
      </Typography>
      <Typography variant="body2" className="zivo-inviteflow-screen-cue">
        {t("persona.inviteAdminpanelCue")}
      </Typography>
      {failed && <p role="alert">{t("shared.fault")}</p>}
      {!account && !failed && <p role="status">{t("shared.waiting")}</p>}
      {account && (
        <>
          <section className="zivo-inviteflow-bandsec">
            {code ? (
              <>
                <div className="zivo-inviteflow-askin">
                  <div>
                    <h3 className="zivo-inviteflow-anchor-caption">
                      {t("persona.inviteToken")}
                    </h3>
                    <div className="zivo-inviteflow-token-rank">
                      <span className="zivo-inviteflow-token-capsule">
                        {code}
                      </span>
                      {copyButton("code", code)}
                    </div>
                  </div>
                  <div>
                    <h3 className="zivo-inviteflow-anchor-caption">
                      {t("persona.inviteAnchor")}
                    </h3>
                    <div className="zivo-inviteflow-anchor-crate">
                      <span className="zivo-inviteflow-anchor-wording">
                        {link}
                      </span>
                      {copyButton("link", link)}
                    </div>
                  </div>
                </div>
                {copyFailed && <p role="alert">{t("shared.fault")}</p>}
                <ReferralShare link={link} />
              </>
            ) : (
              <p className="zivo-inviteflow-vacant">
                {t("persona.inviteTokenWaiting")}
              </p>
            )}
          </section>
          <section>
            <h3 className="zivo-inviteflow-bandsec-headingtext">
              {t("persona.cutHeading")}
            </h3>
            <dl className="zivo-inviteflow-metric-mesh">
              {(
                [
                  ["cutReady", account.available],
                  ["cashoutWaitingFunds", account.pending],
                  ["cutEver", account.lifetime],
                ] as const
              ).map(([key, value]) => (
                <div
                  key={key}
                  className={
                    key === "cutReady"
                      ? "zivo-inviteflow-metric-tile zivo-inviteflow-metric-tile--highlight"
                      : "zivo-inviteflow-metric-tile"
                  }
                >
                  <dt className="zivo-inviteflow-metric-caption">
                    {t(`persona.${key}`)}
                  </dt>
                  <dd className="zivo-inviteflow-metric-datum">
                    {formatMoney(value, account.currency)}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="zivo-inviteflow-bandsec">
              <h3 className="zivo-inviteflow-bandsec-headingtext">
                {t("persona.cashoutHeading")}
              </h3>
              <p className="zivo-inviteflow-bandsec-cue">
                {!policy
                  ? t("shared.waiting")
                  : policy.enabled
                    ? t("persona.cashoutFloorCue", {
                        min: formatMoney(policy.minimum, account.currency),
                      })
                    : t("persona.cashoutClosedoff")}
              </p>
              {policy?.enabled && (
                <form
                  className="zivo-inviteflow-disburse-sheetform"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submit();
                  }}
                >
                  <label>
                    {t("persona.cashoutSum")} ({account.currency})
                    <input
                      type="number"
                      inputMode="decimal"
                      min={policy.minimum}
                      max={account.available}
                      step="0.01"
                      required
                      disabled={!canWithdraw}
                      placeholder="0.00"
                      value={amount}
                      onChange={(event) => {
                        setAmount(event.target.value);
                        setSubmission("idle");
                      }}
                    />
                  </label>
                  <label>
                    {t("persona.cashoutReachMail")}
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      disabled={!canWithdraw}
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </label>
                  <Button
                    variant="contained"
                    className="zivo-locus-insert-ctl"
                    type="submit"
                    disabled={!canWithdraw}
                  >
                    {t(
                      submission === "busy"
                        ? "persona.cashoutSendingoff"
                        : "persona.cashoutSendoff",
                    )}
                  </Button>
                </form>
              )}
              {submission === "success" && (
                <p role="status">{t("persona.cashoutSendoffOk")}</p>
              )}
              {submission === "error" && (
                <p role="alert">{t("shared.fault")}</p>
              )}
            </div>
          </section>
          {(["transactions", "payouts"] as const).map((kind) => {
            const payouts = kind === "payouts";
            const title = t(
              payouts ? "persona.cashoutLog" : "persona.cutLatestfew",
            );
            return (
              <section key={kind}>
                <h3 className="zivo-inviteflow-subband-headingtext">{title}</h3>
                {account[kind].length === 0 ? (
                  <p className="zivo-inviteflow-vacant">
                    {t(
                      payouts
                        ? "persona.cashoutLogVacant"
                        : "persona.cutVacant",
                    )}
                  </p>
                ) : (
                  <div className="zivo-inviteflow-gridtable-enclose">
                    <table
                      className="zivo-inviteflow-gridtable"
                      aria-label={title}
                    >
                      <thead>
                        <tr>
                          <th>{t("persona.cutDaystamp")}</th>
                          <th>{t("persona.cutSum")}</th>
                          {payouts && <th>{t("persona.cutPhase")}</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {account[kind].map((row) => (
                          <tr key={row.id}>
                            <td>
                              {new Date(row.createdAt).toLocaleDateString(lang)}
                            </td>
                            <td>{formatMoney(row.amount, row.currency)}</td>
                            {"status" in row && (
                              <td>
                                <span
                                  className={`zivo-inviteflow-phase-v2 zivo-inviteflow-phase${row.status.toLowerCase()}`}
                                >
                                  {statusLabels[row.status] ?? row.status}
                                </span>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
