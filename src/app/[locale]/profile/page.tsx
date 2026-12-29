"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";
import AccountOverview from "@/components/profile/AccountOverview";
import AddressManagement from "@/components/profile/AddressManagement";
import OrderManagement from "@/components/profile/OrderManagement";
import AccountManagement from "@/components/profile/AccountManagement";
import ReferralManagement from "@/components/profile/ReferralManagement";
import CouponManagement from "@/components/profile/CouponManagement";
import SupportManagement from "@/components/profile/SupportManagement";
import NotificationManagement from "@/components/profile/NotificationManagement";
import NotificationBadge from "@/components/common/NotificationBadge";
import ProfilePageSkeleton from "@/components/user/skeleton/ProfilePageSkeleton";
import { useRouter } from "@/i18n/routing";
import { useUnreadSupportTickets } from "@/hooks/useUnreadSupportTickets";
import { useUnreadNotifications } from "@/hooks/useUnreadNotifications";
import PageHero from "@/components/common/PageHero";
import type { SvgIconComponent } from "@mui/icons-material";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import SupportAgentOutlinedIcon from "@mui/icons-material/SupportAgentOutlined";
import CardGiftcardOutlinedIcon from "@mui/icons-material/CardGiftcardOutlined";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import MailOutlineOutlinedIcon from "@mui/icons-material/MailOutlineOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import { fetchReferralProgramAccess } from "@/utils/userGroups";

type TabType =
  | "overview"
  | "addresses"
  | "purchases"
  | "coupons"
  | "messages"
  | "helpdesk"
  | "referral"
  | "account";

export default function ProfilePage() {
  const t = useTranslations("frontend");
  const { status: authStatus, userId, email } = useGen3Session();
  const router = useRouter();
  const params = useParams();
  const tabParam = params?.tab as string | undefined;
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [canAccessReferral, setCanAccessReferral] = useState(false);
  const [checkingReferralAccess, setCheckingReferralAccess] = useState(true);
  const { unreadCount } = useUnreadSupportTickets(userId);
  const { unreadCount: unreadNotificationCount } =
    useUnreadNotifications(userId);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace("/");
    }
  }, [authStatus, router]);

  const isPageLoading =
    authStatus === "configuring" ||
    (authStatus === "authenticated" && checkingReferralAccess);

  useEffect(() => {
    if (isPageLoading) {
      startNavigationProgress({ hold: true });
      return;
    }
    if (authStatus === "authenticated") {
      completeNavigationProgress();
    }
  }, [isPageLoading, authStatus]);

  useEffect(() => {
    if (authStatus !== "authenticated") {
      setCanAccessReferral(false);
      setCheckingReferralAccess(authStatus === "configuring");
      return;
    }

    let active = true;
    const refresh = async () => {
      const allowed = await fetchReferralProgramAccess().catch(() => false);
      if (active) {
        setCanAccessReferral(allowed);
        setCheckingReferralAccess(false);
      }
    };
    setCheckingReferralAccess(true);
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
    };
  }, [authStatus, userId]);

  const allowedTabs = useMemo(() => {
    const tabs: TabType[] = [
      "overview",
      "addresses",
      "purchases",
      "coupons",
      "helpdesk",
    ];
    if (canAccessReferral) tabs.push("referral");
    tabs.push("messages", "account");
    return tabs;
  }, [canAccessReferral]);

  useEffect(() => {
    if (checkingReferralAccess) return;

    if (tabParam && allowedTabs.includes(tabParam as TabType)) {
      setActiveTab(tabParam as TabType);
      return;
    }

    if (tabParam === "referral" && !canAccessReferral) {
      setActiveTab("overview");
    }
  }, [tabParam, allowedTabs, canAccessReferral, checkingReferralAccess]);

  const handleTabChange = useCallback(
    (tab: TabType) => {
      if (tab === activeTab) return;
      startNavigationProgress();
      setActiveTab(tab);
      router.push(tab === "overview" ? "/profile" : `/profile/${tab}`);
    },
    [activeTab, router],
  );

  const tabs: {
    key: TabType;
    labelKey: string;
    icon: SvgIconComponent;
    component: React.ReactNode;
  }[] = [
    {
      key: "overview" as TabType,
      labelKey: "memberGlance",
      icon: DashboardOutlinedIcon,
      component: (
        <AccountOverview
          email={email}
          onTabChange={(tab) => handleTabChange(tab as TabType)}
          unreadSupportCount={unreadCount}
          unreadNotificationCount={unreadNotificationCount}
        />
      ),
    },
    {
      key: "addresses" as TabType,
      labelKey: "locusAdminpanel",
      icon: PlaceOutlinedIcon,
      component: userId ? (
        <AddressManagement key={userId} userId={userId} />
      ) : null,
    },
    {
      key: "purchases" as TabType,
      labelKey: "purchaseAdminpanel",
      icon: Inventory2OutlinedIcon,
      component: userId ? (
        <OrderManagement key={userId} userId={userId} />
      ) : null,
    },
    {
      key: "coupons" as TabType,
      labelKey: "voucherAdminpanel",
      icon: LocalOfferOutlinedIcon,
      component: <CouponManagement />,
    },
    {
      key: "helpdesk" as TabType,
      labelKey: "helpdeskAdminpanel",
      icon: SupportAgentOutlinedIcon,
      component: userId ? (
        <SupportManagement key={userId} userId={userId} />
      ) : null,
    },
    ...(canAccessReferral
      ? [
          {
            key: "referral" as TabType,
            labelKey: "inviteAdminpanel",
            icon: CardGiftcardOutlinedIcon,
            component: <ReferralManagement />,
          },
        ]
      : []),
    {
      key: "messages" as TabType,
      labelKey: "noteHub",
      icon: MailOutlineOutlinedIcon,
      component: userId ? (
        <NotificationManagement key={userId} userId={userId} />
      ) : null,
    },
    {
      key: "account" as TabType,
      labelKey: "memberAdminpanel",
      icon: SettingsOutlinedIcon,
      component: userId ? (
        <AccountManagement key={userId} userId={userId} />
      ) : null,
    },
  ];

  const active = tabs.find((tab) => tab.key === activeTab) ?? tabs[0] ?? null;

  if (authStatus === "unauthenticated") {
    return null;
  }

  if (authStatus === "unavailable") {
    return <p role="alert">{t("shared.fault")}</p>;
  }

  if (isPageLoading || !active) {
    return (
      <div className="zivo-persona-screen">
        <PageHero title={t("persona.heading")} />
        <div className="zivo-persona-insidepart">
          <ProfilePageSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="zivo-persona-screen">
      <PageHero title={t("persona.heading")} />
      <div className="zivo-persona-insidepart">
        <div className="zivo-persona-holder">
          <div className="zivo-persona-siderail">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                className={`zivo-persona-panetab ${activeTab === tab.key ? "zivo-lit" : ""}`}
                onClick={() => handleTabChange(tab.key)}
              >
                <span className="zivo-panetab-glyphicon" aria-hidden="true">
                  <tab.icon />
                </span>
                {t(`persona.${tab.labelKey}` as any)}
                {tab.key === "messages" && (
                  <NotificationBadge
                    count={unreadNotificationCount}
                    className="zivo-persona-panetab-chipmark"
                  />
                )}
                {tab.key === "helpdesk" && (
                  <NotificationBadge
                    count={unreadCount}
                    className="zivo-persona-panetab-chipmark"
                  />
                )}
              </button>
            ))}
          </div>
          <div className="zivo-persona-primaryzone">{active.component}</div>
        </div>
      </div>
    </div>
  );
}
