"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@mui/material";
import { loadStripe, type StripeEmbeddedCheckout } from "@stripe/stripe-js";
import Loading from "@/components/common/Loading";
import {
  gen3PaymentRequest,
  paymentOrderBody,
} from "@/lib/commerce/gen3PaymentClient";

export default function StripePaymentPanel({ orderId }: { orderId: string }) {
  const t = useTranslations("bill");
  const mountRef = useRef<HTMLDivElement | null>(null);
  const checkoutRef = useRef<StripeEmbeddedCheckout | null>(null);
  const [mode, setMode] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function mount() {
      setLoading(true);
      setError("");
      try {
        const session = await gen3PaymentRequest(
          "/api/gen3/payments/stripe/checkout",
          paymentOrderBody(orderId),
        );
        if (cancelled) return;
        if (!session.clientSecret || !session.publishableKey) {
          throw new Error("Could not start payment.");
        }
        setMode(session.mode ?? "");
        const stripe = await loadStripe(session.publishableKey);
        if (!stripe || cancelled) return;
        const checkout = await stripe.createEmbeddedCheckoutPage({
          fetchClientSecret: async () => session.clientSecret as string,
        });
        if (cancelled) {
          checkout.destroy();
          return;
        }
        checkoutRef.current = checkout;
        if (mountRef.current) checkout.mount(mountRef.current);
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : String(caught));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void mount();
    return () => {
      cancelled = true;
      checkoutRef.current?.destroy();
      checkoutRef.current = null;
    };
  }, [orderId]);

  return (
    <div className="zivo-settle-bandsec">
      <h2 className="zivo-bandsec-headingtext">
        {t("settle.tenderCardnetHeading")}
      </h2>
      {mode === "test" ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t("settle.tenderCardnetTrialPennant")}
        </Alert>
      ) : null}
      {error ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : (
        <p className="zivo-tendering-owed-sum">
          {t("settle.tenderCardnetInlaidCue")}
        </p>
      )}
      {loading ? <Loading variant="inline" /> : null}
      <div
        ref={mountRef}
        id="stripe-embedded-checkout"
        style={{ minHeight: loading ? 0 : 420 }}
      />
    </div>
  );
}
