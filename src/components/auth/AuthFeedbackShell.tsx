"use client";

import AuthFeedbackCard, {
  type LoginSuccessAction,
} from "@/components/auth/AuthFeedbackCard";
import "@/styles/frontend/default/zivo/components/common/AuthFeedback.css";
import "@/styles/frontend/default/zivo/pages/user/login/Login.css";

export type { LoginSuccessAction };

export function AuthFeedbackStatus({
  variant,
  countdown,
  actionHref,
  onAction,
  loginAction,
}: {
  variant: "login" | "logout";
  countdown: number;
  actionHref: string;
  onAction: () => void;
  loginAction?: LoginSuccessAction;
}) {
  return (
    <div className="zivo-signin-screen zivo-gate-replynote-screen">
      <div className="zivo-signin-holder zivo-gate-replynote-frame">
        <AuthFeedbackCard
          variant={variant}
          countdown={countdown}
          actionHref={actionHref}
          onAction={onAction}
          loginAction={loginAction}
        />
      </div>
    </div>
  );
}
