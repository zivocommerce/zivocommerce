"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { startNavigationProgress } from "@/utils/navigationProgress";

export type AuthFeedbackVariant = "login" | "logout";
export type LoginSuccessAction = "continue" | "persona";

interface AuthFeedbackCardProps {
  variant: AuthFeedbackVariant;
  countdown: number;
  actionHref: string;
  onAction: () => void;
  loginAction?: LoginSuccessAction;
}

export default function AuthFeedbackCard({
  variant,
  countdown,
  actionHref,
  onAction,
  loginAction = "persona",
}: AuthFeedbackCardProps) {
  const t = useTranslations("frontend");
  const isLogin = variant === "login";

  const loginActionKey =
    loginAction === "continue"
      ? "gate.signinOkActProceed"
      : "gate.signinOkActPersona";

  const loginMessageKey =
    loginAction === "continue"
      ? "gate.signinOkNoteSendback"
      : "gate.signinOkNotePersona";

  return (
    <div className="zivo-gate-replynote__tile" role="status">
      <p className="zivo-gate-replynote__kickerline">
        {isLogin ? t("gate.signinOkKicker") : t("gate.signoutOkKicker")}
      </p>
      <h2 className="zivo-gate-replynote__headingtext">
        {isLogin ? t("gate.signinOkHeading") : t("gate.signoutOkHeading")}
      </h2>
      <p className="zivo-gate-replynote__note">
        {isLogin
          ? t(loginMessageKey, { seconds: countdown })
          : t("gate.signoutOkNote", { seconds: countdown })}
      </p>
      <Link
        href={actionHref}
        className="zivo-gate-replynote__ctl"
        onClick={() => {
          startNavigationProgress();
          onAction();
        }}
      >
        {isLogin ? t(loginActionKey) : t("gate.signoutOkAct")}
      </Link>
    </div>
  );
}
