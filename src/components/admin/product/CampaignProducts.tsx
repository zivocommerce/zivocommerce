"use client";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { useState } from "react";
import {
  Avatar,
  IconButton,
  Tooltip,
  Box,
  Button,
  Checkbox,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { resolveLocalizedText } from "@/i18n/locales";
import { resolvePromotionScheduleStatus } from "@/lib/kit/promotionSchedule";
import { useLocale, useTranslations } from "next-intl";
import {
  computePromotionPrice,
  resolveEffectivePrice,
  type VariantRule,
  type PromotionRecord,
} from "@/lib/kit/resolveEffectivePrice";
import { formatMoney } from "@/utils/money";

export type CampaignProduct = {
  slug: string;
  label: string;
  image?: string;
  brand: string;
  category: string;
  variants: {
    id: string;
    sku: string;
    name: string;
    stock: number;
    price: number;
  }[];
};
export type Rules = Record<string, VariantRule>;
const empty: VariantRule = { discountType: "PERCENTAGE", discountValue: 0 };
export function validRule(rule: VariantRule, prices: number[]) {
  const value = rule.discountValue;
  return (
    prices.length > 0 &&
    Number.isFinite(value) &&
    value > 0 &&
    Number(value.toFixed(2)) === value &&
    prices.every((price) => {
      const final = computePromotionPrice(price, rule);
      return final !== null && final > 0 && final < price;
    })
  );
}

function RuleFields({
  rule,
  prices,
  currency,
  onChange,
}: {
  rule: VariantRule;
  prices: number[];
  currency: string;
  onChange: (r: VariantRule) => void;
}) {
  const t = useTranslations("admin");
  const valid = validRule(rule, prices);

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: "center", width: "100%", minWidth: 0 }}
    >
      <TextField
        select
        size="small"
        value={rule.discountType}
        slotProps={{
          select: { inputProps: { "aria-label": t("marketing.discount") } },
        }}
        sx={{ flex: 1, minWidth: 0 }}
        onChange={(e) =>
          onChange({
            discountType: e.target.value as VariantRule["discountType"],
            discountValue: 0,
          })
        }
      >
        <MenuItem value="PERCENTAGE">{t("marketing.discountPercent")}</MenuItem>
        <MenuItem value="FIXED_AMOUNT">{t("marketing.reduceBy")}</MenuItem>
        <MenuItem value="FIXED_PRICE">{t("marketing.offerPrice")}</MenuItem>
      </TextField>
      <TextField
        size="small"
        type="number"
        sx={{ width: 118 }}
        value={rule.discountValue || ""}
        error={!valid}
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                {rule.discountType === "PERCENTAGE" ? "%" : currency}
              </InputAdornment>
            ),
          },
          htmlInput: {
            "aria-label":
              rule.discountType === "PERCENTAGE"
                ? t("marketing.discountPercent")
                : currency,
            min: 0.01,
            step: 0.01,
          },
        }}
        onChange={(e) =>
          onChange({ ...rule, discountValue: Number(e.target.value) })
        }
      />
    </Stack>
  );
}

export default function CampaignProducts({
  products,
  rules,
  savedRules,
  onChange,
  currency,
  campaigns,
  campaignId,
}: {
  products: CampaignProduct[];
  rules: Rules;
  savedRules: Rules;
  onChange: (rules: Rules) => void;
  currency: string;
  campaigns: PromotionRecord[];
  campaignId?: string;
}) {
  const t = useTranslations("admin");
  const money = (amount: number) =>
    formatMoney(amount, currency).replace(/^USD \$/, "$");
  const initial = {
    search: "",
    brand: "",
    category: "",
    stock: "",
    participation: "",
  };
  const locale = useLocale();
  const [filters, updateFilters] = useState(initial);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [batch, setBatch] = useState<VariantRule>(empty);
  const setFilters = (value: typeof initial) => {
    updateFilters(value);
    setBatch(empty);
    setChecked(new Set());
  };
  const changed =
    Object.keys(rules).length !== Object.keys(savedRules).length ||
    Object.entries(rules).some(
      ([id, r]) =>
        savedRules[id]?.discountType !== r.discountType ||
        savedRules[id]?.discountValue !== r.discountValue,
    );
  const query = filters.search.trim().toLowerCase();
  const matches = (value: string) => value.toLowerCase().includes(query);
  const shown = products.flatMap((p) => {
    if (
      (filters.brand && p.brand !== filters.brand) ||
      (filters.category && p.category !== filters.category)
    )
      return [];
    const variants = p.variants.filter(
      (v) =>
        (matches(p.label) ||
          matches(p.slug) ||
          matches(v.name) ||
          matches(v.sku)) &&
        (!filters.stock || (filters.stock === "in") === v.stock > 0) &&
        (!filters.participation ||
          (filters.participation === "yes") === Boolean(rules[v.id])),
    );
    return variants.length ? [{ ...p, variants }] : [];
  });
  const visible = shown.flatMap((p) => p.variants);
  const selected = visible.filter((v) => checked.has(v.id));
  const applyBatch = (offer?: VariantRule) => {
    if (
      !selected.length ||
      (offer &&
        !validRule(
          offer,
          selected.map((v) => v.price),
        ))
    )
      return;
    const next = { ...rules };
    for (const v of selected) {
      if (offer) next[v.id] = { ...offer };
      else delete next[v.id];
    }
    onChange(next);
    setChecked(new Set());
    setBatch(empty);
  };
  const liveDot = (
    <Box
      component="span"
      role="img"
      aria-label={t("marketing.livePrice")}
      title={t("marketing.livePrice")}
      sx={{
        display: "inline-block",
        width: 7,
        height: 7,
        borderRadius: "50%",
        flexShrink: 0,
        bgcolor: "success.main",
        alignSelf: "center",
      }}
    />
  );
  const now = new Date();
  const others = campaigns.filter((c) => {
    const status = resolvePromotionScheduleStatus(c, now);
    return (
      (!campaignId || c.id !== campaignId) &&
      c.promotionType !== "ORDER_THRESHOLD" &&
      (status === "ongoing" || status === "scheduled")
    );
  });
  const options = (key: "brand" | "category") =>
    [...new Set(products.map((p) => p[key]).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b))
      .map((value) => [value, value]);
  const filter = (
    key: keyof typeof initial,
    label: string,
    items: string[][],
  ) => (
    <TextField
      select
      size="small"
      label={label}
      value={filters[key] || "__all"}
      onChange={(e) =>
        setFilters({
          ...filters,
          [key]: e.target.value === "__all" ? "" : e.target.value,
        })
      }
    >
      <MenuItem value="__all">{t("common.all")}</MenuItem>
      {items.map(([value, text]) => (
        <MenuItem key={value} value={value}>
          {text}
        </MenuItem>
      ))}
    </TextField>
  );
  return (
    <Stack spacing={1.5}>
      <Box
        sx={{
          display: "grid",
          alignItems: "end",
          gap: 1,
          gridTemplateColumns: {
            xs: "repeat(2,minmax(0,1fr))",
            sm: "repeat(3,minmax(0,1fr))",
            lg: "minmax(150px,1.65fr) repeat(4,minmax(95px,1fr)) auto",
          },
        }}
      >
        <TextField
          size="small"
          label={t("common.search")}
          placeholder={t("marketing.skuSearch")}
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        {filter("brand", t("products.brand"), options("brand"))}
        {filter("category", t("products.category"), options("category"))}
        {filter("stock", t("products.stock"), [
          ["in", t("marketing.stockAvailable")],
          ["out", t("marketing.stockEmpty")],
        ])}
        {filter("participation", t("marketing.participation"), [
          ["yes", t("marketing.included")],
          ["no", t("marketing.excluded")],
        ])}
        <Button
          type="button"
          variant="outlined"
          size="small"
          disabled={
            !Object.values(filters).some(Boolean) &&
            !checked.size &&
            !batch.discountValue
          }
          onClick={() => setFilters(initial)}
        >
          {t("marketing.resetSkuFilters")}
        </Button>
      </Box>
      <Stack
        direction="row"
        sx={{
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
          py: 1,
          px: 1.5,
          bgcolor: "var(--admin-surface-muted)",
          borderRadius: "var(--admin-radius-sm)",
        }}
      >
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {t("marketing.bulkCount", { count: selected.length })}
        </Typography>
        <Button
          type="button"
          size="small"
          disabled={!changed}
          onClick={() => {
            if (!window.confirm(t("marketing.restoreOffersConfirm"))) return;
            setFilters(initial);
            onChange({ ...savedRules });
          }}
        >
          {t("marketing.restoreOffers")}
        </Button>
        {selected.length > 0 && (
          <>
            <Box
              sx={{ width: 298, maxWidth: "100%" }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
                  e.preventDefault();
                  applyBatch(batch);
                }
              }}
            >
              <RuleFields
                rule={batch}
                prices={selected.map((v) => v.price)}
                currency={currency}
                onChange={setBatch}
              />
            </Box>
            <Button
              type="button"
              size="small"
              variant="contained"
              disabled={
                !validRule(
                  batch,
                  selected.map((v) => v.price),
                )
              }
              onClick={() => applyBatch(batch)}
            >
              {t("marketing.applySelected")}
            </Button>
            <Button
              type="button"
              size="small"
              color="error"
              disabled={!selected.some((v) => rules[v.id])}
              onClick={() => applyBatch()}
            >
              {t("marketing.removeSelected")}
            </Button>
            <Button
              type="button"
              size="small"
              onClick={() => setChecked(new Set())}
            >
              {t("marketing.clearSelection")}
            </Button>
            {batch.discountValue !== 0 &&
              !validRule(
                batch,
                selected.map((v) => v.price),
              ) && (
                <Typography variant="caption" color="error">
                  {t("marketing.invalidOffer")}
                </Typography>
              )}
          </>
        )}
      </Stack>
      <TableContainer
        sx={{
          maxHeight: "62vh",
          border: "1px solid var(--admin-border)",
          borderRadius: "var(--admin-radius-sm)",
        }}
      >
        <Table
          stickyHeader
          size="small"
          sx={{ minWidth: 992, tableLayout: "fixed" }}
        >
          <TableHead>
            <TableRow>
              <TableCell padding="none" align="center" sx={{ width: 56 }}>
                <Checkbox
                  size="small"
                  disabled={!visible.length}
                  checked={
                    !!visible.length && selected.length === visible.length
                  }
                  indeterminate={
                    selected.length > 0 && selected.length < visible.length
                  }
                  slotProps={{
                    input: { "aria-label": t("marketing.selectFiltered") },
                  }}
                  onChange={(e) =>
                    setChecked(
                      new Set(e.target.checked ? visible.map((v) => v.id) : []),
                    )
                  }
                />
              </TableCell>
              <TableCell>{t("marketing.productSku")}</TableCell>
              <TableCell sx={{ width: 110 }}>
                {t("marketing.skuListPrice")} ({currency})
              </TableCell>
              <TableCell sx={{ width: 284 }}>
                {t("marketing.campaignPrices")}
              </TableCell>
              <TableCell sx={{ width: 320 }}>
                {t("marketing.discount")}
              </TableCell>
            </TableRow>
          </TableHead>
          {!shown.length && (
            <TableBody>
              <TableRow>
                <TableCell colSpan={5} align="center">
                  {t("marketing.noMatches")}
                </TableCell>
              </TableRow>
            </TableBody>
          )}
          <TableBody>
            {shown.flatMap((p) =>
              p.variants.map((v) => {
                const rule = rules[v.id];
                const otherOffers = others.filter(
                  (c) =>
                    c.productSlugs.includes(p.slug) &&
                    Boolean(
                      c.variantRules?.[v.id] ??
                      c.variantRules?.["product:" + p.slug],
                    ),
                );
                const preview =
                  rule && validRule(rule, [v.price])
                    ? computePromotionPrice(v.price, rule)
                    : null;
                const live = resolveEffectivePrice({
                  productSlug: p.slug,
                  variantId: v.id,
                  price: v.price,
                  promotions: campaigns,
                  at: now,
                });
                const winner = live.appliedPromotion?.id;
                const currentLive = !!winner && winner === campaignId;
                const showSavedPrice =
                  currentLive && preview !== live.effectivePrice;
                const setRule = (next?: VariantRule) => {
                  const updated = { ...rules };
                  if (next && !rule && filters.participation === "no")
                    setFilters({ ...filters, participation: "" });
                  if (next) updated[v.id] = next;
                  else delete updated[v.id];
                  onChange(updated);
                };
                return (
                  <TableRow key={v.id} selected={checked.has(v.id)}>
                    <TableCell padding="none" align="center">
                      <Checkbox
                        size="small"
                        checked={checked.has(v.id)}
                        slotProps={{
                          input: {
                            "aria-label": p.label + " " + v.name + " " + v.sku,
                          },
                        }}
                        onChange={(e) => {
                          const next = new Set(checked);
                          if (e.target.checked) next.add(v.id);
                          else next.delete(v.id);
                          setChecked(next);
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Stack
                        direction="row"
                        spacing={1.25}
                        sx={{ alignItems: "center" }}
                      >
                        <Avatar
                          variant="rounded"
                          src={p.image}
                          alt=""
                          sx={{ width: 40, height: 40 }}
                        />
                        <Box
                          title={v.sku}
                          sx={{ minWidth: 0, overflowWrap: "anywhere" }}
                        >
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {p.label}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{ color: "var(--admin-text-secondary)" }}
                          >
                            {v.name || v.sku}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography
                        variant="body2"
                        sx={{
                          whiteSpace: "nowrap",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {money(v.price)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Stack
                        spacing={0.5}
                        sx={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        <Box
                          sx={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 1,
                            alignItems: "baseline",
                            color: rule
                              ? "var(--admin-primary)"
                              : "text.secondary",
                          }}
                        >
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: rule ? 600 : 400, flex: 1 }}
                          >
                            {t(
                              rule
                                ? "marketing.inThisOffer"
                                : "marketing.notInOffer",
                            )}
                          </Typography>
                          {currentLive && !showSavedPrice && liveDot}
                          {rule && (
                            <Typography
                              variant="body2"
                              sx={{ whiteSpace: "nowrap", fontWeight: 650 }}
                            >
                              {preview == null ? "—" : money(preview)}
                            </Typography>
                          )}
                        </Box>
                        {showSavedPrice && (
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{
                              alignItems: "center",
                              color: "var(--admin-text-secondary)",
                            }}
                          >
                            <Typography variant="body2" sx={{ flex: 1 }}>
                              {t("marketing.savedOffer")}
                            </Typography>
                            {liveDot}
                            <Typography
                              variant="body2"
                              sx={{ whiteSpace: "nowrap" }}
                            >
                              {money(live.effectivePrice)}
                            </Typography>
                          </Stack>
                        )}
                        {otherOffers.map((c) => {
                          const offer =
                            c.variantRules?.[v.id] ??
                            c.variantRules?.["product:" + p.slug];
                          if (!offer) return null;
                          const price = computePromotionPrice(v.price, offer);
                          const name = resolveLocalizedText(c.name, locale);
                          const status = resolvePromotionScheduleStatus(c, now);
                          const description =
                            name + " · " + t("marketing.status." + status);
                          return (
                            <Box
                              key={c.id}
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                                color: "var(--admin-text-secondary)",
                              }}
                            >
                              <Tooltip title={description} arrow>
                                <Box
                                  tabIndex={0}
                                  aria-label={description}
                                  sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 0.75,
                                    flex: 1,
                                    minWidth: 0,
                                    cursor: "help",
                                  }}
                                >
                                  <Typography
                                    variant="body2"
                                    noWrap
                                    sx={{ fontSize: 13 }}
                                  >
                                    {name}
                                  </Typography>
                                </Box>
                              </Tooltip>
                              {winner && winner === c.id && liveDot}
                              <Typography
                                variant="body2"
                                sx={{ whiteSpace: "nowrap" }}
                              >
                                {price != null && price > 0 && price < v.price
                                  ? money(price)
                                  : "—"}
                              </Typography>
                            </Box>
                          );
                        })}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      {!rule ? (
                        <Button
                          type="button"
                          size="small"
                          onClick={() => setRule({ ...empty })}
                        >
                          {t("marketing.setDiscount")}
                        </Button>
                      ) : (
                        <Stack
                          direction="row"
                          spacing={0.5}
                          sx={{ alignItems: "center" }}
                        >
                          <RuleFields
                            rule={rule}
                            prices={[v.price]}
                            currency={currency}
                            onChange={setRule}
                          />
                          <Tooltip title={t("marketing.removeOffer")} arrow>
                            <IconButton
                              type="button"
                              size="small"
                              aria-label={t("marketing.removeOffer")}
                              onClick={() => setRule()}
                              sx={{
                                color: "var(--admin-text-secondary)",
                                "&:hover": {
                                  color: "error.main",
                                  bgcolor: "action.hover",
                                },
                              }}
                            >
                              <CloseRounded fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      )}
                    </TableCell>
                  </TableRow>
                );
              }),
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}
