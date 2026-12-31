"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import {
  Table,
  TableContainer,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Chip,
  ToggleButtonGroup,
  ToggleButton,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
} from "@mui/material";
import {
  Refresh,
  ArrowForward,
  ChevronRight,
  Close,
  Inventory2Outlined,
  LocalShippingOutlined,
  AssignmentReturnOutlined,
  SupportAgentOutlined,
  ShoppingBagOutlined,
  PeopleOutlined,
  PaymentsOutlined,
  AdsClickOutlined,
} from "@mui/icons-material";
import AdminLink from "@/components/admin/AdminLink";
import SiteSetupBanner from "@/components/admin/dashboard/SiteSetupBanner";
import AdminDashboardTodo from "@/components/admin/dashboard/AdminDashboardTodo";
import RevenueChart from "@/components/admin/dashboard/RevenueChart";
import styles from "@/components/admin/dashboard/overview.module.css";
import {
  fetchDashboardStats,
  conversion,
  difference,
  type DashboardStats,
  type Period,
} from "@/lib/admin/fetchDashboardStats";

export default function Dashboard() {
  const t = useTranslations("admin");
  const locale = useLocale() === "zh" ? "zh-CN" : "en-US";
  const [days, setDays] = useState<Period>(30);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    days: Period;
    revision: number;
    stats: DashboardStats | null;
  }>();
  const [inventory, setInventory] = useState(false);
  useEffect(() => {
    let current = true;
    const update = (stats: DashboardStats | null) => {
      if (current) setResult({ days, revision, stats });
    };
    void fetchDashboardStats(days).then(update, () => update(null));
    return () => {
      current = false;
    };
  }, [days, revision]);
  const loading = result?.days !== days || result.revision !== revision;
  const stats = result?.days === days ? result.stats : null;
  const money = (n: number, currency = stats?.currency ?? "USD") =>
    new Intl.NumberFormat(locale, { style: "currency", currency }).format(n);
  const date = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: stats?.timezone ?? "UTC",
  });
  const metrics = [
    { key: "revenue", icon: PaymentsOutlined, href: "/orders" },
    { key: "orders", icon: ShoppingBagOutlined, href: "/orders" },
    { key: "visitors", icon: PeopleOutlined, href: "/analytics" },
    { key: "conversion", icon: AdsClickOutlined, href: "/analytics" },
  ] as const;
  const attention = [
    {
      key: "fulfill",
      icon: LocalShippingOutlined,
      href: "/orders",
      count: stats?.fulfill,
    },
    {
      key: "inventory",
      icon: Inventory2Outlined,
      href: null,
      count: stats?.low.length,
    },
    {
      key: "returns",
      icon: AssignmentReturnOutlined,
      href: "/returns",
      count: stats?.returns,
    },
    {
      key: "tickets",
      icon: SupportAgentOutlined,
      href: "/support",
      count: stats?.tickets,
    },
  ] as const;
  return (
    <AdminPage className={"admin-dashboard " + styles.dashboard}>
      <AdminPageHeader
        title={t("dashboard.overview")}
        subtitle={t("dashboard.intro")}
        actions={
          <>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={days}
              aria-label={t("dashboard.period")}
              onChange={(_, value: Period | null) => {
                if (value) setDays(value);
              }}
            >
              {[7, 30, 90].map((n) => (
                <ToggleButton key={n} value={n}>
                  {t("dashboard.days", { days: n })}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <IconButton
              size="small"
              disabled={loading}
              onClick={() => setRevision((v) => v + 1)}
              title={t("common.refresh")}
              aria-label={t("common.refresh")}
            >
              <Refresh fontSize="small" />
            </IconButton>
          </>
        }
      />
      {!loading && !stats && (
        <AdminErrorDialog message={t("dashboard.loadDataFailed")} />
      )}
      <SiteSetupBanner />
      <div aria-busy={loading} className={styles.content}>
        <section className="admin-panel" aria-label={t("dashboard.overview")}>
          <div className="admin-stats-grid">
            {metrics.map(({ key, icon: Icon, href }) => {
              const rate = key === "conversion";
              const value = stats
                ? key === "conversion"
                  ? conversion(stats.current)
                  : stats.current[key]
                : null;
              const prior = stats
                ? key === "conversion"
                  ? conversion(stats.previous)
                  : stats.previous[key]
                : null;
              const diff = difference(value, prior, rate);
              const display =
                value === null
                  ? "—"
                  : key === "revenue"
                    ? money(value)
                    : rate
                      ? value.toFixed(2) + "%"
                      : value.toLocaleString(locale);
              const rounded =
                typeof diff === "number"
                  ? Number(diff.toFixed(rate ? 2 : 1))
                  : null;
              return (
                <AdminLink key={key} href={href} className="admin-stat-link">
                  <article className="admin-stat-card is-clickable">
                    <div className="admin-stat-icon is-blue">
                      <Icon />
                    </div>
                    <div className="admin-stat-copy">
                      <p className="admin-stat-label">
                        {t("dashboard.kpi." + key)}
                      </p>
                      <p className="admin-stat-value" title={display}>
                        {display}
                      </p>
                      <div className={styles.change}>
                        <span
                          className={
                            rounded === null || rounded === 0
                              ? undefined
                              : rounded > 0
                                ? styles.up
                                : styles.down
                          }
                        >
                          {diff === "new"
                            ? t("dashboard.new")
                            : rounded === null
                              ? "—"
                              : (rounded > 0 ? "+" : "") +
                                rounded +
                                (rate ? t("dashboard.pp") : "%")}
                        </span>
                        {t("dashboard.compared", { days })}
                      </div>
                    </div>
                  </article>
                </AdminLink>
              );
            })}
          </div>
        </section>
        <div className={styles.split}>
          <section className="admin-panel">
            <div className={styles.panelTitle}>
              <h2 className="admin-panel-title">{t("dashboard.trend")}</h2>
              <span className={styles.legend}>{stats?.currency ?? "—"}</span>
            </div>
            {stats ? (
              <RevenueChart
                key={days}
                locale={locale}
                currency={stats.currency}
                series={stats.series}
                label={t("dashboard.trend")}
              />
            ) : (
              <div className={styles.placeholder}>
                {loading ? t("dashboard.loading") : "—"}
              </div>
            )}
          </section>
          <section className="admin-panel">
            <div className={styles.panelTitle}>
              <h2 className="admin-panel-title">{t("dashboard.attention")}</h2>
            </div>
            <div className={styles.tasks}>
              {attention.map(({ key, icon: Icon, href, count }) => {
                const row = (
                  <>
                    <span className="admin-stat-icon is-blue">
                      <Icon />
                    </span>
                    <span>{t("dashboard.tasks." + key)}</span>
                    <strong>{count ?? "—"}</strong>
                    <ChevronRight />
                  </>
                );
                return href ? (
                  <AdminLink key={key} href={href}>
                    {row}
                  </AdminLink>
                ) : (
                  <button
                    key={key}
                    type="button"
                    disabled={!stats}
                    onClick={() => setInventory(true)}
                  >
                    {row}
                  </button>
                );
              })}
              <AdminDashboardTodo />
            </div>
          </section>
        </div>
        <section className="admin-panel">
          <div className={styles.panelTitle}>
            <h2 className="admin-panel-title">{t("dashboard.recent")}</h2>
            <AdminLink href="/orders">
              {t("dashboard.viewAll")}
              <ArrowForward />
            </AdminLink>
          </div>
          <TableContainer>
            <Table size="small" className={styles.table}>
              <TableHead>
                <TableRow>
                  {["order", "placed", "status", "total"].map((k) => (
                    <TableCell key={k} align={k === "total" ? "right" : "left"}>
                      {t("dashboard.columns." + k)}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {stats?.recent.map((o) => {
                  const state =
                    o.status === "PAID" &&
                    o.fulfillment_status !== "UNFULFILLED"
                      ? o.fulfillment_status
                      : o.status;
                  return (
                    <TableRow key={o.id}>
                      <TableCell>
                        <AdminLink
                          href={"/orders/" + o.id}
                          title={o.order_number}
                        >
                          #{o.order_number}
                        </AdminLink>
                      </TableCell>
                      <TableCell>
                        {date.format(new Date(o.created_at))}
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          color={
                            state === "PAID" || state === "FULFILLED"
                              ? "success"
                              : state === "PENDING_PAYMENT"
                                ? "warning"
                                : state === "EXPIRED" || state === "CANCELLED"
                                  ? "default"
                                  : "primary"
                          }
                          label={
                            o.status === "PAID" && state !== "PAID"
                              ? t("orders.gen3Fulfillment." + state)
                              : t("dashboard.payment." + o.status)
                          }
                        />
                      </TableCell>
                      <TableCell align="right">
                        {money(o.total, o.currency)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          {!stats?.recent.length && (
            <p className={styles.empty}>
              {loading
                ? t("dashboard.loading")
                : stats
                  ? t("dashboard.noOrders")
                  : "—"}
            </p>
          )}
        </section>
      </div>
      <Dialog
        open={inventory}
        onClose={() => setInventory(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="low-stock-title"
      >
        <DialogTitle id="low-stock-title" className={styles.dialogTitle}>
          {t("dashboard.tasks.inventory")}
          <IconButton
            aria-label={t("common.close")}
            onClick={() => setInventory(false)}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <p className={styles.hint}>{t("dashboard.stockHint")}</p>
          {stats?.low.map((product) => (
            <AdminLink
              className={styles.product}
              key={product.slug}
              href={"/products/edit/" + encodeURIComponent(product.slug)}
            >
              <span>
                {product.name[locale === "zh-CN" ? "zh" : "en"] ||
                  product.name.en ||
                  product.slug}
              </span>
              <strong>
                {t("dashboard.remaining", { count: product.stock })}
              </strong>
              <ChevronRight />
            </AdminLink>
          ))}
          {!stats?.low.length && <p>{t("dashboard.noLow")}</p>}
        </DialogContent>
      </Dialog>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
