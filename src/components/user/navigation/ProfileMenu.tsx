"use client";

import { Link } from "@/i18n/routing";
import { Box, Menu, MenuItem, Typography } from "@mui/material";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import PersonIcon from "@mui/icons-material/Person";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import PersonAddAltIcon from "@mui/icons-material/PersonAddAlt";
import { useTranslations } from "next-intl";
import {
  LOGIN_PATH,
  LOGIN_SIGN_UP_PATH,
  rememberCurrentPathForLogin,
} from "@/utils/requireAuth";

interface ProfileMenuProps {
  profileMenuAnchor: HTMLElement | null;
  setProfileMenuAnchor: (anchor: HTMLElement | null) => void;
  authStatus: string;
  email: string | null;
  getLocalizedPath: (path: string) => string;
}

const menuItemSx = {
  py: 1.5,
  px: 2.5,
  fontSize: "1rem",
  mx: 1,
  my: 0.25,
  borderRadius: 1,
};

const menuDividerSx = {
  height: "1px",
  background: "linear-gradient(90deg, transparent, #e6e1d8, transparent)",
  mx: 2,
  my: 0.25,
};

const profileMenuPaperSx = {
  minWidth: 280,
  py: 0.75,
  border: "1px solid #e6e1d8",
  boxShadow: "0 4px 14px rgba(26, 26, 26, 0.08)",
};

export default function ProfileMenu({
  profileMenuAnchor,
  setProfileMenuAnchor,
  authStatus,
  email,
  getLocalizedPath,
}: ProfileMenuProps) {
  const t = useTranslations("frontend");
  const displayEmail = email?.trim() ?? "";

  return (
    <Menu
      anchorEl={profileMenuAnchor}
      open={Boolean(profileMenuAnchor)}
      onClose={() => setProfileMenuAnchor(null)}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      transformOrigin={{ vertical: "top", horizontal: "right" }}
      className="zivo-persona-navlist"
      slotProps={{
        paper: {
          className: "zivo-persona-navlist-leaf",
          sx: profileMenuPaperSx,
        },
      }}
    >
      {authStatus === "authenticated" ? (
        <>
          <MenuItem
            component={Link}
            href={getLocalizedPath("/profile/overview")}
            onClick={() => setProfileMenuAnchor(null)}
            className="zivo-persona-navlist-salute"
            sx={{
              ...menuItemSx,
              alignItems: "center",
              backgroundColor: "#faf9f7",
              "&:hover": {
                backgroundColor: "#f1eee8",
              },
            }}
          >
            <AccountCircleIcon
              sx={{
                mr: 2,
                color: "var(--zivo-tone-main)",
                flexShrink: 0,
                fontSize: "2rem",
              }}
            />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography
                component="span"
                sx={{
                  display: "block",
                  fontSize: "1rem",
                  fontWeight: 500,
                  color: "#2f3a42",
                  lineHeight: 1.35,
                  mb: displayEmail ? 0.375 : 0,
                }}
              >
                {t("gate.navlistHelloHeading")}
              </Typography>
              {displayEmail ? (
                <Typography
                  component="span"
                  sx={{
                    display: "block",
                    fontSize: "0.875rem",
                    color: "#767676",
                    lineHeight: 1.4,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {displayEmail}
                </Typography>
              ) : null}
            </Box>
          </MenuItem>
          <Box sx={menuDividerSx} />
          <MenuItem
            component={Link}
            href={getLocalizedPath("/profile/overview")}
            onClick={() => setProfileMenuAnchor(null)}
            sx={menuItemSx}
          >
            <PersonIcon sx={{ mr: 2, color: "var(--zivo-tone-main)" }} />
            {t("persona.memberGlance")}
          </MenuItem>
          <MenuItem
            component={Link}
            href={getLocalizedPath("/orders")}
            onClick={() => setProfileMenuAnchor(null)}
            sx={menuItemSx}
          >
            <ReceiptLongIcon sx={{ mr: 2, color: "var(--zivo-tone-main)" }} />
            {t("persona.purchaseAdminpanel")}
          </MenuItem>
        </>
      ) : (
        <>
          <MenuItem
            component={Link}
            href={getLocalizedPath(LOGIN_PATH)}
            onClick={() => {
              rememberCurrentPathForLogin();
              setProfileMenuAnchor(null);
            }}
            sx={menuItemSx}
          >
            <AccountCircleIcon sx={{ mr: 2, color: "var(--zivo-tone-main)" }} />
            {t("gate.enterInside")}
          </MenuItem>
          <MenuItem
            component={Link}
            href={getLocalizedPath(LOGIN_SIGN_UP_PATH)}
            onClick={() => {
              rememberCurrentPathForLogin();
              setProfileMenuAnchor(null);
            }}
            sx={menuItemSx}
          >
            <PersonAddAltIcon sx={{ mr: 2, color: "var(--zivo-tone-main)" }} />
            {t("gate.enterAbove")}
          </MenuItem>
          <MenuItem
            component={Link}
            href={getLocalizedPath("/orders")}
            onClick={() => setProfileMenuAnchor(null)}
            sx={menuItemSx}
          >
            <ReceiptLongIcon sx={{ mr: 2, color: "var(--zivo-tone-main)" }} />
            {t("persona.purchaseAdminpanel")}
          </MenuItem>
        </>
      )}
    </Menu>
  );
}
