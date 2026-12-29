"use client";

import { v4 as uuidv4 } from "uuid";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import {
  getReturnReasonOptions,
  type ReturnReason,
} from "@/config/returnReasons";
import ReturnStatusBadge from "@/components/returns/ReturnStatusBadge";
import { useAfterSalesWindowDays } from "@/components/AfterSalesProvider";
import { isReturnWindowOpen } from "@/lib/returns/returnWindow";
import { formatMoney } from "@/utils/money";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import {
  listGen3OrderReturns,
  requestGen3Return,
  type Gen3ReturnDetail,
} from "@/lib/returns/gen3Returns";

export type Gen3ReturnableItem = {
  variant_id: string;
  sku: string;
  quantity: number;
  product_name: Record<string, string>;
  fulfillment_type: "DIGITAL" | "PHYSICAL";
  return_policy: "STANDARD" | "NOT_RETURNABLE";
};

export default function Gen3OrderReturns({
  orderId,
  ownerId,
  windowStart,
  items,
}: {
  orderId: string;
  ownerId: string;
  windowStart: string;
  items: Gen3ReturnableItem[];
}) {
  const t = useTranslations("bill");
  const locale = useLocale();
  const language = localeToLang(locale);
  const windowDays = useAfterSalesWindowDays();
  const router = useRouter();
  const [rows, setRows] = useState<Gen3ReturnDetail[] | null>(null);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<ReturnReason>("DEFECTIVE");
  const [detail, setDetail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const retry = useRef<{ key: string; id: string } | null>(null);
  const withinWindow = isReturnWindowOpen(windowStart, windowDays);

  useEffect(() => {
    let active = true;
    void listGen3OrderReturns(orderId, ownerId)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch(() => {
        if (active) setError(t("sendbacks.missing"));
      });
    return () => {
      active = false;
    };
  }, [orderId, ownerId, t]);

  const reserved = new Map<string, number>();
  for (const row of rows ?? []) {
    if (row.status === "CANCELLED" || row.status === "REJECTED") continue;
    for (const item of row.commerce_return_items) {
      reserved.set(
        item.variant_id,
        (reserved.get(item.variant_id) ?? 0) + item.quantity,
      );
    }
  }
  const available = items
    .filter(
      (item) =>
        item.fulfillment_type === "PHYSICAL" &&
        item.return_policy === "STANDARD",
    )
    .map((item) => ({
      ...item,
      remaining: item.quantity - (reserved.get(item.variant_id) ?? 0),
    }))
    .filter(({ remaining }) => remaining > 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const selection = Object.fromEntries(
      Object.entries(selected).filter(([, qty]) => qty > 0),
    );
    if (!Object.keys(selection).length) {
      setError(t("sendbacks.pickEntries"));
      return;
    }
    const key = JSON.stringify([orderId, selection, reason, detail]);
    if (retry.current?.key !== key) retry.current = { key, id: uuidv4() };
    setBusy(true);
    setError("");
    try {
      const id = await requestGen3Return(
        orderId,
        retry.current.id,
        selection,
        reason,
        detail,
      );
      router.push(`/returns/${id}`);
    } catch {
      setError(t("sendbacks.sendoffMissed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="zivo-purchase-bandsec zivo-sendback-bandsec">
      <h2 className="zivo-bandsec-headingtext">{t("sendbacks.heading")}</h2>
      {rows?.length ? (
        <ul className="zivo-purchase-sendback-roster">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                className="zivo-purchase-sendback-tile"
                href={`/returns/${row.id}`}
              >
                <div className="zivo-purchase-sendback-tile-primaryzone">
                  <div className="zivo-purchase-sendback-tile-num">
                    {row.return_number}
                  </div>
                  <div className="zivo-purchase-sendback-tile-asideinfo">
                    {formatMoney(row.requested_amount, row.currency, locale)}
                  </div>
                </div>
                <div className="zivo-purchase-sendback-tile-acts">
                  <ReturnStatusBadge status={row.status} locale={locale} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {withinWindow && rows && available.length > 0 && (
        <form className="zivo-sendback-form" onSubmit={submit}>
          <p className="zivo-sendback-note">
            {t("sendbacks.freightUnPaidback")}
          </p>
          <div className="zivo-sendback-picks">
            {available.map((item) => (
              <label className="zivo-sendback-pick" key={item.variant_id}>
                <span className="zivo-sendback-pick-facts">
                  <span className="zivo-entryitem-titletext">
                    {resolveLocalizedText(item.product_name, language) ||
                      item.sku}
                  </span>
                  <span className="zivo-entryitem-cost-units">
                    {item.sku} · 0–{item.remaining}
                  </span>
                </span>
                <input
                  className="zivo-sendback-field zivo-sendback-field--units"
                  type="number"
                  min={0}
                  max={item.remaining}
                  step={1}
                  value={selected[item.variant_id] ?? 0}
                  onChange={(event) =>
                    setSelected((old) => ({
                      ...old,
                      [item.variant_id]: Number(event.target.value),
                    }))
                  }
                />
              </label>
            ))}
          </div>
          <label className="zivo-sendback-group">
            <span className="zivo-sendback-caption">
              {t("sendbacks.cause")}
            </span>
            <select
              className="zivo-sendback-field"
              value={reason}
              onChange={(event) =>
                setReason(event.target.value as ReturnReason)
              }
            >
              {getReturnReasonOptions(language).map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="zivo-sendback-group">
            <span className="zivo-sendback-caption">
              {t("sendbacks.causeSpec")}
            </span>
            <textarea
              className="zivo-sendback-field zivo-sendback-field--long"
              maxLength={2000}
              rows={3}
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="zivo-purchase-proceed-tender-ctl zivo-sendback-sendoff-ctl"
          >
            {t(busy ? "sendbacks.sendingoff" : "sendbacks.sendoff")}
          </button>
        </form>
      )}
      {rows && !withinWindow && (
        <p className="zivo-sendback-note">{t("sendbacks.unfitSpanLapsed")}</p>
      )}
      {error && (
        <p className="zivo-sendback-fault" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
