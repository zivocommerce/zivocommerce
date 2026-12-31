"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import {
  getGen3AdminConfig,
  saveGen3ConfigEntries,
} from "@/lib/admin/gen3AdminConfig";
import {
  loadReferralAdmin,
  updateReferralPayout,
  type ReferralAdmin,
} from "@/lib/referrals/gen3Referrals";

const CONFIG_KEYS = {
  enabled: "referral_commission_enabled",
  rate: "referral_commission_rate",
  payoutEnabled: "referral_payout_enabled",
  payoutMinAmount: "referral_payout_min_amount",
} as const;

export default function ReferralsPage() {
  const t = useTranslations("admin");
  const [data, setData] = useState<ReferralAdmin | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [ratePercent, setRatePercent] = useState("5");
  const [payoutEnabled, setPayoutEnabled] = useState(false);
  const [payoutMinAmount, setPayoutMinAmount] = useState("10");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [admin, config] = await Promise.all([
      loadReferralAdmin(),
      getGen3AdminConfig(Object.values(CONFIG_KEYS)),
    ]);
    setData(admin);
    setEnabled(config.values[CONFIG_KEYS.enabled] === "true");
    setPayoutEnabled(config.values[CONFIG_KEYS.payoutEnabled] === "true");
    const rate = Number(config.values[CONFIG_KEYS.rate] ?? "0.05");
    setRatePercent(String(Number.isFinite(rate) ? rate * 100 : 5));
    setPayoutMinAmount(config.values[CONFIG_KEYS.payoutMinAmount] ?? "10");
  }, []);

  useEffect(() => {
    void load().catch((cause) =>
      setError(cause instanceof Error ? cause.message : t("common.loadFailed")),
    );
  }, [load, t]);

  async function saveConfig() {
    const parsed = Number(ratePercent);
    const minimum = Number(payoutMinAmount);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      setError(t("referrals.rateRangeError"));
      return;
    }
    if (!Number.isFinite(minimum) || minimum <= 0) {
      setError(t("referrals.minAmountError"));
      return;
    }
    await saveGen3ConfigEntries([
      { key: CONFIG_KEYS.enabled, value: enabled ? "true" : "false" },
      { key: CONFIG_KEYS.rate, value: String(parsed / 100) },
      {
        key: CONFIG_KEYS.payoutEnabled,
        value: payoutEnabled ? "true" : "false",
      },
      { key: CONFIG_KEYS.payoutMinAmount, value: String(minimum) },
    ]);
    await load();
  }

  async function decide(id: string, status: "PAID" | "REJECTED") {
    const note =
      status === "REJECTED"
        ? (window.prompt(t("referrals.rejectReasonPrompt")) ?? "")
        : "";
    await updateReferralPayout(id, status, note);
    await load();
  }

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("referrals.title")}
        subtitle={t("referrals.subtitle")}
      />
      {error && (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      )}
      <Paper sx={{ p: 2, display: "grid", gap: 2 }}>
        <label>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />{" "}
          {t("referrals.enableCommission")}
        </label>
        <TextField
          label={t("referrals.commissionRate")}
          value={ratePercent}
          onChange={(event) => setRatePercent(event.target.value)}
        />
        <label>
          <input
            type="checkbox"
            checked={payoutEnabled}
            onChange={(event) => setPayoutEnabled(event.target.checked)}
          />{" "}
          {t("referrals.enablePayout")}
        </label>
        <TextField
          label={t("referrals.minPayoutAmount")}
          value={payoutMinAmount}
          onChange={(event) => setPayoutMinAmount(event.target.value)}
        />
        <Button variant="contained" onClick={() => void saveConfig()}>
          {t("referrals.saveConfig")}
        </Button>
      </Paper>
      <Paper sx={{ p: 2, mt: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t("referrals.referrer")}</TableCell>
              <TableCell>{t("referrals.availableBalance")}</TableCell>
              <TableCell>{t("referrals.pendingBalance")}</TableCell>
              <TableCell>{t("referrals.lifetimeEarned")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data && data.balances.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} align="center">
                  {t("referrals.emptyBalances")}
                </TableCell>
              </TableRow>
            )}
            {data?.balances.map((row) => (
              <TableRow key={row.userId}>
                <TableCell>{row.userId}</TableCell>
                <TableCell>{row.available}</TableCell>
                <TableCell>{row.pending}</TableCell>
                <TableCell>{row.lifetime}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
      <Paper sx={{ p: 2, mt: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t("referrals.payoutUser")}</TableCell>
              <TableCell>{t("referrals.payoutAmount")}</TableCell>
              <TableCell>{t("referrals.payoutMethod")}</TableCell>
              <TableCell>{t("referrals.payoutStatus")}</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {data && data.payouts.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  {t("referrals.emptyPayouts")}
                </TableCell>
              </TableRow>
            )}
            {data?.payouts.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.ownerId}</TableCell>
                <TableCell>
                  {row.amount} {row.currency}
                </TableCell>
                <TableCell>{row.method}</TableCell>
                <TableCell>{row.status}</TableCell>
                <TableCell>
                  {row.status === "PENDING" && (
                    <>
                      <Button onClick={() => void decide(row.id, "PAID")}>
                        {t("referrals.markPaid")}
                      </Button>
                      <Button onClick={() => void decide(row.id, "REJECTED")}>
                        {t("referrals.rejectPayout")}
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </AdminPage>
  );
}
