"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  IconButton,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Tooltip,
  TextField,
  Box,
  Grid,
  Card,
  CardContent,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  RadioGroup,
  Radio,
  FormControlLabel,
} from "@mui/material";
import { Block, Group, Delete } from "@mui/icons-material";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import {
  changeGen3DirectoryUser,
  listGen3DirectoryUsers,
} from "@/lib/admin/gen3UserDirectory";
import {
  GEN3_USER_PAGE_SIZE,
  type Gen3DirectoryUser,
  type UserGroup,
  type ReferralStats,
  GROUP_ROLES,
} from "@/lib/admin/gen3UserDirectoryTypes";
import UserReferralDrawer from "./components/UserReferralDrawer";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    console.error("Copy failed:", error);
  }
}

export default function UserList() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const [users, setUsers] = useState<Gen3DirectoryUser[]>([]);
  const [total, setTotal] = useState(0);
  const [matched, setMatched] = useState(0);
  const [page, setPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [query, setQuery] = useState("");
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [editing, setEditing] = useState<Gen3DirectoryUser | null>(null);
  const [group, setGroup] = useState<UserGroup>("Users");
  const [roleError, setRoleError] = useState(false);
  const [refFilter, setRefFilter] = useState("");
  const [filterGroup, setFilterGroup] = useState("");
  const [detailUser, setDetailUser] = useState<Gen3DirectoryUser | null>(null);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const actionInProgress = useRef(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void listGen3DirectoryUsers(page, query)
      .then(({ items, total: count, stats }) => {
        if (!active) return;
        const lastPage = Math.max(
          0,
          Math.ceil(count / GEN3_USER_PAGE_SIZE) - 1,
        );
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setUsers(items);
        setStats(stats);
        setMatched(count);
        if (!query) setTotal(count);
      })
      .catch((cause) => {
        if (!active) return;
        console.error("Failed to load Gen 3 users:", cause);
        setUsers([]);
        setError(t("common.failed"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, query, reload, t]);

  const handleSearch = () => {
    setPage(0);
    setQuery(searchQuery.trim());
    setReload((value) => value + 1);
  };

  const filteredUsers = useMemo(
    () =>
      users.filter(
        (user) =>
          (!filterGroup || user.userGroup === filterGroup) &&
          (!refFilter ||
            (refFilter === "has_referrals"
              ? user.referredUsers.length > 0
              : Boolean(user.referredBy) === (refFilter === "has_referrer"))),
      ),
    [users, filterGroup, refFilter],
  );

  async function saveGroup() {
    if (
      !editing ||
      editing.isSelf ||
      group === editing.userGroup ||
      actionInProgress.current
    )
      return;
    actionInProgress.current = true;
    setBusy(true);
    setRoleError(false);
    try {
      await changeGen3DirectoryUser(editing.profileOwner, GROUP_ROLES[group]);
      setEditing(null);
      setReload((value) => value + 1);
    } catch {
      setRoleError(true);
    } finally {
      setBusy(false);
      actionInProgress.current = false;
    }
  }

  const setAccountStatus = async (
    user: Gen3DirectoryUser,
    action: "enable" | "disable" | "delete",
  ) => {
    if (actionInProgress.current || user.userGroup === "Admins") return;
    const actionLabel =
      action === "disable" ? t("users.disable") : t("users.enable");
    const confirmed =
      action === "delete"
        ? confirm(t("users.confirmDeleteGen3Record", { email: user.email }))
        : confirm(t("users.confirmToggle", { action: actionLabel }));
    if (!confirmed) return;
    actionInProgress.current = true;
    setBusy(true);
    setError("");
    try {
      await changeGen3DirectoryUser(user.profileOwner, action);
      if (action === "delete") {
        if (query) setTotal((value) => Math.max(0, value - 1));
        setDetailUser((current) =>
          current?.profileOwner === user.profileOwner ? null : current,
        );
      }
      setReload((value) => value + 1);
    } catch (cause) {
      console.error("Failed to change Gen 3 user:", cause);
      setError(
        action === "delete"
          ? cause instanceof Error && "status" in cause && cause.status === 409
            ? t("users.deleteHasRecords")
            : t("common.deleteFailed")
          : t("users.toggleFailed", { action: actionLabel }),
      );
    } finally {
      actionInProgress.current = false;
      setBusy(false);
    }
  };

  const statCards = [
    { label: t("users.totalUsers"), value: total },
    { label: t("users.referredSignups"), value: stats?.referredSignups ?? "—" },
    { label: t("users.activeReferrers"), value: stats?.activeReferrers ?? "—" },
    { label: t("users.referredToday"), value: stats?.referredToday ?? "—" },
  ];

  return (
    <AdminPage maxWidth="xl">
      <AdminPageHeader title={t("users.title")} />
      {error && (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      )}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {statCards.map((item) => (
          <Grid key={item.label} size={{ xs: 12, sm: 6, md: 3 }}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="body2" color="text.secondary">
                  {item.label}
                </Typography>
                <Typography variant="h4" sx={{ mt: 0.5 }}>
                  {item.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Paper sx={{ p: 2 }}>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 2,
            mb: 2,
            alignItems: "center",
          }}
        >
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>{t("users.userGroup")}</InputLabel>
            <Select
              value={filterGroup}
              label={t("users.userGroup")}
              onChange={(e) => setFilterGroup(e.target.value)}
            >
              <MenuItem value="">{t("common.all")}</MenuItem>
              {Object.keys(GROUP_ROLES).map((group) => (
                <MenuItem key={group} value={group}>
                  {group}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel>{t("users.referralFilter")}</InputLabel>
            <Select
              value={refFilter}
              onChange={(e) => setRefFilter(e.target.value)}
              label={t("users.referralFilter")}
            >
              <MenuItem value="">{t("common.all")}</MenuItem>
              <MenuItem value="has_referrals">
                {t("users.hasReferrals")}
              </MenuItem>
              <MenuItem value="has_referrer">{t("users.hasReferrer")}</MenuItem>
              <MenuItem value="no_referrer">{t("users.noReferrer")}</MenuItem>
            </Select>
          </FormControl>
          <TextField
            size="small"
            label={t("common.email")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleSearch();
              }
            }}
            sx={{ minWidth: 260 }}
          />
          <Button variant="outlined" onClick={() => void handleSearch()}>
            {t("common.search")}
          </Button>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ ml: "auto" }}
          >
            {t("users.filterPageLocalHint")}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t("users.showingCount", {
              filtered: filteredUsers.length,
              total: matched,
            })}
          </Typography>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t("common.email")}</TableCell>
                <TableCell>{t("users.referralCode")}</TableCell>
                <TableCell>{t("users.referrer")}</TableCell>
                <TableCell align="center">{t("users.referredCount")}</TableCell>
                <TableCell>{t("users.userGroup")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("users.registeredAt")}</TableCell>
                <TableCell align="right">{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading && (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    {t("common.loading")}
                  </TableCell>
                </TableRow>
              )}
              {!loading && !error && filteredUsers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    {total === 0 && !query && !filterGroup && !refFilter
                      ? t("users.empty")
                      : t("users.noSearchMatch")}
                  </TableCell>
                </TableRow>
              )}
              {!loading &&
                filteredUsers.map((user) => (
                  <TableRow key={user.profileOwner} hover>
                    <TableCell>
                      <Button
                        variant="text"
                        size="small"
                        onClick={() => setDetailUser(user)}
                        sx={{
                          textTransform: "none",
                          p: 0,
                          minWidth: 0,
                          fontWeight: 400,
                          justifyContent: "flex-start",
                        }}
                      >
                        {user.email || "-"}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        sx={{ textTransform: "none", fontFamily: "monospace" }}
                        onClick={() => setDetailUser(user)}
                      >
                        {user.referralCode}
                      </Button>
                    </TableCell>
                    <TableCell>{user.referredBy ?? "—"}</TableCell>
                    <TableCell align="center">
                      {user.referredUsers.length}
                    </TableCell>
                    <TableCell>{user.userGroup || "-"}</TableCell>
                    <TableCell>
                      {user.isEnabled === false ? (
                        <Typography
                          component="span"
                          variant="body2"
                          color="error"
                        >
                          {t("users.statusDisabled")}
                        </Typography>
                      ) : user.emailVerified === true ? (
                        t("users.statusNormal")
                      ) : (
                        <Typography
                          component="span"
                          variant="body2"
                          color="warning.main"
                        >
                          {t(
                            user.emailVerified === false
                              ? "users.statusUnverified"
                              : "users.statusVerificationUnknown",
                          )}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {formatAdminDate(user.createdAt, adminLang)}
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title={t("users.changeGroup")}>
                        <span>
                          <IconButton
                            color="primary"
                            size="small"
                            aria-label={t("users.changeGroup")}
                            disabled={busy || user.isSelf}
                            onClick={() => {
                              setEditing(user);
                              setGroup(user.userGroup);
                              setRoleError(false);
                            }}
                          >
                            <Group fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip
                        title={
                          user.isEnabled === false
                            ? t("users.enableUser")
                            : t("users.disableUser")
                        }
                      >
                        <span>
                          <IconButton
                            color="error"
                            size="small"
                            onClick={() =>
                              void setAccountStatus(
                                user,
                                user.isEnabled ? "disable" : "enable",
                              )
                            }
                            disabled={busy || user.userGroup === "Admins"}
                          >
                            <Block fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={t("users.deleteRecord")}>
                        <span>
                          <IconButton
                            color="error"
                            size="small"
                            onClick={() =>
                              void setAccountStatus(user, "delete")
                            }
                            disabled={busy || user.userGroup === "Admins"}
                          >
                            <Delete fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </TableContainer>
        {matched > GEN3_USER_PAGE_SIZE && (
          <TablePagination
            component="div"
            count={matched}
            page={Math.min(
              page,
              Math.max(0, Math.ceil(matched / GEN3_USER_PAGE_SIZE) - 1),
            )}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            rowsPerPage={GEN3_USER_PAGE_SIZE}
            rowsPerPageOptions={[GEN3_USER_PAGE_SIZE]}
            labelRowsPerPage={t("common.rowsPerPage")}
            disabled={loading || busy}
          />
        )}
      </Paper>

      <Dialog
        fullWidth
        maxWidth="xs"
        open={!!editing}
        onClose={() => {
          if (!busy) setEditing(null);
        }}
        aria-labelledby="role-title"
      >
        <DialogTitle id="role-title">{t("users.changeGroupTitle")}</DialogTitle>
        {editing && (
          <DialogContent sx={{ display: "grid", gap: 2 }}>
            <Box>
              <Typography sx={{ overflowWrap: "anywhere" }}>
                {editing.email}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("users.currentGroup")} {editing.userGroup}
              </Typography>
            </Box>
            <RadioGroup
              aria-label={t("users.userGroup")}
              value={group}
              onChange={(e) => {
                setGroup(e.target.value as UserGroup);
                setRoleError(false);
              }}
            >
              {(Object.keys(GROUP_ROLES) as UserGroup[]).map((name) => (
                <FormControlLabel
                  key={name}
                  value={name}
                  disabled={busy}
                  sx={{
                    m: 0,
                    py: 1,
                    pr: 1,
                    alignItems: "flex-start",
                    border: 1,
                    borderColor: name === group ? "primary.main" : "divider",
                    borderRadius: 1,
                    mb: 1,
                  }}
                  control={<Radio size="small" />}
                  label={
                    <Box>
                      <Typography variant="subtitle2">{name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {t(`users.role${name}`)}
                      </Typography>
                    </Box>
                  }
                  disableTypography
                />
              ))}
            </RadioGroup>
            {group !== editing.userGroup &&
              (group === "Admins" || editing.userGroup === "Admins") && (
                <Alert severity="warning">
                  {t(
                    group === "Admins"
                      ? "users.groupChangeWarningPromote"
                      : "users.groupChangeWarningDemoteAdmin",
                  )}
                </Alert>
              )}
            {roleError && (
              <AdminErrorDialog
                message={t("common.failed")}
                onClose={() => setRoleError(false)}
              />
            )}
          </DialogContent>
        )}
        <DialogActions>
          <Button disabled={busy} onClick={() => setEditing(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="contained"
            disabled={busy || !editing || group === editing.userGroup}
            onClick={() => void saveGroup()}
          >
            {t("common.save")}
          </Button>
        </DialogActions>
      </Dialog>
      <UserReferralDrawer
        open={!!detailUser}
        user={detailUser}
        locale={locale}
        referrerLabel={detailUser?.referredBy ?? "-"}
        referrerCode={detailUser?.referrerCode ?? null}
        referredUsers={detailUser?.referredUsers ?? []}
        onClose={() => setDetailUser(null)}
        onCopy={copyText}
      />
    </AdminPage>
  );
}
