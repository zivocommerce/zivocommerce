"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Box, Chip, Paper, Typography } from "@mui/material";
import {
  AccountTreeOutlined,
  ScheduleOutlined,
  TimerOutlined,
} from "@mui/icons-material";
import {
  type AnalyticsDurationHelpers,
  type VisitorEventDuration,
  createAnalyticsDurationHelpers,
  formatAnalyticsDateTime,
  formatAnalyticsTimeShort,
} from "@/lib/admin/analyticsLabels";
import {
  buildPageBlockDurationMap,
  EVENT_TYPE_CHIP_COLOR,
  type VisitorEventTreeEvent,
  type VisitorEventTreeSection,
  getEventDetail,
  getEventDurationLabel,
  getEventTypeLabel,
} from "@/lib/admin/analyticsEventTree";
import {
  classifyVisitorPath,
  getPathCategoryStyle,
} from "@/lib/admin/analyticsPathLabels";
import type { VisitorSession } from "@/lib/admin/fetchAnalytics";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import VisitorSessionOverview from "./VisitorSessionOverview";

const MONO = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
const TIME_COL_WIDTH = 132;
const GREEN_BG = "#e8f5e9";
const GREEN_TEXT = "#2e7d32";
const GREEN_BORDER = "#a5d6a7";
const GAP_BG = "#fff3e0";
const GAP_TEXT = "#e65100";
const GAP_BORDER = "#ffcc80";
const CURRENT_BG = "#e3f2fd";
const CURRENT_TEXT = "#1565c0";
const CURRENT_BORDER = "#90caf9";

type VisitorEventTimelineProps = {
  sections: VisitorEventTreeSection[];
  linkedOwnerByVisitorId: Map<string, string>;
  ownerEmailMap: Map<string, string>;
  sessionByVisitorId: Map<string, VisitorSession>;
  allEvents: VisitorEventTreeEvent[];
};

function DurationBadge({
  eventId,
  durationByEventId,
  durationHelpers,
}: {
  eventId: string;
  durationByEventId: Map<string, VisitorEventDuration>;
  durationHelpers: AnalyticsDurationHelpers;
}) {
  const label = getEventDurationLabel(eventId, durationByEventId);
  const isCurrent = label === durationHelpers.currentPage;
  const isStay = label.startsWith(durationHelpers.stayPrefix);
  const isGap =
    label.endsWith(durationHelpers.gapActionSuffix) ||
    (label.endsWith(durationHelpers.gapSuffix) && !isStay && !isCurrent);

  let bgcolor = "transparent";
  let color = "text.secondary";
  let borderColor = "divider";

  if (isStay) {
    bgcolor = GREEN_BG;
    color = GREEN_TEXT;
    borderColor = GREEN_BORDER;
  } else if (isCurrent) {
    bgcolor = CURRENT_BG;
    color = CURRENT_TEXT;
    borderColor = CURRENT_BORDER;
  } else if (isGap) {
    bgcolor = GAP_BG;
    color = GAP_TEXT;
    borderColor = GAP_BORDER;
  }

  return (
    <Box
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.5,
        px: 1.25,
        py: 0.625,
        borderRadius: 999,
        border: "1px solid",
        borderColor,
        bgcolor,
        color,
        fontSize: "0.75rem",
        fontWeight: 500,
        lineHeight: 1.45,
        maxWidth: "100%",
        boxSizing: "border-box",
        whiteSpace: "nowrap",
      }}
    >
      <TimerOutlined sx={{ fontSize: 14, flexShrink: 0, color: "inherit" }} />
      <Box component="span">{label}</Box>
    </Box>
  );
}

function TimeBadge({
  occurredAt,
  adminLang,
}: {
  occurredAt: string;
  adminLang: AdminUiLang;
}) {
  return (
    <Box
      title={formatAnalyticsDateTime(occurredAt, adminLang)}
      sx={{
        width: TIME_COL_WIDTH,
        maxWidth: "100%",
        boxSizing: "border-box",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: 0.5,
        px: 1,
        py: 0.625,
        borderRadius: 1,
        bgcolor: "grey.100",
        color: "text.secondary",
        fontFamily: MONO,
        fontSize: "0.72rem",
        lineHeight: 1.4,
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }}
    >
      <ScheduleOutlined sx={{ fontSize: 14, opacity: 0.7, flexShrink: 0 }} />
      <Box
        component="span"
        sx={{ overflow: "hidden", textOverflow: "ellipsis" }}
      >
        {formatAnalyticsTimeShort(occurredAt, adminLang)}
      </Box>
    </Box>
  );
}

function ActionTreeRow({
  action,
  isLast,
  durationByEventId,
  durationHelpers,
  adminLang,
  t,
}: {
  action: VisitorEventTreeEvent;
  isLast: boolean;
  durationByEventId: Map<string, VisitorEventDuration>;
  durationHelpers: AnalyticsDurationHelpers;
  adminLang: AdminUiLang;
  t: ReturnType<typeof useTranslations<"admin">>;
}) {
  const detail = getEventDetail(action);

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: 1.5,
        py: 1.25,
        position: "relative",
        pl: { xs: 0, sm: 5 },
      }}
    >
      <Box
        sx={{
          position: "absolute",
          left: 15,
          top: 0,
          bottom: isLast ? "calc(50% + 4px)" : 0,
          width: 2,
          bgcolor: "grey.300",
          display: { xs: "none", sm: "block" },
        }}
      />
      <Box
        sx={{
          position: "absolute",
          left: 15,
          top: "50%",
          width: 16,
          height: 2,
          bgcolor: "grey.300",
          display: { xs: "none", sm: "block" },
        }}
      />
      <Box
        sx={{
          position: "absolute",
          left: 11,
          top: "50%",
          transform: "translateY(-50%)",
          width: 10,
          height: 10,
          borderRadius: "50%",
          bgcolor: "background.paper",
          border: "2px solid",
          borderColor: "grey.400",
          display: { xs: "none", sm: "block" },
        }}
      />

      <Box sx={{ width: TIME_COL_WIDTH, flexShrink: 0 }}>
        <TimeBadge occurredAt={action.occurredAt} adminLang={adminLang} />
      </Box>

      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "center" },
          gap: 1,
        }}
      >
        <Chip
          size="small"
          label={getEventTypeLabel(action, t)}
          color={EVENT_TYPE_CHIP_COLOR[action.eventType] ?? "default"}
          sx={{ height: 24, fontWeight: 500, flexShrink: 0 }}
        />
        {detail && action.eventType !== "PAGE_VIEW" && (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ wordBreak: "break-all", minWidth: 0 }}
          >
            {detail}
          </Typography>
        )}
      </Box>

      <Box
        sx={{ flexShrink: 0, alignSelf: { xs: "stretch", sm: "flex-start" } }}
      >
        <DurationBadge
          eventId={action.id}
          durationByEventId={durationByEventId}
          durationHelpers={durationHelpers}
        />
      </Box>
    </Box>
  );
}

function PageBlock({
  pageEvent,
  actions,
  durationByEventId,
  stepIndex,
  durationHelpers,
  adminLang,
  t,
}: {
  pageEvent: VisitorEventTreeEvent;
  actions: VisitorEventTreeEvent[];
  durationByEventId: Map<string, VisitorEventDuration>;
  stepIndex: number;
  durationHelpers: AnalyticsDurationHelpers;
  adminLang: AdminUiLang;
  t: ReturnType<typeof useTranslations<"admin">>;
}) {
  const rawPath =
    pageEvent.path ||
    getEventDetail(pageEvent) ||
    getEventTypeLabel(pageEvent, t);
  const pathCategory = classifyVisitorPath(pageEvent.path || rawPath);
  const pathStyle = getPathCategoryStyle(pathCategory);

  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2,
        overflow: "hidden",
        borderColor: "divider",
        transition: "box-shadow 0.2s",
        "&:hover": { boxShadow: 1 },
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: 1.5,
          px: { xs: 2, sm: 2.5 },
          py: 1.5,
          bgcolor: "primary.50",
          borderLeft: "4px solid",
          borderColor: "primary.main",
          flexWrap: { xs: "wrap", sm: "nowrap" },
        }}
      >
        <Typography
          variant="caption"
          color="primary.main"
          sx={{
            fontWeight: 700,
            letterSpacing: 0.5,
            flexShrink: 0,
            whiteSpace: "nowrap",
          }}
        >
          {t("analytics.step", { index: stepIndex })}
        </Typography>

        <TimeBadge occurredAt={pageEvent.occurredAt} adminLang={adminLang} />

        <Chip
          size="small"
          label={t(`analytics.pathCategories.${pathCategory.labelKey}`)}
          sx={{
            height: 24,
            fontSize: "0.72rem",
            fontWeight: 600,
            flexShrink: 0,
            bgcolor: pathStyle.bgcolor,
            color: pathStyle.color,
            border: `1px solid ${pathStyle.border}`,
          }}
        />

        <Typography
          variant="body2"
          title={rawPath}
          sx={{
            flex: 1,
            minWidth: 0,
            fontWeight: 600,
            fontFamily: MONO,
            fontSize: "0.82rem",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {rawPath}
        </Typography>

        <Box sx={{ flexShrink: 0, ml: { xs: 0, sm: "auto" } }}>
          <DurationBadge
            eventId={pageEvent.id}
            durationByEventId={durationByEventId}
            durationHelpers={durationHelpers}
          />
        </Box>
      </Box>

      {actions.length > 0 && (
        <Box
          sx={{
            px: { xs: 2, sm: 2.5 },
            py: 1,
            bgcolor: "grey.50",
            borderTop: "1px solid",
            borderColor: "divider",
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: "row",
              gap: 0.75,
              alignItems: "center",
              mb: 1,
              pl: { sm: 5 },
            }}
          >
            <AccountTreeOutlined
              sx={{ fontSize: 16, color: "text.disabled" }}
            />
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontWeight: 600 }}
            >
              {t("analytics.inPageActions")}
            </Typography>
          </Box>
          <Box>
            {actions.map((action, index) => (
              <Box key={action.id}>
                <ActionTreeRow
                  action={action}
                  isLast={index === actions.length - 1}
                  durationByEventId={durationByEventId}
                  durationHelpers={durationHelpers}
                  adminLang={adminLang}
                  t={t}
                />
                {index < actions.length - 1 && (
                  <Box
                    sx={{
                      borderBottom: "1px dashed",
                      borderColor: "divider",
                      ml: { sm: 5 },
                    }}
                  />
                )}
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Paper>
  );
}

export default function VisitorEventTimeline({
  sections,
  linkedOwnerByVisitorId,
  ownerEmailMap,
  sessionByVisitorId,
  allEvents,
}: VisitorEventTimelineProps) {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const durationHelpers = useMemo(() => createAnalyticsDurationHelpers(t), [t]);
  const blockDurationByEventId = useMemo(
    () => buildPageBlockDurationMap(sections, durationHelpers),
    [sections, durationHelpers],
  );

  if (sections.length === 0) {
    return (
      <Paper
        variant="outlined"
        sx={{ p: 6, textAlign: "center", borderRadius: 2 }}
      >
        <Typography color="text.secondary">
          {t("analytics.noEvents")}
        </Typography>
      </Paper>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {sections.map((section) => {
        const linkedOwner = linkedOwnerByVisitorId.get(section.visitorId);

        return (
          <Box key={section.visitorId}>
            <VisitorSessionOverview
              session={sessionByVisitorId.get(section.visitorId) ?? null}
              visitorId={section.visitorId}
              linkedOwner={linkedOwner}
              ownerEmailMap={ownerEmailMap}
              events={allEvents}
            />

            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {section.pages.map((page, pageIndex) => (
                <PageBlock
                  key={page.pageEvent.id}
                  pageEvent={page.pageEvent}
                  actions={page.actions}
                  durationByEventId={blockDurationByEventId}
                  stepIndex={pageIndex + 1}
                  durationHelpers={durationHelpers}
                  adminLang={adminLang}
                  t={t}
                />
              ))}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
