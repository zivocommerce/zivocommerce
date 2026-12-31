"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import {
  promotionSlugFromName,
  validPromotionSlug,
} from "@/lib/admin/promotionSlug";
import { storeInputDate, toDatetimeLocal } from "@/lib/admin/datetimeLocal";
import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { storefrontLocaleFromPathname } from "@/i18n/localizedPath";
import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";
import { useState, useEffect, useCallback } from "react";
import {
  Box,
  TextField,
  Button,
  Alert,
  Switch,
  FormControlLabel,
} from "@mui/material";
import { useLocale, useTranslations } from "next-intl";
import {
  getAdminPromotion,
  saveAdminPromotion,
} from "@/lib/admin/gen3Promotions";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import { useItemPromotions } from "@/components/admin/product/VariantDiscount";
import CampaignProducts, {
  validRule,
  type CampaignProduct,
  type Rules,
} from "@/components/admin/product/CampaignProducts";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import { resolveLocalizedText, resolveLocalizedRecord } from "@/i18n/locales";
import {
  getAdminTaxonomyOptions,
  listAdminProductIndex,
  loadAdminVariantPrices,
} from "@/lib/admin/gen3Products";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { parsePromotionName } from "@/lib/pricing/resolveEffectivePrice";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

type FlashMessage = { text: string; severity: "success" | "error" } | null;

function parseJsonField(value: unknown): Record<string, string> {
  return parsePromotionName(value);
}

export default function ItemPromotionForm() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const promotionId = params?.id as string | undefined;
  const { currency } = useStoreCommerce();
  const { rows: campaigns } = useItemPromotions();
  const [original, setOriginal] = useState("");
  const stale = Boolean(
    promotionId &&
    original &&
    campaigns &&
    JSON.stringify(campaigns.find((row) => row.id === promotionId)) !==
      original,
  );
  const [permanent, setPermanent] = useState(false);
  const [savedRules, setSavedRules] = useState<Rules>({});
  const [rules, setRules] = useState<Rules>({});
  const [isDefault, setDefault] = useState(false);
  const [products, setProducts] = useState<CampaignProduct[]>([]);
  const locale = useLocale();
  const [manualSlug, setSlug] = useState<string | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [priority, setPriority] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<FlashMessage>(null);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const [savedDraft, setSavedDraft] = useState<string | null>(null);
  const slug = manualSlug ?? promotionSlugFromName(names.en ?? "");
  const draft = JSON.stringify({
    slug,
    names: Object.entries(names)
      .filter(([, value]) => value.trim())
      .sort(),
    startDate,
    endDate: permanent ? "" : endDate,
    permanent,
    priority,
    isActive,
    rules: Object.keys(rules)
      .sort()
      .map((id) => [id, rules[id].discountType, rules[id].discountValue]),
  });
  useEffect(() => {
    if (loaded && savedDraft === null) setSavedDraft(draft);
  }, [loaded, savedDraft, draft]);
  const dirty = savedDraft !== null && savedDraft !== draft;
  const leaveMessage = t("marketing.leaveUnsaved");
  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    const follow = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (
        !link ||
        link.target === "_blank" ||
        link.hasAttribute("download") ||
        link.origin !== location.origin ||
        (link.pathname === location.pathname && link.search === location.search)
      )
        return;
      if (!window.confirm(leaveMessage)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", follow, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", follow, true);
    };
  }, [dirty, leaveMessage]);

  const loadProductOptions = useCallback(async () => {
    const [rows, brands, categories] = await Promise.all([
      listAdminProductIndex(),
      getAdminTaxonomyOptions("catalog_brands"),
      getAdminTaxonomyOptions("catalog_categories"),
    ]);
    const labels = (items: typeof brands) =>
      new Map(
        items.map((item) => [
          item.slug,
          resolveLocalizedText(item.name, locale) || item.slug,
        ]),
      );
    const brandNames = labels(brands),
      categoryNames = labels(categories);
    const variants = await loadAdminVariantPrices(rows.map((p) => p.slug));
    return rows.map((p) => {
      const label = resolveLocalizedText(p.name, locale) || p.slug;
      return {
        slug: p.slug,
        brand: p.brandSlug ? (brandNames.get(p.brandSlug) ?? p.brandSlug) : "",
        category: p.categorySlug
          ? (categoryNames.get(p.categorySlug) ?? p.categorySlug)
          : "",
        label,
        image: getCachedCdnImageUrl(p.imageKeys?.[0], label, {
          size: { width: 104, height: 104 },
        }),
        variants: (variants.get(p.slug) ?? []).map((v) => ({
          ...v,
          name:
            v.variantName?.trim() ||
            Object.values(resolveLocalizedRecord(v.attributes, locale))
              .filter(Boolean)
              .join(" / ") ||
            v.sku,
          price: Number(v.price),
        })),
      };
    });
  }, [locale]);
  const loadPromotion = useCallback(async () => {
    try {
      const [options, data] = await Promise.all([
        loadProductOptions(),
        promotionId ? getAdminPromotion(promotionId) : null,
      ]);
      setProducts(options);

      if (!promotionId) {
        setStartDate(toDatetimeLocal(new Date().toISOString()));
        setLoaded(true);
        return;
      }
      if (!data || data.promotionType !== "ITEM_PERCENTAGE") {
        setMessage({
          text: t("marketing.promotionNotFound"),
          severity: "error",
        });
        return;
      }

      setOriginal(JSON.stringify(data));
      setNames(parseJsonField(data.name));
      setSlug(data.slug ?? "");
      setStartDate(toDatetimeLocal(data.startDate));
      setPermanent(data.endDate.startsWith("9999-"));
      setEndDate(
        data.endDate.startsWith("9999-") ? "" : toDatetimeLocal(data.endDate),
      );
      setDefault(data.discountType === "VARIANT_RULES");
      const initial: Rules = { ...data.variantRules };
      for (const product of options) {
        const key = "product:" + product.slug;
        if (!initial[key] || !product.variants.length) continue;
        for (const variant of product.variants)
          initial[variant.id] ??= initial[key];
        delete initial[key];
      }
      setRules(initial);
      setSavedRules(initial);
      setProducts(
        [...options].sort(
          (a, b) =>
            Number(data.productSlugs.includes(b.slug)) -
            Number(data.productSlugs.includes(a.slug)),
        ),
      );
      setPriority(data.priority ?? 0);
      setIsActive(data.isActive ?? true);

      setLoaded(true);
    } catch (error) {
      console.error("Failed to load promotion:", error);
      setMessage({ text: t("common.loadFailed"), severity: "error" });
    } finally {
      setLoading(false);
    }
  }, [loadProductOptions, promotionId, t]);

  useEffect(() => {
    loadPromotion();
  }, [loadPromotion]);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      void loadProductOptions()
        .then((options) => {
          if (cancelled) return;
          setProducts((previous) => {
            const order = new Map(previous.map((p, i) => [p.slug, i]));
            return options.sort(
              (a, b) =>
                (order.get(a.slug) ?? Infinity) -
                (order.get(b.slug) ?? Infinity),
            );
          });
        })
        .catch(() => {
          if (!cancelled)
            setMessage({ text: t("common.loadFailed"), severity: "error" });
        });
    };
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refresh);
    };
  }, [loadProductOptions, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stale || !loaded || message?.severity === "success") return;
    if (
      !validPromotionSlug(slug, isDefault) ||
      campaigns?.some((row) => row.id !== promotionId && row.slug === slug)
    ) {
      setMessage({ severity: "error", text: t("marketing.invalidSlug") });
      return;
    }
    const missing: string[] = [];
    if (!names[getPrimaryContentLanguage()]?.trim()) {
      missing.push(
        t("common.primaryLanguageField", {
          field: t("marketing.campaignName"),
          language: getPrimaryLanguageName(),
        }),
      );
    }
    if (!startDate) missing.push(t("dateRange.startTime"));
    if (!permanent && !endDate) missing.push(t("dateRange.endTime"));
    const selected = products.filter((p) =>
      p.variants.some((v) => rules[v.id]),
    );
    const ids = selected.flatMap((p) =>
      p.variants.filter((v) => rules[v.id]).map((v) => v.id),
    );
    if (!selected.length && !isDefault)
      missing.push(t("marketing.participatingProducts"));
    const known = new Set(ids);
    if (Object.keys(rules).some((k) => !known.has(k))) {
      setMessage({
        text: t("marketing.unavailableTargets"),
        severity: "error",
      });
      return;
    }
    if (
      selected.some((p) =>
        p.variants.some(
          (v) => rules[v.id] && !validRule(rules[v.id], [v.price]),
        ),
      )
    ) {
      setMessage({ text: t("marketing.invalidOffer"), severity: "error" });
      return;
    }
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }
    if (!permanent && storeInputDate(startDate) >= storeInputDate(endDate)) {
      setMessage({ text: t("marketing.endAfterStart"), severity: "error" });
      return;
    }

    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      if (
        promotionId &&
        JSON.stringify(await getAdminPromotion(promotionId)) !== original
      ) {
        setLoaded(false);
        setMessage({ text: t("marketing.staleCampaign"), severity: "error" });
        return;
      }
      const nameData = Object.fromEntries(
        Object.entries(names).filter(([, v]) => v.trim()),
      );

      await saveAdminPromotion({
        id: promotionId,
        slug,
        name: JSON.stringify(nameData),
        promotionType: "ITEM_PERCENTAGE",
        startDate: storeInputDate(startDate).toISOString(),
        endDate: permanent
          ? "9999-12-31T23:59:59.000Z"
          : storeInputDate(endDate).toISOString(),
        productSlugs: selected.map((p) => p.slug),
        discountType: isDefault ? "VARIANT_RULES" : "ITEM_RULES",
        variantRules: rules,
        variantIds: ids,
        discountValue: 0,
        priority,
        isActive,
      });

      setSavedDraft(draft);
      setSavedRules(rules);
      await revalidateStorefront("promotions");
      setMessage({
        text: t(
          promotionId
            ? "marketing.savePromotionSuccess"
            : "marketing.createPromotionSuccess",
        ),
        severity: "success",
      });
    } catch (error) {
      console.error("Failed to update promotion:", error);
      setMessage({
        text: t(
          (error as { code?: string })?.code === "23505"
            ? "marketing.invalidSlug"
            : "marketing.saveFailedRetry",
        ),
        severity: "error",
      });
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  if (loading) {
    return (
      <AdminPage maxWidth="lg">
        <AdminLoading />
      </AdminPage>
    );
  }

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader
        title={t(
          promotionId ? "marketing.editPromotion" : "marketing.newPromotion",
        )}
      />
      {missingFieldsDialog}
      {stale && !saving && message?.severity !== "success" && (
        <Alert
          severity="warning"
          action={
            <Button onClick={() => window.location.reload()}>
              {t("common.refresh")}
            </Button>
          }
        >
          {t("marketing.staleCampaign")}
        </Alert>
      )}
      <AdminSuccessDialog
        open={message?.severity === "success"}
        message={message?.text ?? ""}
        onConfirm={() => {
          const nextLocale = storefrontLocaleFromPathname(
            window.location.pathname,
          );
          router.push(adminHref(nextLocale, "/admin/promotions"));
        }}
      />
      <>
        {message?.severity === "error" ? (
          <AdminErrorDialog
            message={message.text}
            onClose={() => setMessage(null)}
          />
        ) : null}

        <Box
          component="form"
          className="admin-form"
          noValidate
          onSubmit={handleSubmit}
        >
          <AdminFormSection title={t("products.basicInfoSection")}>
            <LocalizedTextField
              languages={contentLanguages}
              label={t("marketing.campaignName")}
              values={names}
              onChange={setNames}
              requiredLang={getPrimaryContentLanguage()}
            />

            <TextField
              required
              fullWidth
              label="Slug"
              value={slug}
              slotProps={{ input: { readOnly: isDefault } }}
              onChange={(e) => setSlug(e.target.value)}
              error={!!slug && !validPromotionSlug(slug, isDefault)}
              helperText={
                slug && !validPromotionSlug(slug, isDefault)
                  ? t("marketing.invalidSlug")
                  : "/promotions/" + slug
              }
            />
            {promotionId && original && JSON.parse(original).slug !== slug && (
              <Alert severity="warning">{t("marketing.slugWarning")}</Alert>
            )}
            <FormControlLabel
              control={
                <Switch
                  checked={permanent}
                  onChange={(e) => setPermanent(e.target.checked)}
                />
              }
              label={t("marketing.permanent")}
            />
            <Box sx={{ display: "flex", gap: 2 }}>
              <TextField
                label={t("dateRange.startTime")}
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
              />
              {!permanent && (
                <TextField
                  label={t("dateRange.endTime")}
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              )}
            </Box>

            <TextField
              label={t("marketing.priority")}
              type="number"
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
              fullWidth
            />

            <FormControlLabel
              control={
                <Switch
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
              }
              label={t("common.enabled")}
            />
          </AdminFormSection>
          <AdminFormSection title={t("marketing.participatingProducts")}>
            <CampaignProducts
              products={products}
              rules={rules}
              savedRules={savedRules}
              currency={currency}
              campaigns={campaigns ?? []}
              campaignId={promotionId}
              onChange={setRules}
            />
            <Box
              sx={{
                display: "flex",
                gap: 2,
                alignItems: "center",
                flexWrap: "wrap",
                position: "sticky",
                bottom: 0,
                bgcolor: "background.paper",
                py: 1,
                zIndex: 3,
              }}
            >
              <Button
                type="submit"
                variant="contained"
                disabled={
                  stale || !loaded || saving || message?.severity === "success"
                }
              >
                {saving ? t("common.saving") : t("common.save")}
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  if (dirty && !window.confirm(leaveMessage)) return;
                  const locale = storefrontLocaleFromPathname(
                    window.location.pathname,
                  );
                  router.push(adminHref(locale, "/admin/promotions"));
                }}
              >
                {t("common.cancel")}
              </Button>
              {dirty && (
                <Box role="status" sx={{ color: "warning.dark", fontSize: 14 }}>
                  {t("marketing.unsavedDraft")}
                </Box>
              )}
            </Box>
          </AdminFormSection>
        </Box>
      </>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
