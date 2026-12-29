"use client";

import { Link } from "@/i18n/routing";
import { Box, IconButton, Tooltip, Badge } from "@mui/material";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useCartBadgeCount } from "@/hooks/useCartBadgeCount";
import LanguageSwitcher from "../../common/LanguageSwitcher";
interface NavIconsProps {
  authStatus: string;
  getLocalizedPath: (path: string) => string;
  cartOpen: boolean;
  onOpenCart: () => void;
  setProfileMenuAnchor: (anchor: HTMLElement | null) => void;
  hideLanguageSwitcher?: boolean;
}

const paths = {
  wishlist: "M12 21 3.5 12.5C-2 6.5 6.5 -1 12 6 17.5 -1 26 6.5 20.5 12.5Z",
  bag: "M4 7H20L21 22H3L4 7ZM8 9V5a4 4 0 1 1 8 0V9",
  account: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
};

function HeaderIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export default function NavIcons({
  authStatus,
  getLocalizedPath,
  cartOpen,
  onOpenCart,
  setProfileMenuAnchor,
  hideLanguageSwitcher = false,
}: NavIconsProps) {
  const t = useTranslations("frontend");
  const cartCount = useCartBadgeCount(authStatus);
  const [badgeReady, setBadgeReady] = useState(false);
  useEffect(() => setBadgeReady(true), []);
  return (
    <Box
      className="zivo-header-actions"
      sx={{
        display: "flex",
        gap: { xs: 0, md: "5px" },
        alignItems: "center",
        minWidth: 0,
      }}
    >
      {!hideLanguageSwitcher && (
        <Box sx={{ display: { xs: "none", md: "block" } }}>
          <LanguageSwitcher />
        </Box>
      )}
      <Tooltip title={t("mast.savelist")}>
        <IconButton
          component={Link}
          href={getLocalizedPath("/wishlist")}
          className="zivo-guide-savelist-glyphicon"
          aria-label={t("mast.savelist")}
        >
          <HeaderIcon name="wishlist" />
        </IconButton>
      </Tooltip>
      <Tooltip title={t("mast.bag")}>
        <IconButton
          type="button"
          className="zivo-guide-bag-ctl"
          aria-label={t("mast.bag")}
          aria-haspopup="dialog"
          aria-expanded={cartOpen}
          aria-controls="zivo-bag-glance-slideout"
          onClick={onOpenCart}
        >
          <Badge
            badgeContent={badgeReady ? cartCount : 0}
            invisible={!badgeReady || cartCount < 1}
          >
            <HeaderIcon name="bag" />
          </Badge>
        </IconButton>
      </Tooltip>
      <Tooltip title={t("mast.persona")}>
        <IconButton
          aria-label={t("mast.persona")}
          aria-haspopup="menu"
          onClick={(event) => setProfileMenuAnchor(event.currentTarget)}
          className="zivo-guide-member-glyphicon"
        >
          <HeaderIcon name="account" />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
