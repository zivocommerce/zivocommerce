"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLink from "@/components/admin/AdminLink";
import { useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import {
  Box,
  Button,
  Chip,
  FormControl,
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
  Tooltip,
  Typography,
} from "@mui/material";
import {
  formatAnalyticsDimensionValue,
  formatTrafficSourceLabel,
  getAnalyticsDimensionLabel,
  getAnalyticsDimensionPublicPath,
  getAnalyticsDimensionStyle,
  matchesAnalyticsLocaleFilter,
} from "@/lib/admin/analyticsLabels";
import {
  DAILY_STAT_TTL_DAYS,
  VISITOR_EVENT_TTL_DAYS,
} from "@/lib/admin/analyticsRetention";
import { STOREFRONT_ANALYTICS_LOCALES } from "@/lib/admin/analyticsPathLabels";
import {
  fetchPromotionDailyStats,
  fetchVisitorSessions,
  runBlogViewCountSync,
  runVisitorStatsAggregation,
  type PromotionDailyStat,
  type VisitorSession,
} from "@/lib/admin/fetchAnalytics";
import {
  collectStatsPeriodOptions,
  countCalendarDaysInPeriod,
  countDistinctStatDatesInPeriod,
  countTrafficSourcesForPeriod,
  getOverallRolledStat,
  getPeriodBounds,
  rollupPromotionStatsForPeriod,
  type StatsPeriodGranularity,
} from "@/lib/admin/promotionStatsPeriod";
import { useStorefrontLocale } from "@/lib/admin/useAdminPaths";
import { useResolveAdminApiErrorMessage } from "@/lib/admin/resolveAdminApiErrorMessage";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";

function StatCard({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: number | string;
  hint?: string;
  className?: string;
}) {
  const content = (
    <Paper
      className={["admin-analytics-stat-card", className]
        .filter(Boolean)
        .join(" ")}
      elevation={0}
    >
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 700 }}>
        {value}
      </Typography>
    </Paper>
  );

  if (!hint) return content;
  return <Tooltip title={hint}>{content}</Tooltip>;
}

const PERIOD_GRANULARITIES: StatsPeriodGranularity[] = [
  "day",
  "week",
  "month",
  "quarter",
];

export default function AnalyticsOverviewPage() {
  const t = useTranslations("admin");
  const resolveError = useResolveAdminApiErrorMessage();
  const storefrontLocale = useStorefrontLocale();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState<PromotionDailyStat[]>([]);
  const [sessions, setSessions] = useState<VisitorSession[]>([]);
  const [granularity, setGranularity] = useState<StatsPeriodGranularity>("day");
  const [selectedPeriodKey, setSelectedPeriodKey] = useState("");
  const [dimensionFilter, setDimensionFilter] = useState("ALL");
  const [localeFilter, setLocaleFilter] = useState("ALL");
  const [aggregating, setAggregating] = useState(false);
  const [syncingBlogViews, setSyncingBlogViews] = useState(false);
  const [aggregateMessage, setAggregateMessage] = useState("");
  const [aggregateIsError, setAggregateIsError] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dailyStats, sessionRows] = await Promise.all([
        fetchPromotionDailyStats(),
        fetchVisitorSessions().catch((err) => {
          console.error("Failed to load sessions for device stats:", err);
          return [] as VisitorSession[];
        }),
      ]);
      setStats(dailyStats);
      setSessions(sessionRows);
    } catch (err) {
      console.error("Failed to load analytics stats:", err);
      setError(t("analytics.loadStatsFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const periodOptions = useMemo(
    () => collectStatsPeriodOptions(stats, granularity),
    [stats, granularity],
  );

  useEffect(() => {
    if (periodOptions.length === 0) {
      setSelectedPeriodKey("");
      return;
    }
    setSelectedPeriodKey((current) =>
      current && periodOptions.some((option) => option.key === current)
        ? current
        : periodOptions[0].key,
    );
  }, [periodOptions]);

  const selectedPeriod = useMemo(
    () => periodOptions.find((option) => option.key === selectedPeriodKey),
    [periodOptions, selectedPeriodKey],
  );

  const rolledStats = useMemo(() => {
    if (!selectedPeriod) return [];
    return rollupPromotionStatsForPeriod(stats, selectedPeriod, granularity);
  }, [stats, selectedPeriod, granularity]);

  const trafficSourceCounts = useMemo(() => {
    if (!selectedPeriod) return [];
    return countTrafficSourcesForPeriod(sessions, selectedPeriod);
  }, [sessions, selectedPeriod]);

  const periodDayCoverage = useMemo(() => {
    if (!selectedPeriod || granularity === "day") return null;
    const dayCount = countDistinctStatDatesInPeriod(stats, selectedPeriod);
    const calendarDays = countCalendarDaysInPeriod(selectedPeriod);
    return { dayCount, calendarDays };
  }, [stats, selectedPeriod, granularity]);

  const handleAggregateToday = async () => {
    setAggregating(true);
    setAggregateMessage("");
    setAggregateIsError(false);
    try {
      const result = await runVisitorStatsAggregation();
      await revalidateStorefront("blog");
      await loadData();
      const period = getPeriodBounds(result.date, granularity);
      setSelectedPeriodKey(period.key);
      setAggregateMessage(
        t("analytics.aggregateSuccess", {
          date: result.date,
          eventCount: result.eventCount,
          statCount: result.statCount,
          slugs: result.blogViewSync.slugs,
          updatedPosts: result.blogViewSync.updatedPosts,
        }),
      );
    } catch (err) {
      console.error("Manual aggregation failed:", err);
      setAggregateIsError(true);
      setAggregateMessage(
        err instanceof Error
          ? resolveError(err.message, t("analytics.aggregateFailed"))
          : t("analytics.aggregateFailed"),
      );
    } finally {
      setAggregating(false);
    }
  };

  const handleSyncBlogViews = async () => {
    setSyncingBlogViews(true);
    setAggregateMessage("");
    setAggregateIsError(false);
    try {
      const result = await runBlogViewCountSync();
      await revalidateStorefront("blog");
      setAggregateMessage(
        t("analytics.syncBlogViewsSuccess", {
          slugs: result.slugs,
          updatedPosts: result.updatedPosts,
        }),
      );
    } catch (err) {
      console.error("Sync blog views failed:", err);
      setAggregateIsError(true);
      setAggregateMessage(
        err instanceof Error
          ? resolveError(err.message, t("analytics.syncBlogViewsFailed"))
          : t("analytics.syncBlogViewsFailed"),
      );
    } finally {
      setSyncingBlogViews(false);
    }
  };

  const localeScopedStats = useMemo(() => {
    if (localeFilter === "ALL") return rolledStats;
    return rolledStats.filter((item) =>
      matchesAnalyticsLocaleFilter(
        item.dimension,
        item.dimensionValue,
        localeFilter,
      ),
    );
  }, [rolledStats, localeFilter]);

  const selectedOverall = useMemo(
    () => getOverallRolledStat(rolledStats, localeFilter),
    [rolledStats, localeFilter],
  );

  const filteredStats = useMemo(() => {
    if (dimensionFilter === "ALL") return localeScopedStats;
    return localeScopedStats.filter(
      (item) => item.dimension === dimensionFilter,
    );
  }, [localeScopedStats, dimensionFilter]);

  const dimensionOptions = useMemo(() => {
    const values = [
      ...new Set(
        localeScopedStats.map((item) => item.dimension).filter(Boolean),
      ),
    ] as string[];
    return values.sort();
  }, [localeScopedStats]);

  useEffect(() => {
    if (dimensionFilter === "ALL") return;
    if (!dimensionOptions.includes(dimensionFilter)) {
      setDimensionFilter("ALL");
    }
  }, [dimensionFilter, dimensionOptions]);

  const sessionsLink = (chunks: React.ReactNode) => (
    <AdminLink href={`/admin/analytics/sessions`}>{chunks}</AdminLink>
  );

  const periodColumnLabel =
    granularity === "day" ? t("common.date") : t("analytics.periodColumn");

  const uniqueVisitorsApprox = granularity !== "day";

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("analytics.overviewTitle")}
        subtitle={t.rich("analytics.overviewHint", {
          sessionsLink,
          eventDays: VISITOR_EVENT_TTL_DAYS,
          dailyStatDays: DAILY_STAT_TTL_DAYS,
        })}
        actions={
          <>
            <Button
              variant="outlined"
              onClick={() => void handleSyncBlogViews()}
              disabled={loading || aggregating || syncingBlogViews}
            >
              {syncingBlogViews
                ? t("analytics.syncingBlogViews")
                : t("analytics.syncBlogViews")}
            </Button>
            <Button
              variant="contained"
              onClick={() => void handleAggregateToday()}
              disabled={loading || aggregating || syncingBlogViews}
            >
              {aggregating
                ? t("analytics.aggregating")
                : t("analytics.aggregateToday")}
            </Button>
          </>
        }
      />

      {aggregateMessage && aggregateIsError ? (
        <AdminErrorDialog
          message={aggregateMessage}
          onClose={() => setAggregateMessage("")}
        />
      ) : (
        aggregateMessage && (
          <Paper sx={{ p: 2, mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {aggregateMessage}
            </Typography>
          </Paper>
        )
      )}

      {loading ? (
        <AdminLoading variant="section" />
      ) : error ? (
        <Paper sx={{ p: 2 }}>
          <AdminErrorDialog message={error} />
        </Paper>
      ) : (
        <>
          <Box
            className="admin-analytics-filters"
            sx={{
              display: "flex",
              justifyContent: "flex-start",
              alignItems: "center",
              mb: 2.5,
              gap: 2,
              flexWrap: "wrap",
            }}
          >
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel id="analytics-period-granularity">
                {t("analytics.periodGranularity")}
              </InputLabel>
              <Select
                labelId="analytics-period-granularity"
                label={t("analytics.periodGranularity")}
                value={granularity}
                onChange={(event) =>
                  setGranularity(event.target.value as StatsPeriodGranularity)
                }
              >
                {PERIOD_GRANULARITIES.map((value) => (
                  <MenuItem key={value} value={value}>
                    {t(`analytics.period.${value}`)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl
              size="small"
              sx={{ minWidth: 200 }}
              disabled={periodOptions.length === 0}
            >
              <InputLabel id="analytics-period-filter">
                {t("analytics.periodSelect")}
              </InputLabel>
              <Select
                labelId="analytics-period-filter"
                label={t("analytics.periodSelect")}
                value={selectedPeriodKey || periodOptions[0]?.key || ""}
                onChange={(event) => setSelectedPeriodKey(event.target.value)}
              >
                {periodOptions.map((option) => (
                  <MenuItem key={option.key} value={option.key}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel id="analytics-locale-filter">
                {t("analytics.locale")}
              </InputLabel>
              <Select
                labelId="analytics-locale-filter"
                label={t("analytics.locale")}
                value={localeFilter}
                onChange={(event) => setLocaleFilter(event.target.value)}
              >
                <MenuItem value="ALL">{t("analytics.allLocales")}</MenuItem>
                {STOREFRONT_ANALYTICS_LOCALES.map((code) => (
                  <MenuItem key={code} value={code}>
                    {code}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel id="analytics-dimension-filter">
                {t("analytics.dimension")}
              </InputLabel>
              <Select
                labelId="analytics-dimension-filter"
                label={t("analytics.dimension")}
                value={dimensionFilter}
                onChange={(event) => setDimensionFilter(event.target.value)}
              >
                <MenuItem value="ALL">{t("analytics.allDimensions")}</MenuItem>
                {dimensionOptions.map((dimension) => (
                  <MenuItem key={dimension} value={dimension}>
                    {getAnalyticsDimensionLabel(dimension ?? "", t)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>

          {selectedOverall ? (
            <Box className="admin-analytics-overview-sections" sx={{ mb: 3 }}>
              <Box className="admin-analytics-stat-section">
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  className="admin-analytics-stat-section__title"
                >
                  {t("analytics.trafficMetricsTitle")}
                </Typography>
                <Box className="admin-analytics-stat-grid">
                  <StatCard
                    label={t("analytics.uniqueVisitors")}
                    value={selectedOverall.uniqueVisitors}
                    hint={
                      uniqueVisitorsApprox
                        ? t("analytics.uniqueVisitorsApproxHint")
                        : undefined
                    }
                  />
                  <StatCard
                    label={t("analytics.pageViews")}
                    value={selectedOverall.pageViews}
                  />
                  <StatCard
                    label={t("analytics.productViews")}
                    value={selectedOverall.productViews}
                  />
                  <StatCard
                    label={t("analytics.blogViews")}
                    value={selectedOverall.blogViews}
                  />
                  <StatCard
                    label={t("analytics.addToCarts")}
                    value={selectedOverall.addToCarts}
                  />
                  <StatCard
                    label={t("analytics.checkoutStarts")}
                    value={selectedOverall.checkoutStarts}
                  />
                  <StatCard
                    label={t("analytics.externalClicks")}
                    value={selectedOverall.externalClicks}
                    hint={t("analytics.externalClicksHint")}
                  />
                </Box>
              </Box>

              <Box className="admin-analytics-stat-section admin-analytics-stat-section--source">
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  className="admin-analytics-stat-section__title"
                >
                  {t("analytics.trafficSourcesTitle")}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  className="admin-analytics-stat-section__hint"
                >
                  {t("analytics.trafficSourcesHint")}
                </Typography>
                {trafficSourceCounts.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    {t("analytics.noTrafficSources")}
                  </Typography>
                ) : (
                  <Box className="admin-analytics-stat-grid">
                    {trafficSourceCounts.map((item) => (
                      <StatCard
                        key={item.source}
                        className="admin-analytics-stat-card--source"
                        label={formatTrafficSourceLabel(item.source, null, t)}
                        value={item.count}
                      />
                    ))}
                  </Box>
                )}
              </Box>
            </Box>
          ) : (
            <Paper sx={{ p: 2, mb: 3 }}>
              <Typography color="text.secondary">
                {t("analytics.noDailyStats")}
              </Typography>
            </Paper>
          )}

          <Typography variant="h6" sx={{ mb: 1.5 }}>
            {t("analytics.periodStatsTitle")}
          </Typography>

          {uniqueVisitorsApprox && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: "block", mb: 1.5 }}
            >
              {t("analytics.uniqueVisitorsApproxHint")}
            </Typography>
          )}

          {periodDayCoverage &&
            periodDayCoverage.dayCount < periodDayCoverage.calendarDays && (
              <Typography
                variant="caption"
                color="warning.main"
                sx={{ display: "block", mb: 1.5 }}
              >
                {t("analytics.periodDayCoverageHint", {
                  dayCount: periodDayCoverage.dayCount,
                  calendarDays: periodDayCoverage.calendarDays,
                })}
              </Typography>
            )}

          <TableContainer component={Paper}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{periodColumnLabel}</TableCell>
                  <TableCell>{t("analytics.dimension")}</TableCell>
                  <TableCell>{t("analytics.dimensionValue")}</TableCell>
                  <TableCell align="right">
                    {t("analytics.uniqueVisitors")}
                  </TableCell>
                  <TableCell align="right">
                    {t("analytics.pageViews")}
                  </TableCell>
                  <TableCell align="right">
                    {t("analytics.productViews")}
                  </TableCell>
                  <TableCell align="right">
                    {t("analytics.blogViews")}
                  </TableCell>
                  <TableCell align="right">{t("analytics.searches")}</TableCell>
                  <TableCell align="right">
                    {t("analytics.addToCartShort")}
                  </TableCell>
                  <TableCell align="right">
                    {t("analytics.checkoutStarts")}
                  </TableCell>
                  <TableCell align="right">
                    {t("analytics.externalClicksShort")}
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredStats.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} align="center">
                      {t("analytics.noStats")}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStats.map((row) => {
                    const dimensionStyle = getAnalyticsDimensionStyle(
                      row.dimension,
                    );
                    const dimensionLabel = formatAnalyticsDimensionValue(
                      row.dimension,
                      row.dimensionValue,
                      t,
                    );
                    const publicPath = getAnalyticsDimensionPublicPath(
                      storefrontLocale,
                      row.dimension,
                      row.dimensionValue,
                    );

                    return (
                      <TableRow key={row.statKey} hover>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          {row.periodLabel}
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={getAnalyticsDimensionLabel(
                              row.dimension ?? "",
                              t,
                            )}
                            sx={{
                              height: 24,
                              fontWeight: 600,
                              fontSize: "0.72rem",
                              bgcolor: dimensionStyle.bgcolor,
                              color: dimensionStyle.color,
                              border: `1px solid ${dimensionStyle.border}`,
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          {publicPath ? (
                            <a
                              href={publicPath}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: "inherit",
                                fontWeight: 400,
                                textDecoration: "none",
                              }}
                            >
                              {dimensionLabel}
                            </a>
                          ) : (
                            dimensionLabel
                          )}
                        </TableCell>
                        <TableCell align="right">
                          {row.uniqueVisitors}
                        </TableCell>
                        <TableCell align="right">{row.pageViews}</TableCell>
                        <TableCell align="right">{row.productViews}</TableCell>
                        <TableCell align="right">{row.blogViews}</TableCell>
                        <TableCell align="right">{row.searches}</TableCell>
                        <TableCell align="right">{row.addToCarts}</TableCell>
                        <TableCell align="right">
                          {row.checkoutStarts}
                        </TableCell>
                        <TableCell align="right">
                          {row.externalClicks}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </AdminPage>
  );
}
