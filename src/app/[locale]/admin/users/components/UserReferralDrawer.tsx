"use client";

import { adminHref } from "@/lib/admin/adminPaths";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Tooltip,
  Typography,
} from "@mui/material";
import { Close, ContentCopy } from "@mui/icons-material";
import type {
  Gen3DirectoryUser,
  ReferredUser,
} from "@/lib/admin/gen3UserDirectoryTypes";
import { buildReferralLink } from "@/utils/referral";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";

interface UserReferralDrawerProps {
  open: boolean;
  user: Gen3DirectoryUser | null;
  locale: string;
  referrerLabel: string;
  referrerCode: string | null;
  referredUsers: ReferredUser[];
  onClose: () => void;
  onCopy: (text: string) => void;
}

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
}) {
  return (
    <Box sx={{ mb: 2 }}>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        {label}
      </Typography>
      <Typography
        component="div"
        variant="body1"
        sx={
          mono ? { fontFamily: "monospace", wordBreak: "break-all" } : undefined
        }
      >
        {value}
      </Typography>
    </Box>
  );
}

export default function UserReferralDrawer({
  open,
  user,
  locale,
  referrerLabel,
  referrerCode,
  referredUsers,
  onClose,
  onCopy,
}: UserReferralDrawerProps) {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const router = useRouter();
  const referralLink =
    user?.referralCode && typeof window !== "undefined"
      ? buildReferralLink(window.location.origin, user.referralCode)
      : "";

  return (
    <Drawer anchor="right" open={open} onClose={onClose}>
      <Box sx={{ width: { xs: 320, sm: 400 }, p: 2 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            mb: 2,
          }}
        >
          <Typography variant="h6">{t("users.referralDetail")}</Typography>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Close />
          </IconButton>
        </Box>

        {!user ? null : (
          <>
            <DetailRow label={t("common.user")} value={user.email || "-"} />

            <DetailRow
              label={t("users.gen3UserId")}
              value={
                user.profileOwner ? (
                  <Box
                    sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}
                  >
                    <Typography
                      variant="body2"
                      sx={{
                        wordBreak: "break-all",
                        flex: 1,
                        fontFamily: "monospace",
                      }}
                    >
                      {user.profileOwner}
                    </Typography>
                    <Tooltip title={t("users.copyProfileOwner")}>
                      <IconButton
                        size="small"
                        onClick={() => onCopy(user.profileOwner!)}
                      >
                        <ContentCopy sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                ) : (
                  "-"
                )
              }
            />

            <DetailRow
              label={t("users.referralCode")}
              value={
                user.referralCode ? (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <span>{user.referralCode}</span>
                    <Tooltip title={t("users.copyReferralCode")}>
                      <IconButton
                        size="small"
                        onClick={() => onCopy(user.referralCode!)}
                      >
                        <ContentCopy sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                ) : (
                  "-"
                )
              }
              mono
            />

            {user.referralCode && (
              <DetailRow
                label={t("users.referralLink")}
                value={
                  <Box
                    sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}
                  >
                    <Typography
                      variant="body2"
                      sx={{
                        wordBreak: "break-all",
                        flex: 1,
                        fontFamily: "monospace",
                      }}
                    >
                      {referralLink}
                    </Typography>
                    <Tooltip title={t("users.copyLink")}>
                      <IconButton
                        size="small"
                        onClick={() => onCopy(referralLink)}
                      >
                        <ContentCopy sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                }
              />
            )}

            <DetailRow
              label={t("users.referrer")}
              value={
                user.referredBy ? (
                  <>
                    {referrerLabel}
                    {referrerCode ? (
                      <Typography
                        component="span"
                        variant="body2"
                        color="text.secondary"
                        sx={{ ml: 1, fontFamily: "monospace" }}
                      >
                        ({referrerCode})
                      </Typography>
                    ) : null}
                  </>
                ) : (
                  "-"
                )
              }
            />

            <DetailRow
              label={t("users.registeredAt")}
              value={formatAdminDate(user.createdAt, adminLang)}
            />

            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle1" gutterBottom>
              {t("users.referredUsersTitle", { count: referredUsers.length })}
            </Typography>

            {referredUsers.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                {t("users.noReferredUsers")}
              </Typography>
            ) : (
              <List dense disablePadding>
                {referredUsers.map((referred) => (
                  <ListItem
                    key={referred.profileOwner ?? referred.email}
                    disableGutters
                    sx={{
                      borderBottom: "1px solid",
                      borderColor: "divider",
                      py: 1,
                    }}
                  >
                    <ListItemText
                      primary={referred.email || "-"}
                      secondary={
                        referred.createdAt
                          ? formatAdminDate(referred.createdAt, adminLang)
                          : undefined
                      }
                    />
                  </ListItem>
                ))}
              </List>
            )}

            <Box
              sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 3 }}
            >
              {user.profileOwner && (
                <>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={() => {
                      router.push(
                        adminHref(
                          locale,
                          `/admin/support/send?owner=${encodeURIComponent(user.profileOwner!)}`,
                        ),
                      );
                      onClose();
                    }}
                  >
                    {t("users.sendNotification")}
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    onClick={() => {
                      router.push(
                        adminHref(
                          locale,
                          `/admin/support/create?owner=${encodeURIComponent(user.profileOwner!)}`,
                        ),
                      );
                      onClose();
                    }}
                  >
                    {t("users.createTicket")}
                  </Button>
                </>
              )}
              <Button fullWidth variant="text" onClick={onClose}>
                {t("common.close")}
              </Button>
            </Box>
          </>
        )}
      </Box>
    </Drawer>
  );
}
