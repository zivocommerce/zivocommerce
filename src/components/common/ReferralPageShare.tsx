"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Box } from "@mui/material";
import ReferralShare from "@/components/profile/ReferralShare";
import { useUserReferralCode } from "@/hooks/useUserReferralCode";
import { useReferralCopyEnhancer } from "@/hooks/useReferralCopyEnhancer";
import { buildPageShareLink } from "@/utils/referral";

interface ReferralPageShareProps {
  className?: string;
  message?: string;
  title?: string;
}

function getCleanPageUrl(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete("ref");
  return url.toString();
}

export default function ReferralPageShare({
  className,
  message,
  title,
}: ReferralPageShareProps) {
  const t = useTranslations("frontend");
  const pathname = usePathname();
  const referralCode = useUserReferralCode();
  // Always start empty so SSR HTML matches the first client render; set URL after mount.
  const [shareLink, setShareLink] = useState("");

  useReferralCopyEnhancer(referralCode);

  useEffect(() => {
    setShareLink(buildPageShareLink(getCleanPageUrl(), referralCode));
  }, [referralCode, pathname]);

  if (!shareLink) {
    return <Box className={className} sx={{ minHeight: 44 }} aria-hidden />;
  }

  return (
    <Box className={className}>
      <ReferralShare
        link={shareLink}
        title={title}
        message={message ?? t("passonScreen.note")}
        variant="minimal"
      />
    </Box>
  );
}
