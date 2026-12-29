"use client";

import { StoreTime } from "@/components/StoreTime";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import PageHero from "@/components/common/PageHero";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { useLoginRedirect } from "@/hooks/useLoginRedirect";
import {
  getGen3Return,
  updateGen3Return,
  type Gen3ReturnDetail,
} from "@/lib/returns/gen3Returns";
import { getReturnReasonLabel } from "@/config/returnReasons";
import ReturnStatusBadge from "@/components/returns/ReturnStatusBadge";
import { useAfterSalesEnabled } from "@/components/AfterSalesProvider";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import { formatMoney } from "@/utils/money";

export default function ReturnDetailPage() {
  const t = useTranslations("bill");
  const frontend = useTranslations("frontend");
  const locale = useLocale();
  const language = localeToLang(locale);
  const afterSalesEnabled = useAfterSalesEnabled();
  const { id } = useParams<{ id: string }>();
  const { status, userId } = useGen3Session();
  useLoginRedirect(status, afterSalesEnabled);
  const [entry, setEntry] = useState<Gen3ReturnDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setEntry(null);
    setError("");
    if (!afterSalesEnabled || status !== "authenticated" || !userId) return;
    let active = true;
    setLoading(true);
    void getGen3Return(id, userId)
      .then((data) => {
        if (active) setEntry(data);
      })
      .catch(() => {
        if (active) setError(t("sendbacks.missing"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [afterSalesEnabled, status, userId, id, t]);

  async function cancel() {
    if (busy || !userId || !window.confirm(t("sendbacks.dismissAffirm")))
      return;
    setBusy(true);
    setError("");
    try {
      await updateGen3Return(id, "CANCEL");
      setEntry(await getGen3Return(id, userId));
    } catch {
      setError(t("sendbacks.dismissMissed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="zivo-purchase-specsheet-screen">
      <PageHero title={t("sendbacks.spec")} />
      <div className="zivo-purchase-specsheet-holder">
        {!afterSalesEnabled ? (
          <p className="zivo-sendback-note">{t("sendbacks.closed")}</p>
        ) : (
          <>
            {status === "unavailable" && (
              <p className="zivo-sendback-fault" role="alert">
                {frontend("gate.visitReloadMissed")}
              </p>
            )}
            {(status === "configuring" || status === "unauthenticated") && (
              <p className="zivo-waitingload">
                {frontend("purchases.waiting")}
              </p>
            )}
            {status === "authenticated" &&
              (loading ? (
                <p className="zivo-waitingload">
                  {frontend("purchases.waiting")}
                </p>
              ) : !entry ? (
                !error && (
                  <p className="zivo-sendback-note">{t("sendbacks.missing")}</p>
                )
              ) : (
                <>
                  <Link
                    href={`/orders/${entry.order_id}`}
                    className="zivo-prior-ctl"
                  >
                    ← {t("purchases.purchaseSpec")}
                  </Link>
                  {entry.status === "AWAITING_RETURN" && (
                    <div className="zivo-purchase-waiting-tender-pennant">
                      <div className="zivo-purchase-waiting-tender-wording">
                        <strong>{t("sendbacks.locusHeading")}</strong>
                        <span>{t("sendbacks.locusCue")}</span>
                      </div>
                      <Link
                        href="/profile/helpdesk"
                        className="zivo-purchase-proceed-tender-ctl zivo-sendback-helpdesk-ctl"
                      >
                        {t("sendbacks.helpdesk")}
                      </Link>
                    </div>
                  )}
                  <div className="zivo-purchase-specsheet-matter">
                    <div className="zivo-purchase-west">
                      <section className="zivo-purchase-bandsec">
                        <h2 className="zivo-bandsec-headingtext">
                          {t("sendbacks.spec")}
                        </h2>
                        <div className="zivo-purchase-facts-gridtable zivo-sendback-facts">
                          <div className="zivo-purchase-facts-rank">
                            <span className="zivo-purchase-facts-caption">
                              {t("sendbacks.sendbackSerial")}
                            </span>
                            <span className="zivo-purchase-facts-datum">
                              {entry.return_number}
                            </span>
                          </div>
                          {entry.order?.order_number ? (
                            <div className="zivo-purchase-facts-rank">
                              <span className="zivo-purchase-facts-caption">
                                {t("purchases.purchaseSerial")}
                              </span>
                              <span className="zivo-purchase-facts-datum">
                                {entry.order.order_number}
                              </span>
                            </div>
                          ) : null}
                          <div className="zivo-purchase-facts-rank">
                            <span className="zivo-purchase-facts-caption">
                              {t("sendbacks.phase")}
                            </span>
                            <span className="zivo-purchase-facts-datum">
                              <ReturnStatusBadge
                                status={entry.status}
                                locale={locale}
                              />
                            </span>
                          </div>
                          <div className="zivo-purchase-facts-rank">
                            <span className="zivo-purchase-facts-caption">
                              {t("sendbacks.cause")}
                            </span>
                            <span className="zivo-purchase-facts-datum">
                              {getReturnReasonLabel(entry.reason, language)}
                            </span>
                          </div>
                          {entry.detail ? (
                            <div className="zivo-purchase-facts-rank">
                              <span className="zivo-purchase-facts-caption">
                                {t("sendbacks.causeSpec")}
                              </span>
                              <span className="zivo-purchase-facts-datum">
                                {entry.detail}
                              </span>
                            </div>
                          ) : null}
                        </div>
                        <ul className="zivo-sendback-lines">
                          {entry.commerce_return_items.map((item) => (
                            <li
                              key={item.variant_id}
                              className="zivo-sendback-line"
                            >
                              <div className="zivo-entryitem-facts-lane">
                                <div className="zivo-entryitem-titletext">
                                  {resolveLocalizedText(
                                    item.product_name,
                                    language,
                                  ) || item.sku}
                                </div>
                                <div className="zivo-entryitem-cost-units">
                                  {item.sku} × {item.quantity}
                                </div>
                              </div>
                              <div className="zivo-entryitem-grand-lane">
                                {formatMoney(
                                  item.amount,
                                  entry.currency,
                                  locale,
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                        <div className="zivo-sendback-entries-recap">
                          <div className="zivo-recap-rank zivo-recap-rank--stress">
                            <span>{t("sendbacks.entriesLinesum")}</span>
                            <span>
                              {formatMoney(
                                entry.requested_amount,
                                entry.currency,
                                locale,
                              )}
                            </span>
                          </div>
                        </div>
                      </section>
                    </div>
                    <div className="zivo-purchase-east">
                      <section className="zivo-purchase-bandsec">
                        <h2 className="zivo-bandsec-headingtext">
                          {t("sendbacks.history")}
                        </h2>
                        <ol className="zivo-sendback-phase-log">
                          {entry.commerce_return_events.map((event) => (
                            <li key={event.id} className="zivo-sendback-event">
                              <div className="zivo-sendback-phase-ingress">
                                <ReturnStatusBadge
                                  status={event.status}
                                  locale={locale}
                                />
                                <span className="zivo-sendback-phase-clock">
                                  <StoreTime value={event.created_at} />
                                </span>
                              </div>
                              {event.note ? (
                                <p className="zivo-sendback-note">
                                  {event.note}
                                </p>
                              ) : null}
                            </li>
                          ))}
                        </ol>
                        {(entry.status === "PENDING" ||
                          entry.status === "AWAITING_RETURN") && (
                          <button
                            type="button"
                            className="zivo-sendback-dismiss-ctl"
                            disabled={busy}
                            onClick={cancel}
                          >
                            {t("sendbacks.dismiss")}
                          </button>
                        )}
                      </section>
                    </div>
                  </div>
                </>
              ))}
            {error && (
              <p className="zivo-sendback-fault" role="alert">
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
