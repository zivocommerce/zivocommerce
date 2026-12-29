"use client";

import { Box, Typography } from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import SearchIcon from "@mui/icons-material/Search";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { getSiteDisplayName } from "@/config/siteSettings";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

interface NavigationTopBarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  handleSearch: () => void;
}

export function NavSearch({
  searchQuery,
  setSearchQuery,
  handleSearch,
}: NavigationTopBarProps) {
  const t = useTranslations("frontend");
  const [searchOpen, setSearchOpen] = useState(false);

  return searchOpen ? (
    <Box className="zivo-headrail-pillmark">
      <Box
        component="button"
        type="button"
        aria-label={t("shared.find")}
        onClick={() => {
          handleSearch();
          setSearchOpen(false);
        }}
        sx={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          p: 0,
          m: 0,
          border: "none",
          background: "none",
          color: "inherit",
          cursor: "pointer",
          lineHeight: 0,
        }}
      >
        <SearchIcon sx={{ fontSize: 14, flexShrink: 0 }} />
      </Box>
      <input
        autoFocus
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleSearch();
            setSearchOpen(false);
          }
          if (e.key === "Escape") setSearchOpen(false);
        }}
        onBlur={() => {
          if (!searchQuery.trim()) setSearchOpen(false);
        }}
        style={{
          background: "transparent",
          border: "none",
          outline: "none",
          color: "inherit",
          fontSize: "12px",
          width: "140px",
          padding: 0,
        }}
      />
    </Box>
  ) : (
    <button
      type="button"
      className="zivo-headrail-pillmark"
      onClick={() => setSearchOpen(true)}
    >
      <SearchIcon sx={{ fontSize: 14, flexShrink: 0 }} />
      <span>{t("shared.find")}</span>
    </button>
  );
}

export default function NavigationTopBar() {
  const t = useTranslations("frontend");
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const siteSettings = useSiteSettings();
  const siteName = getSiteDisplayName(siteSettings, locale);

  const notice = siteSettings.hasCustomTagline
    ? t("mast.helloAlongByline", {
        site: siteName,
        tagline: siteSettings.tagline,
      })
    : t("mast.hello", { site: siteName });

  const assurances = [
    {
      icon: <PlaceOutlinedIcon sx={{ fontSize: 14 }} />,
      label: t("mast.highlightFreight"),
    },
    {
      icon: <VerifiedUserOutlinedIcon sx={{ fontSize: 14 }} />,
      label: t("mast.highlightTender"),
    },
  ];

  return (
    <Box
      className="zivo-guidance-head-rail"
      sx={{
        position: "relative",
        top: 0,
        minHeight: "40px",
        height: "auto",
        display: "flex",
        alignItems: "center",
        overflow: "visible",
        boxSizing: "border-box",
        zIndex: 1200,
        minWidth: "320px",
      }}
    >
      <Box
        sx={{
          maxWidth: "var(--zivo-holder-peak)",
          width: "100%",
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: { xs: 1.5, md: 3 },
        }}
      >
        <Box
          sx={{
            display: { xs: "none", md: "flex" },
            alignItems: "center",
            gap: 0.5,
            color: "#d4c4a8",
            minWidth: 0,
          }}
        >
          <InfoOutlinedIcon sx={{ fontSize: 14 }} />
          <Typography
            sx={{ fontSize: "13px", color: "inherit", lineHeight: 1 }}
          >
            {notice}
          </Typography>
        </Box>

        <Box
          sx={{
            display: { xs: "none", md: "flex" },
            alignItems: "center",
            gap: 0,
            flexShrink: 0,
          }}
        >
          {assurances.map((item, index) => (
            <Box
              key={item.label}
              sx={{ display: "flex", alignItems: "center" }}
            >
              {index > 0 && (
                <Box
                  component="span"
                  sx={{ mx: 1.5, color: "#555", fontSize: "13px" }}
                >
                  |
                </Box>
              )}
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.5,
                  color: "#d4c4a8",
                  fontSize: "13px",
                }}
              >
                {item.icon}
                <Typography
                  sx={{ fontSize: "13px", color: "inherit", lineHeight: 1 }}
                >
                  {item.label}
                </Typography>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
