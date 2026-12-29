"use client";

import { useMemo, useState } from "react";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { getSiteDisplayName } from "@/config/siteSettings";
import { useLocale, useTranslations } from "next-intl";
import { Box, Button, IconButton, Tooltip } from "@mui/material";
import ShareIcon from "@mui/icons-material/Share";
import IosShareIcon from "@mui/icons-material/IosShare";
import {
  EmailShareIcon,
  FacebookIcon,
  WhatsAppIcon,
  XIcon,
} from "@/components/common/SocialShareIcons";
import { getReferralShareTargets } from "@/utils/referral";

interface ReferralShareProps {
  link: string;
  title?: string;
  message?: string;
  variant?: "default" | "minimal";
}

const iconButtonBaseSx = {
  width: 44,
  height: 44,
  border: "1px solid transparent",
  transition:
    "transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease",
  boxShadow: "0 2px 8px rgba(61, 53, 48, 0.08)",
  "& svg": { fontSize: "1.35rem" },
  "&:hover": {
    transform: "translateY(-2px)",
    boxShadow: "0 6px 16px rgba(61, 53, 48, 0.12)",
  },
};

const iconButtonVariants = {
  native: {
    ...iconButtonBaseSx,
    color: "#fff",
    backgroundColor: "var(--zivo-tone-main)",
    "&:hover": { backgroundColor: "var(--zivo-tone-highlight)" },
  },
  whatsapp: {
    ...iconButtonBaseSx,
    color: "#fff",
    backgroundColor: "#25D366",
    "&:hover": { backgroundColor: "#1fb855" },
  },
  facebook: {
    ...iconButtonBaseSx,
    color: "#fff",
    backgroundColor: "#1877F2",
    "&:hover": { backgroundColor: "#146fe0" },
  },
  twitter: {
    ...iconButtonBaseSx,
    color: "#fff",
    backgroundColor: "#0f1419",
    "&:hover": { backgroundColor: "#2a2f35" },
  },
  email: {
    ...iconButtonBaseSx,
    color: "#3d3530",
    backgroundColor: "#faf7f2",
    borderColor: "rgba(61, 53, 48, 0.12)",
    "&:hover": { backgroundColor: "#f5ebe0" },
  },
};

export default function ReferralShare({
  link,
  title,
  message,
  variant = "default",
}: ReferralShareProps) {
  const t = useTranslations("frontend");
  const [shared, setShared] = useState(false);
  const siteName = getSiteDisplayName(useSiteSettings(), useLocale());
  const shareTitle = title ?? siteName;
  const shareMessage = message ?? t("persona.passonInviteNote", { siteName });
  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";
  const isMinimal = variant === "minimal";

  const targets = useMemo(
    () => getReferralShareTargets(link, shareMessage),
    [link, shareMessage],
  );

  const openShareWindow = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: shareTitle,
        text: shareMessage,
        url: link,
      });
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Native share failed:", error);
    }
  };

  if (isMinimal) {
    return (
      <Box
        sx={{
          display: "flex",
          gap: 1,
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        {canNativeShare && (
          <Tooltip
            title={
              shared ? t("persona.inviteDuplicated") : t("persona.passonDevice")
            }
          >
            <IconButton
              onClick={handleNativeShare}
              aria-label={t("persona.passonDevice")}
              sx={iconButtonVariants.native}
            >
              <IosShareIcon />
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title="WhatsApp">
          <IconButton
            onClick={() => openShareWindow(targets.whatsapp)}
            aria-label="WhatsApp"
            sx={iconButtonVariants.whatsapp}
          >
            <WhatsAppIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Facebook">
          <IconButton
            onClick={() => openShareWindow(targets.facebook)}
            aria-label="Facebook"
            sx={iconButtonVariants.facebook}
          >
            <FacebookIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="X">
          <IconButton
            onClick={() => openShareWindow(targets.twitter)}
            aria-label="X"
            sx={iconButtonVariants.twitter}
          >
            <XIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title={t("persona.passonThroughwayMail")}>
          <IconButton
            component="a"
            href={targets.email}
            aria-label={t("persona.passonThroughwayMail")}
            sx={iconButtonVariants.email}
          >
            <EmailShareIcon />
          </IconButton>
        </Tooltip>
      </Box>
    );
  }

  return (
    <div className="zivo-inviteflow-passon">
      <p className="zivo-inviteflow-passon-caption">
        {t("persona.passonInvite")}
      </p>
      <div className="zivo-inviteflow-passon-acts">
        {canNativeShare && (
          <Button
            size="small"
            variant="contained"
            startIcon={<ShareIcon />}
            onClick={handleNativeShare}
            className="zivo-inviteflow-passon-ctl zivo-inviteflow-passon-ctl--mainish"
          >
            {shared ? t("persona.inviteDuplicated") : t("persona.passonDevice")}
          </Button>
        )}
        <Button
          size="small"
          variant="outlined"
          startIcon={<WhatsAppIcon />}
          onClick={() => openShareWindow(targets.whatsapp)}
          className="zivo-inviteflow-passon-ctl zivo-inviteflow-passon-ctl--rimline"
        >
          WhatsApp
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<FacebookIcon />}
          onClick={() => openShareWindow(targets.facebook)}
          className="zivo-inviteflow-passon-ctl zivo-inviteflow-passon-ctl--rimline"
        >
          Facebook
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<XIcon />}
          onClick={() => openShareWindow(targets.twitter)}
          className="zivo-inviteflow-passon-ctl zivo-inviteflow-passon-ctl--rimline"
        >
          X
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<EmailShareIcon />}
          href={targets.email}
          className="zivo-inviteflow-passon-ctl zivo-inviteflow-passon-ctl--rimline"
        >
          {t("persona.passonThroughwayMail")}
        </Button>
      </div>
    </div>
  );
}
