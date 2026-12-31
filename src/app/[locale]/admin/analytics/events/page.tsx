"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLink from "@/components/admin/AdminLink";
import { useAdminNavigation } from "@/lib/admin/useAdminNavigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import {
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
} from "@mui/material";
import {
  formatVisitorDisplay,
  getVisitorEventLabel,
} from "@/lib/admin/analyticsLabels";
import { buildVisitorEventTreeSections } from "@/lib/admin/analyticsEventTree";
import {
  buildOwnerEmailMap,
  fetchVisitorEvents,
  fetchVisitorSessions,
  type VisitorEvent,
  type VisitorSession,
} from "@/lib/admin/fetchAnalytics";
import VisitorEventTimeline from "./components/VisitorEventTimeline";
import VisitorChipLabel from "./components/VisitorChipLabel";

export default function AnalyticsEventsPage() {
  const t = useTranslations("admin");
  const { replace } = useAdminNavigation();
  const searchParams = useSearchParams();
  const visitorIdFilter = searchParams.get("visitorId")?.trim() || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [events, setEvents] = useState<VisitorEvent[]>([]);
  const [ownerEmailMap, setOwnerEmailMap] = useState<Map<string, string>>(
    new Map(),
  );
  const [linkedOwnerByVisitorId, setLinkedOwnerByVisitorId] = useState<
    Map<string, string>
  >(new Map());
  const [sessionByVisitorId, setSessionByVisitorId] = useState<
    Map<string, VisitorSession>
  >(new Map());
  const [eventTypeFilter, setEventTypeFilter] = useState("ALL");

  useEffect(() => {
    if (!visitorIdFilter) {
      replace(`/admin/analytics/sessions`);
    }
  }, [visitorIdFilter, replace]);

  const loadData = useCallback(async () => {
    if (!visitorIdFilter) return;

    setLoading(true);
    setError("");
    try {
      const [eventRows, sessions] = await Promise.all([
        fetchVisitorEvents(visitorIdFilter),
        fetchVisitorSessions(),
      ]);
      setEvents(eventRows);
      setOwnerEmailMap(buildOwnerEmailMap(sessions));
      setSessionByVisitorId(
        new Map(sessions.map((session) => [session.visitorId, session])),
      );
      setLinkedOwnerByVisitorId(
        new Map(
          sessions
            .filter((session) => session.linkedOwner)
            .map((session) => [session.visitorId, session.linkedOwner!]),
        ),
      );
    } catch (err) {
      console.error("Failed to load visitor events:", err);
      setError(
        err instanceof Error ? err.message : t("analytics.loadEventsFailed"),
      );
    } finally {
      setLoading(false);
    }
  }, [visitorIdFilter, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setEventTypeFilter("ALL");
  }, [visitorIdFilter]);

  const eventTypeOptions = useMemo(() => {
    return [...new Set(events.map((item) => item.eventType))].sort();
  }, [events]);

  const treeSections = useMemo(
    () => buildVisitorEventTreeSections(events, { eventTypeFilter }),
    [events, eventTypeFilter],
  );

  const filteredVisitorLabel = formatVisitorDisplay(
    {
      visitorId: visitorIdFilter,
      linkedOwner: linkedOwnerByVisitorId.get(visitorIdFilter) ?? null,
      linkedEmail: sessionByVisitorId.get(visitorIdFilter)?.linkedEmail ?? null,
    },
    ownerEmailMap,
    t,
  );

  if (!visitorIdFilter) {
    return <AdminLoading />;
  }

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("analytics.events")}
        subtitle={t("analytics.eventsSubtitle")}
      />
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 2,
          mb: 3,
          flexWrap: "wrap",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexWrap: "wrap",
          }}
        >
          <VisitorChipLabel label={filteredVisitorLabel} />
          <Button
            component={AdminLink}
            href={`/admin/analytics/sessions`}
            size="small"
          >
            {t("analytics.backToSessions")}
          </Button>
        </Box>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel id="analytics-event-filter">
            {t("analytics.eventType")}
          </InputLabel>
          <Select
            labelId="analytics-event-filter"
            label={t("analytics.eventType")}
            value={eventTypeFilter}
            onChange={(event) => setEventTypeFilter(event.target.value)}
          >
            <MenuItem value="ALL">{t("analytics.allEventTypes")}</MenuItem>
            {eventTypeOptions.map((eventType) => (
              <MenuItem key={eventType} value={eventType}>
                {getVisitorEventLabel(eventType, t)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {loading ? (
        <AdminLoading variant="section" />
      ) : error ? (
        <Paper sx={{ p: 2, borderRadius: 2 }}>
          <AdminErrorDialog message={error} />
        </Paper>
      ) : (
        <VisitorEventTimeline
          sections={treeSections}
          linkedOwnerByVisitorId={linkedOwnerByVisitorId}
          ownerEmailMap={ownerEmailMap}
          sessionByVisitorId={sessionByVisitorId}
          allEvents={events}
        />
      )}
    </AdminPage>
  );
}
