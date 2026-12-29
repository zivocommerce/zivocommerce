"use client";

import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Box, Chip, Paper, Typography } from "@mui/material";
import {
  AccessTimeOutlined,
  CampaignOutlined,
  InsightsOutlined,
  PublicOutlined,
  TimelineOutlined,
} from "@mui/icons-material";
import {
  createAnalyticsDurationHelpers,
  formatAnalyticsDateTime,
  formatCountTimes,
  formatVisitorDisplay,
} from "@/lib/admin/analyticsLabels";
import { formatSessionDeviceLabel } from "@/lib/admin/parseDevice";
import type { VisitorSession } from "@/lib/admin/fetchAnalytics";
import {
  computeSessionOverviewStats,
  formatSessionIpSummary,
  formatSessionSourceSummary,
} from "@/lib/admin/sessionOverview";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import VisitorChipLabel from "./VisitorChipLabel";
import VisitorSessionNoteLabel from "../../sessions/components/VisitorSessionNoteLabel";

const GREEN_BG = "#e8f5e9";
const GREEN_TEXT = "#2e7d32";
const GREEN_BORDER = "#a5d6a7";

type OverviewEvent = {
  id: string;
  visitorId: string;
  eventType: string;
  occurredAt: string;
};

type VisitorSessionOverviewProps = {
  session: VisitorSession | null;
  visitorId: string;
  linkedOwner?: string;
  ownerEmailMap: Map<string, string>;
  events: OverviewEvent[];
};

function SectionPanel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 1.5,
        bgcolor: "grey.50",
        border: "1px solid",
        borderColor: "divider",
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.75,
          mb: 1.5,
        }}
      >
        <Box sx={{ color: "text.secondary", display: "flex" }}>{icon}</Box>
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
            fontWeight: 700,
            letterSpacing: 0.4,
          }}
        >
          {title}
        </Typography>
      </Box>
      {children}
    </Box>
  );
}

function PanelRow({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <Box sx={{ mb: 1.25, "&:last-of-type": { mb: 0 } }}>
      <Typography
        variant="caption"
        sx={{ color: "text.disabled", display: "block", mb: 0.5 }}
      >
        {label}
      </Typography>
      <Typography
        variant={emphasize ? "body1" : "body2"}
        sx={{
          color: emphasize ? "text.primary" : "text.secondary",
          fontWeight: emphasize ? 600 : 400,
          wordBreak: "break-all",
          lineHeight: 1.5,
        }}
      >
        {value || "-"}
      </Typography>
    </Box>
  );
}

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <Box
      sx={{
        px: 2,
        py: 1.25,
        borderRadius: 1.5,
        bgcolor: "background.paper",
        border: "1px solid",
        borderColor: "divider",
        minWidth: 0,
        flex: 1,
        boxSizing: "border-box",
      }}
    >
      <Typography
        variant="caption"
        sx={{ color: "text.disabled", display: "block", mb: 0.5 }}
      >
        {label}
      </Typography>
      <Typography
        variant="subtitle1"
        sx={{ fontWeight: 700, lineHeight: 1.35 }}
      >
        {value}
      </Typography>
    </Box>
  );
}

export default function VisitorSessionOverview({
  session,
  visitorId,
  linkedOwner,
  ownerEmailMap,
  events,
}: VisitorSessionOverviewProps) {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const durationHelpers = useMemo(() => createAnalyticsDurationHelpers(t), [t]);
  const stats = computeSessionOverviewStats(session, events, durationHelpers);
  const source = formatSessionSourceSummary(session, t);
  const visitorLabel = formatVisitorDisplay(
    {
      visitorId,
      linkedOwner: linkedOwner ?? session?.linkedOwner ?? null,
      linkedEmail: session?.linkedEmail ?? null,
    },
    ownerEmailMap,
    t,
  );

  return (
    <Paper
      variant="outlined"
      sx={{
        mb: 2,
        borderRadius: 2,
        bgcolor: "background.paper",
      }}
    >
      <Box
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 2,
          bgcolor: "grey.50",
          borderBottom: "1px solid",
          borderColor: "divider",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.25 }}>
            <InsightsOutlined sx={{ color: "primary.main" }} />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {t("analytics.sessionOverview")}
            </Typography>
          </Box>
          <VisitorChipLabel label={visitorLabel} />
        </Box>

        <Box
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 0.75,
            px: 1.75,
            py: 1,
            borderRadius: 2,
            bgcolor: GREEN_BG,
            border: `1px solid ${GREEN_BORDER}`,
            flexShrink: 0,
          }}
        >
          <AccessTimeOutlined sx={{ fontSize: 22, color: GREEN_TEXT }} />
          <Box>
            <Typography
              variant="caption"
              sx={{ color: GREEN_TEXT, display: "block" }}
            >
              {t("analytics.totalDuration")}
            </Typography>
            <Typography
              variant="h6"
              sx={{ color: GREEN_TEXT, fontWeight: 700, lineHeight: 1.2 }}
            >
              {stats.totalDurationLabel}
            </Typography>
          </Box>
        </Box>
      </Box>

      <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2 }}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr 1fr",
              md: "repeat(5, 1fr)",
            },
            gap: 1.5,
            mb: 2,
          }}
        >
          <StatPill
            label={t("analytics.visitCountFilter")}
            value={formatCountTimes(stats.visitSegmentCount, t)}
          />
          <StatPill
            label={t("analytics.pageVisits")}
            value={formatCountTimes(stats.pageViewCount, t)}
          />
          <StatPill
            label={t("analytics.actionCount")}
            value={formatCountTimes(stats.actionCount, t)}
          />
          <StatPill
            label={t("analytics.trafficSource")}
            value={source.traffic}
          />
          <StatPill
            label={t("analytics.locale")}
            value={session?.locale || "-"}
          />
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1.2fr 1fr 1fr" },
            gap: 1.5,
          }}
        >
          <SectionPanel
            title={t("analytics.visitTime")}
            icon={<TimelineOutlined fontSize="small" />}
          >
            <PanelRow
              label={t("analytics.firstVisit")}
              value={formatAnalyticsDateTime(stats.firstSeenAt, adminLang)}
              emphasize
            />
            <PanelRow
              label={t("analytics.lastActive")}
              value={formatAnalyticsDateTime(stats.lastSeenAt, adminLang)}
              emphasize
            />
          </SectionPanel>

          <SectionPanel
            title={t("analytics.sourceAndCampaign")}
            icon={<CampaignOutlined fontSize="small" />}
          >
            <PanelRow
              label={t("analytics.trafficSource")}
              value={source.traffic}
            />
            <PanelRow label="UTM" value={source.utm} />
            <PanelRow
              label={t("analytics.referralCode")}
              value={session?.referralCode || "-"}
            />
          </SectionPanel>

          <SectionPanel
            title={t("analytics.deviceAndEnv")}
            icon={<PublicOutlined fontSize="small" />}
          >
            <PanelRow
              label={t("analytics.ipRegion")}
              value={formatSessionIpSummary(session)}
            />
            <PanelRow
              label={t("analytics.device")}
              value={formatSessionDeviceLabel(session ?? {})}
            />
            <PanelRow
              label={t("analytics.localeRegion")}
              value={session?.locale || "-"}
            />
            {session?.locale && (
              <Chip
                size="small"
                label={`Locale: ${session.locale}`}
                sx={{ mt: 0.5, bgcolor: "background.paper" }}
              />
            )}
            <VisitorSessionNoteLabel note={session?.adminNote} />
          </SectionPanel>
        </Box>
      </Box>
    </Paper>
  );
}
