"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLink from "@/components/admin/AdminLink";
import { useLocale, useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import {
  Box,
  Button,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  Link as MuiLink,
} from "@mui/material";
import { Timeline } from "@mui/icons-material";
import {
  createAnalyticsDurationHelpers,
  formatAnalyticsDateTime,
  formatSessionLocationOnly,
  formatTrafficSourceLabel,
  formatUtmSummary,
  formatVisitCountLabel,
  formatVisitorDisplay,
  getTrafficSourceLabel,
  getVisitorSessionMinDurationOptions,
  getVisitorSessionMinVisitOptions,
} from "@/lib/admin/analyticsLabels";
import { VISITOR_EVENT_TTL_DAYS } from "@/lib/admin/analyticsRetention";
import { formatSessionDeviceLabel } from "@/lib/admin/parseDevice";
import {
  buildOwnerEmailMap,
  fetchVisitorEvents,
  fetchVisitorSessions,
  type VisitorSession,
} from "@/lib/admin/fetchAnalytics";
import {
  buildActiveDurationSecondsByVisitor,
  buildVisitSegmentCountByVisitor,
  collectVisitorSessionFilterOptions,
  DEFAULT_VISITOR_SESSION_FILTERS,
  filterVisitorSessions,
  hasActiveVisitorSessionFilters,
  type VisitorSessionFilterState,
} from "@/lib/admin/sessionOverview";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import VisitorSessionMemoButton from "./components/VisitorSessionMemoButton";

export default function AnalyticsSessionsPage() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const durationHelpers = useMemo(() => createAnalyticsDurationHelpers(t), [t]);
  const minVisitOptions = useMemo(
    () => getVisitorSessionMinVisitOptions(t),
    [t],
  );
  const minDurationOptions = useMemo(
    () => getVisitorSessionMinDurationOptions(t),
    [t],
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sessions, setSessions] = useState<VisitorSession[]>([]);
  const [visitCountByVisitor, setVisitCountByVisitor] = useState<
    Map<string, number>
  >(new Map());
  const [activeDurationByVisitor, setActiveDurationByVisitor] = useState<
    Map<string, number>
  >(new Map());
  const [ownerEmailMap, setOwnerEmailMap] = useState<Map<string, string>>(
    new Map(),
  );
  const [filters, setFilters] = useState<VisitorSessionFilterState>(
    DEFAULT_VISITOR_SESSION_FILTERS,
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [sessionRows, eventRows] = await Promise.all([
        fetchVisitorSessions(),
        fetchVisitorEvents(),
      ]);
      setSessions(sessionRows);
      setOwnerEmailMap(buildOwnerEmailMap(sessionRows));
      setVisitCountByVisitor(buildVisitSegmentCountByVisitor(eventRows));
      setActiveDurationByVisitor(
        buildActiveDurationSecondsByVisitor(sessionRows, eventRows),
      );
    } catch (err) {
      console.error("Failed to load visitor sessions:", err);
      setError(
        err instanceof Error ? err.message : t("analytics.loadSessionsFailed"),
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleNoteSaved = useCallback(
    (visitorId: string, note: string | null) => {
      setSessions((prev) =>
        prev.map((session) =>
          session.visitorId === visitorId
            ? { ...session, adminNote: note }
            : session,
        ),
      );
    },
    [],
  );

  const eventsHref = (visitorId: string) =>
    `/admin/analytics/events?visitorId=${encodeURIComponent(visitorId)}`;

  const filterOptions = useMemo(
    () => collectVisitorSessionFilterOptions(sessions),
    [sessions],
  );

  const filteredSessions = useMemo(
    () =>
      filterVisitorSessions(
        sessions,
        filters,
        ownerEmailMap,
        t,
        activeDurationByVisitor,
        visitCountByVisitor,
      ),
    [
      sessions,
      filters,
      ownerEmailMap,
      t,
      activeDurationByVisitor,
      visitCountByVisitor,
    ],
  );

  const filtersActive = hasActiveVisitorSessionFilters(filters);

  const updateFilter = <K extends keyof VisitorSessionFilterState>(
    key: K,
    value: VisitorSessionFilterState[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("analytics.sessions")}
        subtitle={t("analytics.sessionsSubtitle", {
          eventDays: VISITOR_EVENT_TTL_DAYS,
        })}
      />

      {!loading && !error ? (
        <Paper sx={{ p: 2, mb: 2 }}>
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: 1.5,
              alignItems: "center",
              mb: 1.5,
            }}
          >
            <TextField
              size="small"
              label={t("common.search")}
              placeholder={t("analytics.searchPlaceholder")}
              value={filters.query}
              onChange={(event) => updateFilter("query", event.target.value)}
              sx={{
                flex: "1 1 260px",
                minWidth: { xs: "100%", sm: 240 },
              }}
            />
            {filtersActive ? (
              <Button
                size="small"
                onClick={() => setFilters(DEFAULT_VISITOR_SESSION_FILTERS)}
                sx={{ flexShrink: 0 }}
              >
                {t("analytics.clearFilters")}
              </Button>
            ) : null}
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                md: "repeat(3, minmax(0, 1fr))",
                lg: "repeat(4, minmax(0, 1fr))",
              },
              gap: 1.5,
            }}
          >
            <FormControl size="small" fullWidth>
              <InputLabel id="session-visitor-type-filter">
                {t("analytics.visitorType")}
              </InputLabel>
              <Select
                labelId="session-visitor-type-filter"
                label={t("analytics.visitorType")}
                value={filters.visitorType}
                onChange={(event) =>
                  updateFilter(
                    "visitorType",
                    event.target
                      .value as VisitorSessionFilterState["visitorType"],
                  )
                }
              >
                <MenuItem value="ALL">{t("common.all")}</MenuItem>
                <MenuItem value="LOGGED_IN">{t("analytics.loggedIn")}</MenuItem>
                <MenuItem value="GUEST">{t("analytics.guest")}</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel id="session-country-filter">
                {t("analytics.region")}
              </InputLabel>
              <Select
                labelId="session-country-filter"
                label={t("analytics.region")}
                value={filters.country}
                onChange={(event) =>
                  updateFilter("country", event.target.value)
                }
              >
                <MenuItem value="ALL">{t("common.all")}</MenuItem>
                {filterOptions.countries.map((country) => (
                  <MenuItem key={country} value={country}>
                    {country}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel id="session-locale-filter">
                {t("analytics.locale")}
              </InputLabel>
              <Select
                labelId="session-locale-filter"
                label={t("analytics.locale")}
                value={filters.locale}
                onChange={(event) => updateFilter("locale", event.target.value)}
              >
                <MenuItem value="ALL">{t("common.all")}</MenuItem>
                {filterOptions.locales.map((localeCode) => (
                  <MenuItem key={localeCode} value={localeCode}>
                    {localeCode}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel id="session-traffic-filter">
                {t("analytics.trafficSource")}
              </InputLabel>
              <Select
                labelId="session-traffic-filter"
                label={t("analytics.trafficSource")}
                value={filters.trafficSource}
                onChange={(event) =>
                  updateFilter("trafficSource", event.target.value)
                }
              >
                <MenuItem value="ALL">{t("common.all")}</MenuItem>
                {filterOptions.trafficSources.map((source) => (
                  <MenuItem key={source} value={source}>
                    {getTrafficSourceLabel(source, t)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel id="session-note-filter">
                {t("analytics.noteFilter")}
              </InputLabel>
              <Select
                labelId="session-note-filter"
                label={t("analytics.noteFilter")}
                value={filters.noteFilter}
                onChange={(event) =>
                  updateFilter(
                    "noteFilter",
                    event.target
                      .value as VisitorSessionFilterState["noteFilter"],
                  )
                }
              >
                <MenuItem value="ALL">{t("common.all")}</MenuItem>
                <MenuItem value="WITH_NOTE">{t("analytics.withNote")}</MenuItem>
                <MenuItem value="WITHOUT_NOTE">
                  {t("analytics.withoutNote")}
                </MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel id="session-visit-filter" shrink>
                {t("analytics.visitCountFilter")}
              </InputLabel>
              <Select
                labelId="session-visit-filter"
                label={t("analytics.visitCountFilter")}
                notched
                displayEmpty
                value={filters.minVisitCount ?? 0}
                onChange={(event) =>
                  updateFilter("minVisitCount", Number(event.target.value))
                }
                renderValue={(selected) =>
                  minVisitOptions.find((option) => option.value === selected)
                    ?.label ?? t("common.all")
                }
              >
                {minVisitOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel id="session-duration-filter" shrink>
                {t("analytics.activeDurationFilter")}
              </InputLabel>
              <Select
                labelId="session-duration-filter"
                label={t("analytics.activeDurationFilter")}
                notched
                displayEmpty
                value={filters.minDurationSeconds ?? 0}
                onChange={(event) =>
                  updateFilter("minDurationSeconds", Number(event.target.value))
                }
                renderValue={(selected) =>
                  minDurationOptions.find((option) => option.value === selected)
                    ?.label ?? t("common.all")
                }
              >
                {minDurationOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            {t("analytics.sessionCountTotal", { total: sessions.length })}
            {filtersActive
              ? t("analytics.sessionCountFiltered", {
                  count: filteredSessions.length,
                })
              : ""}
          </Typography>
        </Paper>
      ) : null}

      {loading ? (
        <AdminLoading variant="section" />
      ) : error ? (
        <Paper sx={{ p: 2 }}>
          <AdminErrorDialog message={error} />
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t("analytics.visitorColumn")}</TableCell>
                <TableCell>{t("analytics.firstVisit")}</TableCell>
                <TableCell>{t("analytics.totalDuration")}</TableCell>
                <TableCell>{t("analytics.visitCountFilter")}</TableCell>
                <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>
                  {t("analytics.device")}
                </TableCell>
                <TableCell>{t("analytics.region")}</TableCell>
                <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }}>
                  {t("analytics.locale")}
                </TableCell>
                <TableCell sx={{ display: { xs: "none", lg: "table-cell" } }}>
                  {t("analytics.trafficSource")}
                </TableCell>
                <TableCell
                  sx={{
                    display: { xs: "none", xl: "table-cell" },
                    maxWidth: 180,
                  }}
                >
                  UTM
                </TableCell>
                <TableCell sx={{ display: { xs: "none", lg: "table-cell" } }}>
                  {t("analytics.referralCode")}
                </TableCell>
                <TableCell align="right">{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredSessions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} align="center">
                    {sessions.length === 0
                      ? t("analytics.noSessions")
                      : t("analytics.noMatchingSessions")}
                  </TableCell>
                </TableRow>
              ) : (
                filteredSessions.map((session) => {
                  const locationLabel = formatSessionLocationOnly(
                    session.ipCountry,
                    session.ipCity,
                  );
                  const activeDuration = durationHelpers.formatDuration(
                    activeDurationByVisitor.get(session.visitorId) ?? 0,
                  );
                  const visitCount =
                    visitCountByVisitor.get(session.visitorId) ?? 1;
                  const deviceLabel = formatSessionDeviceLabel(session);

                  return (
                    <TableRow key={session.visitorId} hover>
                      <TableCell>
                        <MuiLink
                          component={AdminLink}
                          href={eventsHref(session.visitorId)}
                          title={session.visitorId}
                          underline="none"
                          sx={{
                            color: "#64b5f6",
                            fontWeight: 400,
                            "&:hover": {
                              color: "#42a5f5",
                              textDecoration: "none",
                            },
                          }}
                        >
                          {formatVisitorDisplay(session, ownerEmailMap, t)}
                        </MuiLink>
                      </TableCell>
                      <TableCell>
                        {formatAnalyticsDateTime(
                          session.firstSeenAt,
                          adminLang,
                        )}
                      </TableCell>
                      <TableCell>
                        <Tooltip
                          title={t("analytics.lastActiveTooltip", {
                            time: formatAnalyticsDateTime(
                              session.lastSeenAt,
                              adminLang,
                            ),
                          })}
                        >
                          <Typography variant="body2" component="span">
                            {activeDuration}
                          </Typography>
                        </Tooltip>
                      </TableCell>
                      <TableCell>
                        <Tooltip title={t("analytics.visitCountTooltip")}>
                          <Typography variant="body2" component="span">
                            {formatVisitCountLabel(visitCount, t)}
                          </Typography>
                        </Tooltip>
                      </TableCell>
                      <TableCell
                        sx={{ display: { xs: "none", md: "table-cell" } }}
                        title={session.userAgent || undefined}
                      >
                        <Typography
                          variant="body2"
                          noWrap
                          sx={{ maxWidth: 140 }}
                        >
                          {deviceLabel}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          noWrap
                          sx={{ maxWidth: 120 }}
                        >
                          {locationLabel}
                        </Typography>
                      </TableCell>
                      <TableCell
                        sx={{ display: { xs: "none", sm: "table-cell" } }}
                      >
                        {session.locale || "-"}
                      </TableCell>
                      <TableCell
                        title={session.firstReferrer || undefined}
                        sx={{
                          display: { xs: "none", lg: "table-cell" },
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatTrafficSourceLabel(
                          session.trafficSource,
                          session.firstReferrer,
                          t,
                        )}
                      </TableCell>
                      <TableCell
                        sx={{
                          display: { xs: "none", xl: "table-cell" },
                          maxWidth: 180,
                          wordBreak: "break-all",
                        }}
                      >
                        {formatUtmSummary(
                          session.utmSource,
                          session.utmMedium,
                          session.utmCampaign,
                        )}
                      </TableCell>
                      <TableCell
                        sx={{ display: { xs: "none", lg: "table-cell" } }}
                      >
                        {session.referralCode || "-"}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <VisitorSessionMemoButton
                          visitorId={session.visitorId}
                          initialNote={session.adminNote}
                          onSaved={handleNoteSaved}
                        />
                        <Tooltip title={t("analytics.viewEvents")}>
                          <IconButton
                            size="small"
                            component={AdminLink}
                            href={eventsHref(session.visitorId)}
                            aria-label={t("analytics.viewEventsAria")}
                          >
                            <Timeline fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </AdminPage>
  );
}
