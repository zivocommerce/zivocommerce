"use client";

import { Typography, Card, CardContent, Box } from "@mui/material";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import MailOutlineOutlinedIcon from "@mui/icons-material/MailOutlineOutlined";
import ChatBubbleOutlineOutlinedIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import { useTranslations } from "next-intl";
import NotificationBadge from "@/components/common/NotificationBadge";

interface AccountOverviewProps {
  email: string | null;
  onTabChange?: (tab: string) => void;
  unreadSupportCount?: number;
  unreadNotificationCount?: number;
}

export default function AccountOverview({
  email,
  onTabChange,
  unreadSupportCount = 0,
  unreadNotificationCount = 0,
}: AccountOverviewProps) {
  const t = useTranslations("frontend");

  return (
    <div className="zivo-persona-matter">
      <Typography
        variant="h5"
        gutterBottom
        className="zivo-persona-bandsec-headingtext"
      >
        {t("persona.memberGlance")}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {t("persona.helloNote")}
      </Typography>
      <Typography variant="body1" sx={{ mb: 2 }}>
        {t("persona.mail")}: {email}
      </Typography>

      <Typography
        variant="h6"
        gutterBottom
        className="zivo-persona-bandsec-subhead"
        sx={{ mt: 4, mb: 2 }}
      >
        {t("persona.quickjump")}
      </Typography>
      <Box className="zivo-hotkey-tiles">
        <Card
          className="zivo-hotkey-tile"
          onClick={() => onTabChange?.("purchases")}
        >
          <CardContent className="zivo-hotkey-tile-matter">
            <Box className="zivo-hotkey-glyphicon">
              <ReceiptLongOutlinedIcon className="zivo-hotkey-glyphicon-artwork" />
            </Box>
            <Box className="zivo-hotkey-wording">
              <Typography variant="h6" className="zivo-hotkey-tile-headingtext">
                {t("persona.purchaseLog")}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                className="zivo-hotkey-blurb"
              >
                {t("persona.purchaseLogBlurb")}
              </Typography>
            </Box>
          </CardContent>
        </Card>
        <Card
          className="zivo-hotkey-tile"
          onClick={() => onTabChange?.("addresses")}
        >
          <CardContent className="zivo-hotkey-tile-matter">
            <Box className="zivo-hotkey-glyphicon">
              <HomeOutlinedIcon className="zivo-hotkey-glyphicon-artwork" />
            </Box>
            <Box className="zivo-hotkey-wording">
              <Typography variant="h6" className="zivo-hotkey-tile-headingtext">
                {t("persona.loci")}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                className="zivo-hotkey-blurb"
              >
                {t("persona.lociBlurb")}
              </Typography>
            </Box>
          </CardContent>
        </Card>
        <Card
          className="zivo-hotkey-tile"
          onClick={() => onTabChange?.("coupons")}
        >
          <CardContent className="zivo-hotkey-tile-matter">
            <Box className="zivo-hotkey-glyphicon">
              <LocalOfferOutlinedIcon className="zivo-hotkey-glyphicon-artwork" />
            </Box>
            <Box className="zivo-hotkey-wording">
              <Typography variant="h6" className="zivo-hotkey-tile-headingtext">
                {t("persona.voucherAdminpanel")}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                className="zivo-hotkey-blurb"
              >
                {t("persona.voucherAdminpanelBlurb")}
              </Typography>
            </Box>
          </CardContent>
        </Card>
        <Card
          className="zivo-hotkey-tile"
          onClick={() => onTabChange?.("messages")}
        >
          <CardContent className="zivo-hotkey-tile-matter">
            <Box className="zivo-hotkey-glyphicon">
              <MailOutlineOutlinedIcon className="zivo-hotkey-glyphicon-artwork" />
              <NotificationBadge count={unreadNotificationCount} />
            </Box>
            <Box className="zivo-hotkey-wording">
              <Typography variant="h6" className="zivo-hotkey-tile-headingtext">
                {t("persona.noteHub")}
              </Typography>
              <Typography
                variant="body2"
                color={unreadNotificationCount > 0 ? "error" : "text.secondary"}
                className="zivo-hotkey-blurb"
              >
                {unreadNotificationCount > 0
                  ? t("pings.unseenTally", {
                      count: unreadNotificationCount,
                    })
                  : t("persona.noteHubCue")}
              </Typography>
            </Box>
          </CardContent>
        </Card>
        <Card
          className="zivo-hotkey-tile"
          onClick={() => onTabChange?.("helpdesk")}
        >
          <CardContent className="zivo-hotkey-tile-matter">
            <Box className="zivo-hotkey-glyphicon">
              <ChatBubbleOutlineOutlinedIcon className="zivo-hotkey-glyphicon-artwork" />
              <NotificationBadge count={unreadSupportCount} />
            </Box>
            <Box className="zivo-hotkey-wording">
              <Typography variant="h6" className="zivo-hotkey-tile-headingtext">
                {t("persona.helpdeskAdminpanel")}
              </Typography>
              <Typography
                variant="body2"
                color={unreadSupportCount > 0 ? "error" : "text.secondary"}
                className="zivo-hotkey-blurb"
              >
                {unreadSupportCount > 0
                  ? t("helpdesk.unseenAnswers", { count: unreadSupportCount })
                  : t("persona.helpdeskAdminpanelCue")}
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </div>
  );
}
