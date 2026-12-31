import { Suspense } from "react";
import type { Metadata } from "next";
import CatalogPageFallback from "@/components/user/skeleton/CatalogPageFallback";
import LoginFormSkeleton from "@/components/user/skeleton/LoginFormSkeleton";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import "@/styles/frontend/default/zivo/pages/user/login/Login.css";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <CatalogPageFallback
          pageClass="zivo-signin-screen"
          containerClass="zivo-signin-holder"
        >
          <LoginFormSkeleton />
        </CatalogPageFallback>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
