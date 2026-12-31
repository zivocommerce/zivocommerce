"use client";

import { v4 as uuidv4 } from "uuid";
import { Suspense, useRef, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { TextField } from "@mui/material";
import {
  TurnstileWidget,
  type TurnstileHandle,
} from "@/components/auth/TurnstileWidget";
import {
  TURNSTILE_PUBLIC_CONFIG_KEYS,
  mergeTurnstilePublicConfig,
} from "@/config/turnstile";
import PageHero from "@/components/common/PageHero";
import CheckoutPageSkeleton from "@/components/user/skeleton/CheckoutPageSkeleton";
import CheckoutSteps from "@/components/checkout/CheckoutSteps";
import CheckoutFault, {
  focusFirstCheckoutFault,
} from "@/components/checkout/CheckoutFault";
import type { Gen3ReturnableItem } from "@/components/returns/Gen3OrderReturns";
import OrderItems from "@/components/checkout/OrderItems";
import OrderSummary from "@/components/checkout/OrderSummary";
import CheckoutPaymentStep, {
  paymentStepQuery,
} from "@/components/checkout/CheckoutPaymentStep";
import CheckoutProcessingOverlay from "@/components/checkout/CheckoutProcessingOverlay";
import PaymentMethod from "@/components/checkout/PaymentMethod";
import ShippingMethod from "@/components/checkout/ShippingMethod";
import Gen3DeliveryForm, {
  type CheckoutDraft,
} from "@/components/checkout/Gen3DeliveryForm";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import {
  formatThresholdOffLabel,
  isSiteWideThreshold,
} from "@/lib/pricing/formatPromoLabel";
import {
  resolveBestThresholdDiscount,
  resolveThresholdDisplay,
} from "@/lib/pricing/resolveOrderDiscounts";
import {
  resolveEffectivePrice,
  type PriceJson,
} from "@/lib/pricing/resolveEffectivePrice";
import {
  formatMoney,
  multiplyMoney,
  roundMoney,
  sumMoney,
} from "@/utils/money";
import {
  type Gen3FulfillmentStatus,
  type Gen3Shipment,
} from "@/lib/commerce/gen3OrderStatus";
import { type PickupPointSnapshot } from "@/config/pickup";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import {
  getGen3BrowserClient,
  getGen3User,
} from "@/lib/auth/gen3BrowserClient";
import {
  checkoutGen3CartWithCoupon,
  checkoutGen3Cart,
  checkoutGen3ShippingCart,
  checkoutGen3PickupCart,
  getGen3Order,
  type CheckoutPaymentChoice,
  type Gen3ShippingSelection,
  type Gen3PickupSelection,
} from "@/lib/commerce/gen3Checkout";
import { localizedPath } from "@/i18n/localizedPath";
import { notifyCartUpdated } from "@/utils/cartEvents";
import {
  listCartLineItems,
  removeGuestCartQuantities,
} from "@/services/cartService";
import {
  clearCheckoutItems,
  getCheckoutItems,
  reconcileCheckoutItems,
  type CheckoutItem,
} from "@/utils/checkoutHelper";

import { fetchActivePromotionsClient } from "@/lib/pricing/fetchActivePromotionsClient";
import {
  isPaymentMethodId,
  PAYMENT_CONFIG_KEYS,
  type PaymentMethodId,
} from "@/config/paymentProviders";
import { getOrderReferralCodeFromCookie } from "@/utils/referral";
import { saveAuthRedirectPath } from "@/utils/requireAuth";
import {
  readGuestOrderToken,
  saveGuestOrderToken,
} from "@/lib/checkout/guestOrderAccess";
import type { PromotionRecord } from "@/lib/pricing/resolveEffectivePrice";

import { resolveCouponErrorMessage } from "@/lib/pricing/resolveCouponErrorMessage";

const CHECKOUT_REQUEST = "zivo-settle-req";

type Order = {
  id: string;
  status: "PENDING_PAYMENT" | "PAID" | "CANCELLED" | "EXPIRED";
  currency: string;
  total: number;
  shipping_fee: number;
  threshold_discount: number;
  coupon_discount: number;
  coupon_snapshot: { code: string } | null;
  delivery_method: "DIGITAL" | "SHIPPING" | "PICKUP";
  pickup_point_snapshot: PickupPointSnapshot | null;
  fulfillment_status: Gen3FulfillmentStatus;
  fulfilled_at: string | null;
  commerce_order_items: Gen3ReturnableItem[];
  carrier: string | null;
  tracking_number: string | null;
  commerce_shipments: Gen3Shipment[];
  payment_method: string | null;
};

async function requestIdFor(
  userId: string,
  items: CheckoutItem[],
  couponCode: string,
  fulfillment?: Gen3ShippingSelection | Gen3PickupSelection,
) {
  const selection = Object.fromEntries(
    items.map((item) => [item.variantId, item.quantity]).sort(),
  );
  // The member checkout RPC uses this flag to leave saved cart rows untouched.
  if (items.length === 1 && items[0].id.startsWith("buy-now-")) {
    selection.__buy_now = 1;
  }
  const payload = new TextEncoder().encode(
    JSON.stringify(
      couponCode
        ? [userId, selection, fulfillment ?? null, couponCode]
        : [userId, selection, fulfillment ?? null],
    ),
  );
  const hash = await crypto.subtle.digest("SHA-256", payload);
  const key = Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const stored = JSON.parse(sessionStorage.getItem(CHECKOUT_REQUEST) ?? "null");
  if (stored?.key === key && typeof stored.id === "string")
    return { id: stored.id, selection };
  const id = uuidv4();
  sessionStorage.setItem(CHECKOUT_REQUEST, JSON.stringify({ key, id }));
  return { id, selection };
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<CheckoutPageSkeleton />}>
      <Checkout />
    </Suspense>
  );
}

function Checkout() {
  const locale = useLocale();
  const t = useTranslations("frontend");
  const bill = useTranslations("bill");
  const router = useRouter();
  const search = useSearchParams();
  const { status: authStatus, userId } = useGen3Session();
  const path = localizedPath(locale, "/checkout");
  const orderId = search.get("orderId");
  const [quantityChanged, setQuantityChanged] = useState(false);
  const [items, setItems] = useState<CheckoutItem[] | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [awaitingPayment, setAwaitingPayment] = useState(false);
  const [error, setError] = useState("");
  const [orderMissing, setOrderMissing] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const widget = useRef<TurnstileHandle>(null);
  const [token, setToken] = useState("");
  const [turnstile, setTurnstile] = useState(() =>
    mergeTurnstilePublicConfig({}),
  );
  const [guestCheckout, setGuestCheckout] = useState(false);
  const [paymentsLoaded, setPaymentsLoaded] = useState(false);
  const [methods, setMethods] = useState({
    stripe: false,
    paypal: false,
    mock: false,
    stripeTest: false,
    paypalTest: false,
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("stripe");
  const [promotions, setPromotions] = useState<PromotionRecord[]>([]);
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);
  const [faultAttempt, setFaultAttempt] = useState(0);
  const showFaults = faultAttempt > 0;
  const { currency } = useStoreCommerce();

  useEffect(() => {
    if (orderId) return;
    if (authStatus === "configuring" || authStatus === "unavailable") return;
    let active = true;
    void fetchActivePromotionsClient().then((current) => {
      if (active) setPromotions(current);
    });
    return () => {
      active = false;
    };
  }, [authStatus, orderId]);

  useEffect(() => {
    if (orderId || authStatus === "configuring" || authStatus === "unavailable")
      return;
    let active = true;
    async function loadSelection() {
      setQuantityChanged(false);
      const selected = getCheckoutItems() ?? [];
      if (
        authStatus !== "authenticated" ||
        !selected.length ||
        (selected.length === 1 && selected[0].id.startsWith("buy-now-"))
      ) {
        setItems(selected);
        return;
      }
      setItems(null);
      const cart = await listCartLineItems({ authenticated: true });
      if (!active) return;
      const current = reconcileCheckoutItems(selected, cart);
      if (!current) {
        router.replace(localizedPath(locale, "/cart"));
        return;
      }
      setQuantityChanged(
        current.some(
          (item, index) => item.quantity !== selected[index].quantity,
        ),
      );
      setItems(current);
    }
    void loadSelection().catch(() => {
      if (active) router.replace(localizedPath(locale, "/cart"));
    });
    return () => {
      active = false;
    };
  }, [authStatus, userId, orderId, locale, router]);

  useEffect(() => {
    if (!orderId || !userId || authStatus !== "authenticated") return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setOrder(null);
    setOrderMissing(false);

    async function refresh() {
      try {
        const result = await getGen3Order(
          getGen3BrowserClient(),
          orderId!,
          userId!,
        );
        if (!active) return;
        if (result.error) throw result.error;
        if (!result.data) {
          setOrderMissing(true);
          return;
        }
        const current = result.data as Order;
        setOrder(current);
        setError("");
        if (current.status === "PENDING_PAYMENT")
          timer = setTimeout(refresh, 5_000);
      } catch {
        if (!active) return;
        setError("Could not refresh the order.");
        timer = setTimeout(refresh, 5_000);
      }
    }

    void refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [authStatus, orderId, userId]);

  useEffect(() => {
    if (!orderId || userId || authStatus === "configuring") return;
    const accessToken = readGuestOrderToken(orderId);
    if (!accessToken) {
      setOrderMissing(true);
      return;
    }
    let active = true;
    void getGen3BrowserClient()
      .rpc("read_guest_order", {
        target_id: orderId,
        access_token: accessToken,
      })
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data) {
          setOrderMissing(true);
          return;
        }
        const row = data as {
          id: string;
          status: Order["status"];
          currency: string;
          total: number;
          paymentMethod?: string | null;
        };
        setOrder({
          id: row.id,
          status: row.status,
          currency: row.currency,
          total: Number(row.total),
          shipping_fee: 0,
          threshold_discount: 0,
          coupon_discount: 0,
          coupon_snapshot: null,
          delivery_method: "DIGITAL",
          pickup_point_snapshot: null,
          fulfillment_status: "UNFULFILLED",
          fulfilled_at: null,
          commerce_order_items: [],
          carrier: null,
          tracking_number: null,
          commerce_shipments: [],
          payment_method: row.paymentMethod ?? null,
        });
      });
    return () => {
      active = false;
    };
  }, [authStatus, orderId, userId]);

  const paymentReady =
    paymentsLoaded &&
    ((paymentMethod === "mock" && methods.mock) ||
      (paymentMethod === "stripe" && methods.stripe) ||
      (paymentMethod === "paypal" && methods.paypal));

  function paymentChoice(
    billingAddress?: Record<string, string> | null,
  ): CheckoutPaymentChoice {
    return {
      method: paymentMethod,
      billingAddress: billingAddress ?? null,
    };
  }

  const guestEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim());
  const deliveryReady = Boolean(
    draft &&
    (draft.type === "pickup" ? draft.selection : draft.groups.length > 0),
  );
  const humancheckMissing = turnstile.enabled && !token;

  useEffect(() => {
    if (faultAttempt > 0) focusFirstCheckoutFault();
  }, [faultAttempt]);

  function revealFaults() {
    setError("");
    setFaultAttempt((attempt) => attempt + 1);
  }

  async function placeGuestOrder() {
    if (!items?.length || busy) return;
    const physical = items.some(
      (item) => item.product.fulfillmentType === "PHYSICAL",
    );
    if (
      !paymentReady ||
      !guestEmailValid ||
      humancheckMissing ||
      (physical && !deliveryReady)
    ) {
      revealFaults();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const selected = Object.fromEntries(
        items.map((item) => [item.variantId, item.quantity]),
      );
      const billingAddress =
        draft?.type === "shipping" ? draft.selection.billingAddress : null;
      const choice = paymentChoice(billingAddress);
      const delivery =
        draft?.type === "pickup" && draft.selection
          ? {
              requested_pickup_id: draft.selection.pointId,
              requested_pickup_contact: draft.selection.contact,
            }
          : draft?.type === "shipping"
            ? {
                requested_address: draft.selection.address,
                selected_options: draft.selection.options,
                expected_shipping_fee: draft.selection.fee,
              }
            : {};
      const response = await fetch("/api/gen3/guest-checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token,
          request_id: uuidv4(),
          guest: guestEmail.trim(),
          selected,
          referral_code: getOrderReferralCodeFromCookie() ?? null,
          requested_coupon: couponCode.trim() || null,
          pay_method: choice.method,
          billing_address: choice.billingAddress,
          ...delivery,
        }),
      });
      const result = await response.json();
      if (result.error?.code === "TURNSTILE")
        return setError(bill("settle.humancheckNeeded"));
      if (result.error?.code === "LIMIT")
        return setError(
          bill("settle.anonHoldon", { seconds: result.error.retryAfter }),
        );
      const created = result.data as {
        orderId?: string;
        accessToken?: string;
      } | null;
      if (result.error || !created?.orderId || !created.accessToken) {
        setError(
          result.error?.code === "PT400"
            ? resolveCouponErrorMessage(result.error.message, bill)
            : result.error?.code === "PT409"
              ? "Shipping charges changed. Review the shipping method and try again."
              : "Could not place the guest order.",
        );
        return;
      }
      saveGuestOrderToken(created.orderId, created.accessToken);
      removeGuestCartQuantities(
        items.filter((item) => !item.id.startsWith("buy-now-")),
      );
      notifyCartUpdated({ wipeWaiting: true, reloadRows: true });
      clearCheckoutItems();
      setAwaitingPayment(true);
      router.replace(
        `${path}?${paymentStepQuery(created.orderId, paymentMethod)}`,
      );
    } catch {
      setError("Could not place the guest order.");
    } finally {
      widget.current?.reset();
      setBusy(false);
    }
  }

  async function placeOrder(
    fulfillment?: Gen3ShippingSelection | Gen3PickupSelection,
  ) {
    if (!items?.length || busy) return;
    if (!paymentReady) {
      setError(bill("settle.tenderOffline"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await getGen3User();
      if (!user) throw new Error("Sign-in required");
      const coupon = couponCode.trim().toUpperCase();
      const { id, selection } = await requestIdFor(
        user.id,
        items,
        coupon,
        fulfillment,
      );
      const client = getGen3BrowserClient();
      const payment = paymentChoice(
        fulfillment && "billingAddress" in fulfillment
          ? fulfillment.billingAddress
          : null,
      );
      const result = coupon
        ? await checkoutGen3CartWithCoupon(
            client,
            id,
            selection,
            coupon,
            fulfillment,
            payment,
          )
        : fulfillment
          ? "pointId" in fulfillment
            ? await checkoutGen3PickupCart(
                client,
                id,
                selection,
                fulfillment,
                payment,
              )
            : await checkoutGen3ShippingCart(
                client,
                id,
                selection,
                fulfillment,
                payment,
              )
          : await checkoutGen3Cart(client, id, selection, payment);
      const referral = getOrderReferralCodeFromCookie();
      if (!result.error && typeof result.data === "string" && referral) {
        await client.rpc("attach_checkout_referrer", {
          target_id: result.data,
          referral_code: referral,
        });
      }
      if (result.error || typeof result.data !== "string") {
        setError(
          result.error?.code === "PT400"
            ? resolveCouponErrorMessage(result.error.message, bill)
            : result.error?.code === "22023"
              ? "The selected items changed or are unavailable. Return to your cart and review them."
              : result.error?.code === "PT409"
                ? "Shipping charges changed. Return to the cart and refresh your checkout."
                : result.error?.code === "PT422"
                  ? "The discounted total is below the minimum card payment. Review your cart."
                  : "Could not place the order. Try again to check whether it was saved.",
        );
        return;
      }
      const createdId = result.data;
      clearCheckoutItems();
      sessionStorage.removeItem(CHECKOUT_REQUEST);
      notifyCartUpdated({ wipeWaiting: true, reloadRows: true });
      setAwaitingPayment(true);
      router.replace(`${path}?${paymentStepQuery(createdId, paymentMethod)}`);
    } catch {
      setError(
        "Could not place the order. Try again to check whether it was saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void Promise.resolve(
      getGen3BrowserClient().rpc("read_storefront_config", {
        requested_keys: [
          PAYMENT_CONFIG_KEYS.stripeEnabled,
          PAYMENT_CONFIG_KEYS.stripeMode,
          PAYMENT_CONFIG_KEYS.paypalEnabled,
          PAYMENT_CONFIG_KEYS.paypalMode,
          PAYMENT_CONFIG_KEYS.mockEnabled,
          "checkout.guest.enabled",
          ...TURNSTILE_PUBLIC_CONFIG_KEYS,
        ],
      }),
    )
      .then(({ data }) => {
        const values = (data ?? {}) as Record<string, string>;
        const on = (key: string) => values[key] === "true";
        setTurnstile(mergeTurnstilePublicConfig(values));
        setGuestCheckout(on("checkout.guest.enabled"));
        setMethods({
          stripe: on(PAYMENT_CONFIG_KEYS.stripeEnabled),
          paypal: on(PAYMENT_CONFIG_KEYS.paypalEnabled),
          mock: on(PAYMENT_CONFIG_KEYS.mockEnabled),
          stripeTest: values[PAYMENT_CONFIG_KEYS.stripeMode] !== "live",
          paypalTest: values[PAYMENT_CONFIG_KEYS.paypalMode] !== "live",
        });
      })
      .finally(() => setPaymentsLoaded(true));
  }, []);

  const needsShipping = items?.some(
    (item) => item.product.fulfillmentType === "PHYSICAL",
  );
  const lineSubtotals = useMemo(() => {
    if (!items?.length) return [];
    return items.map((item) => {
      const price = resolveEffectivePrice({
        productSlug: item.productSlug,
        price: item.variant.price as PriceJson,
        variantId: item.variantId,
        currency,
        promotions,
      }).effectivePrice;
      return {
        productSlug: item.productSlug,
        subtotal: multiplyMoney(Number(price), item.quantity),
      };
    });
  }, [currency, items, promotions]);
  const subtotal = useMemo(
    () => sumMoney(...lineSubtotals.map((line) => line.subtotal)),
    [lineSubtotals],
  );
  const thresholdDiscount = useMemo(
    () =>
      resolveBestThresholdDiscount({
        subtotal,
        lines: lineSubtotals,
        promotions,
      }).amount,
    [lineSubtotals, promotions, subtotal],
  );
  const thresholdDisplay = useMemo(() => {
    const hint = resolveThresholdDisplay({
      subtotal,
      lines: lineSubtotals,
      promotions,
    });
    if (!hint) return null;
    const promotion = hint.promotion;
    return {
      type: hint.type,
      siteWide: isSiteWideThreshold(promotion),
      minOrder: promotion.minOrderAmount ?? 0,
      offLabel: formatThresholdOffLabel(promotion, (amount) =>
        formatMoney(amount, currency, locale),
      ),
      amount: hint.amount,
      gap: hint.gap,
    };
  }, [currency, lineSubtotals, locale, promotions, subtotal]);
  const discountedSubtotal = roundMoney(
    Math.max(0, subtotal - thresholdDiscount),
  );
  const shippingFee = draft?.type === "shipping" ? draft.selection.fee : 0;
  const payableTotal = roundMoney(discountedSubtotal + shippingFee);
  const itemCount = items?.reduce((count, item) => count + item.quantity, 0);

  function submitCheckout() {
    if (busy) return;
    if (!paymentReady || (needsShipping && !deliveryReady)) {
      revealFaults();
      return;
    }
    if (!needsShipping || !draft?.selection) {
      void placeOrder();
      return;
    }
    void placeOrder(draft.selection);
  }

  const methodInUrl = isPaymentMethodId(search.get("method"));
  const storedMethod = isPaymentMethodId(order?.payment_method)
    ? order.payment_method
    : null;

  useEffect(() => {
    if (!orderId) return;
    const orderPath = localizedPath(
      locale,
      readGuestOrderToken(orderId)
        ? `/orders/guest/${orderId}`
        : `/orders/${orderId}`,
    );
    if (search.get("paid") || orderMissing) {
      router.replace(orderPath);
      return;
    }
    const onPaymentStep = search.get("step") === "payment";
    if (onPaymentStep && methodInUrl) return;
    if (!order) return;
    if (order.status !== "PENDING_PAYMENT") {
      router.replace(orderPath);
      return;
    }
    if (storedMethod) {
      router.replace(`${path}?${paymentStepQuery(order.id, storedMethod)}`);
      return;
    }
    router.replace(orderPath);
  }, [
    locale,
    methodInUrl,
    order,
    orderId,
    orderMissing,
    path,
    router,
    search,
    storedMethod,
  ]);

  const paymentStep = search.get("step") === "payment" && Boolean(orderId);
  const resolvedMethod = methodInUrl ? search.get("method") : storedMethod;
  const placingOrder = (busy || awaitingPayment) && !paymentStep;

  return (
    <div
      className={
        paymentStep
          ? "zivo-settle-screen zivo-settle-screen--tendering"
          : "zivo-settle-screen"
      }
    >
      <PageHero
        title={
          paymentStep ? bill("settle.tenderStageHeading") : t("settle.heading")
        }
      />
      <div
        className={
          paymentStep
            ? "zivo-settle-holder zivo-settle-holder--tendering"
            : "zivo-settle-holder"
        }
      >
        {paymentStep && isPaymentMethodId(resolvedMethod) ? (
          <>
            <CheckoutSteps current="payment" />
            <CheckoutPaymentStep
              orderId={orderId!}
              locale={locale}
              method={resolvedMethod}
              methods={paymentsLoaded ? methods : undefined}
              order={
                order
                  ? {
                      status: order.status,
                      currency: order.currency,
                      total: order.total,
                    }
                  : null
              }
            />
          </>
        ) : orderId ? (
          <CheckoutPageSkeleton />
        ) : null}
        {!paymentStep &&
          !orderId &&
          (authStatus === "configuring" ||
            (authStatus === "authenticated" && items === null)) && (
            <CheckoutPageSkeleton />
          )}
        {!paymentStep && !orderId && authStatus === "unavailable" && (
          <p role="status">{t("gate.visitReloadMissed")}</p>
        )}
        {!paymentStep &&
          !orderId &&
          authStatus === "unauthenticated" &&
          !order && (
            <section className="zivo-settle-bandsec">
              <div className="zivo-settle-visitorish-enter">
                <div className="zivo-settle-visitorish-enter__text">
                  <p className="zivo-settle-visitorish-enter__headingtext">
                    {bill("settle.anonHoldMember")}
                  </p>
                  <p className="zivo-settle-visitorish-enter__cue">
                    {bill("settle.anonEnterInsideCue")}
                  </p>
                </div>
                <a
                  className="zivo-settle-visitorish-enter__ctl"
                  href={localizedPath(locale, "/login")}
                  onClick={() =>
                    saveAuthRedirectPath(
                      window.location.pathname + window.location.search,
                    )
                  }
                >
                  {bill("settle.anonEnterInside")}
                </a>
              </div>
              {guestCheckout && items?.length ? (
                <div className="zivo-settle-matter">
                  <div className="zivo-settle-west">
                    <OrderItems items={items} promotions={promotions} />
                    <div className="zivo-settle-bandsec">
                      <div className="zivo-persona-sheetform-slot">
                        <label
                          className="zivo-persona-sheetform-caption zivo-persona-sheetform-caption-needed"
                          htmlFor="zivo-visitorish-mail"
                        >
                          {bill("settle.anonMail")}
                        </label>
                        <TextField
                          id="zivo-visitorish-mail"
                          type="email"
                          required
                          fullWidth
                          size="small"
                          error={showFaults && !guestEmailValid}
                          helperText={
                            showFaults && !guestEmailValid
                              ? guestEmail.trim()
                                ? bill("settle.anonMailNeeded")
                                : t("persona.slotNeeded")
                              : bill("settle.anonReachCue")
                          }
                          value={guestEmail}
                          onChange={(event) =>
                            setGuestEmail(event.target.value)
                          }
                        />
                      </div>
                    </div>
                    {needsShipping ? (
                      <Gen3DeliveryForm
                        items={items}
                        userId={null}
                        showFaults={showFaults}
                        onDraft={setDraft}
                      />
                    ) : null}
                  </div>
                  <div className="zivo-settle-east">
                    <PaymentMethod
                      method={paymentMethod}
                      onMethodChange={setPaymentMethod}
                      mockEnabled={methods.mock}
                      stripeEnabled={methods.stripe}
                      paypalEnabled={methods.paypal}
                      stripeTest={methods.stripeTest}
                      paypalTest={methods.paypalTest}
                      showFaults={showFaults}
                      showTestHint={
                        methods.mock ||
                        (methods.stripe && methods.stripeTest) ||
                        (methods.paypal && methods.paypalTest)
                      }
                    />
                    {draft?.type === "shipping" && draft.groups.length > 0 ? (
                      <ShippingMethod
                        groups={draft.groups}
                        onSelect={draft.selectOption}
                      />
                    ) : null}
                    {turnstile.enabled && turnstile.siteKey ? (
                      <TurnstileWidget
                        ref={widget}
                        siteKey={turnstile.siteKey}
                        onToken={setToken}
                      />
                    ) : null}
                    {humancheckMissing && (showFaults || !turnstile.siteKey) ? (
                      <CheckoutFault>
                        {bill("settle.humancheckNeeded")}
                      </CheckoutFault>
                    ) : null}
                    <OrderSummary
                      subtotal={subtotal}
                      itemCount={itemCount}
                      shipping={shippingFee}
                      thresholdDiscount={thresholdDiscount}
                      couponDiscount={0}
                      orderDiscount={thresholdDiscount}
                      total={payableTotal}
                      thresholdDisplay={thresholdDisplay}
                      couponCode={couponCode}
                      onCouponCodeChange={setCouponCode}
                      onApplyCoupon={() => undefined}
                      placeOrderDisabled={busy}
                      onPlaceOrder={() => void placeGuestOrder()}
                    />
                  </div>
                </div>
              ) : items && !items.length && !placingOrder ? (
                <>
                  <p>{t("bag.vacant")}</p>
                  <a
                    className="zivo-settle-vacant-bag"
                    href={localizedPath(locale, "/cart")}
                  >
                    {bill("bag.lookatBag")}
                  </a>
                </>
              ) : null}
            </section>
          )}
        {!paymentStep &&
          !orderId &&
          (authStatus === "authenticated" || order) &&
          (items?.length ? (
            <>
              <CheckoutSteps current="details" />
              {quantityChanged && (
                <p role="alert" className="zivo-settle-locus-span-fault">
                  {bill("settle.quantityChanged")}
                </p>
              )}
              <div className="zivo-settle-matter">
                <div className="zivo-settle-west">
                  <OrderItems items={items} promotions={promotions} />
                  {needsShipping ? (
                    <Gen3DeliveryForm
                      key={userId}
                      items={items}
                      userId={userId}
                      showFaults={showFaults}
                      onDraft={setDraft}
                    />
                  ) : null}
                </div>
                <div className="zivo-settle-east">
                  <PaymentMethod
                    method={paymentMethod}
                    onMethodChange={setPaymentMethod}
                    mockEnabled={methods.mock}
                    stripeEnabled={methods.stripe}
                    paypalEnabled={methods.paypal}
                    stripeTest={methods.stripeTest}
                    paypalTest={methods.paypalTest}
                    showFaults={showFaults}
                    showTestHint={
                      methods.mock ||
                      (methods.stripe && methods.stripeTest) ||
                      (methods.paypal && methods.paypalTest)
                    }
                  />
                  {draft?.type === "shipping" && draft.groups.length > 0 ? (
                    <ShippingMethod
                      groups={draft.groups}
                      onSelect={draft.selectOption}
                    />
                  ) : null}
                  <OrderSummary
                    subtotal={subtotal}
                    itemCount={itemCount}
                    shipping={shippingFee}
                    thresholdDiscount={thresholdDiscount}
                    couponDiscount={0}
                    orderDiscount={thresholdDiscount}
                    total={payableTotal}
                    thresholdDisplay={thresholdDisplay}
                    couponCode={couponCode}
                    onCouponCodeChange={setCouponCode}
                    onApplyCoupon={() => undefined}
                    placeOrderDisabled={busy}
                    onPlaceOrder={submitCheckout}
                  />
                </div>
              </div>
            </>
          ) : (
            items &&
            !placingOrder && (
              <section className="zivo-settle-bandsec">
                <p>{t("bag.vacant")}</p>
                <a
                  className="zivo-settle-vacant-bag"
                  href={localizedPath(locale, "/cart")}
                >
                  {bill("bag.lookatBag")}
                </a>
              </section>
            )
          ))}
        {placingOrder ? <CheckoutProcessingOverlay /> : null}
        {error && (
          <p className="zivo-settle-locus-span-fault" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
