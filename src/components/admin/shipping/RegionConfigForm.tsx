"use client";

import { useMemo } from "react";
import AdminLink from "@/components/admin/AdminLink";
import {
  Box,
  TextField,
  Paper,
  Button,
  Alert,
  Typography,
  MenuItem,
} from "@mui/material";
import { Add } from "@mui/icons-material";
import { useTranslations, useLocale } from "next-intl";
import { getCountryOptionsForAdmin } from "../../../config/countries";
import { SHIPPING_CARRIERS } from "../../../config/shippingCarriers";
import { useAllowedShippingCountries } from "@/hooks/useAllowedShippingCountries";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";

interface ShippingOption {
  name: string;
  basePrice: number;
  freeShippingQty: number | null;
  freeShippingAmount: number | null;
  perItemPrice: number;
  estimatedDays: number;
}

interface RegionConfig {
  country: string;
  options: ShippingOption[];
}

interface Props {
  regions: RegionConfig[];
  onChange: (regions: RegionConfig[]) => void;
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Typography
      variant="caption"
      sx={{
        display: "block",
        mb: 1,
        fontWeight: 700,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        color: "text.secondary",
      }}
    >
      {children}
    </Typography>
  );
}

export default function RegionConfigForm({ regions, onChange }: Props) {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const { allowedCodes, loading: countriesLoading } =
    useAllowedShippingCountries();

  const extraCountryCodes = useMemo(
    () =>
      regions
        .map((region) => region.country)
        .filter((code) => code && code !== "default"),
    [regions],
  );

  const countryOptions = useMemo(() => {
    if (countriesLoading) {
      return getCountryOptionsForAdmin(null, extraCountryCodes, adminLang);
    }
    return getCountryOptionsForAdmin(
      allowedCodes,
      extraCountryCodes,
      adminLang,
    );
  }, [adminLang, allowedCodes, countriesLoading, extraCountryCodes]);

  const countryLabel = (code: string) => {
    if (code === "default") return t("shipping.defaultRegionLabel");
    return countryOptions.find((opt) => opt.value === code)?.label || code;
  };

  const handleAddRegion = () => {
    onChange([
      ...regions,
      {
        country: "",
        options: [
          {
            name: SHIPPING_CARRIERS[0].name,
            basePrice: 0,
            freeShippingQty: null,
            freeShippingAmount: null,
            perItemPrice: 0,
            estimatedDays: SHIPPING_CARRIERS[0].estimatedDays,
          },
        ],
      },
    ]);
  };

  const handleRemoveRegion = (index: number) => {
    onChange(regions.filter((_, i) => i !== index));
  };

  const handleRegionChange = (index: number, field: string, value: string) => {
    const newRegions = [...regions];
    newRegions[index] = { ...newRegions[index], [field]: value };
    onChange(newRegions);
  };

  const handleOptionChange = (
    regionIndex: number,
    optionIndex: number,
    field: keyof ShippingOption,
    value: string | number | null,
  ) => {
    const newRegions = [...regions];
    const newOptions = [...newRegions[regionIndex].options];
    newOptions[optionIndex] = { ...newOptions[optionIndex], [field]: value };
    newRegions[regionIndex] = {
      ...newRegions[regionIndex],
      options: newOptions,
    };
    onChange(newRegions);
  };

  const handleAddOption = (regionIndex: number) => {
    const newRegions = [...regions];
    newRegions[regionIndex].options.push({
      name: SHIPPING_CARRIERS[0].name,
      basePrice: 0,
      freeShippingQty: null,
      freeShippingAmount: null,
      perItemPrice: 0,
      estimatedDays: SHIPPING_CARRIERS[0].estimatedDays,
    });
    onChange(newRegions);
  };

  const handleRemoveOption = (regionIndex: number, optionIndex: number) => {
    const newRegions = [...regions];
    newRegions[regionIndex].options = newRegions[regionIndex].options.filter(
      (_, i) => i !== optionIndex,
    );
    onChange(newRegions);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Alert severity="info">
        {t("shipping.countrySourcePrefix")}
        <AdminLink href={`/admin/system/shipping-countries`}>
          {t("shipping.countrySourceLink")}
        </AdminLink>
        {t("shipping.countrySourceSuffix")}
      </Alert>

      {regions.map((region, regionIndex) => {
        const titleCountry = region.country ? countryLabel(region.country) : "";
        return (
          <Paper
            key={`${region.country}-${regionIndex}`}
            variant="outlined"
            sx={{
              p: 0,
              overflow: "hidden",
              borderRadius: 2,
              bgcolor: "background.paper",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
                px: 2,
                py: 1.25,
                bgcolor: "rgba(96, 165, 250, 0.1)",
                borderBottom: "1px solid",
                borderColor: "divider",
              }}
            >
              <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                {t("shipping.regionCardTitle", { n: regionIndex + 1 })}
                {titleCountry ? ` · ${titleCountry}` : ""}
              </Typography>
              {region.country !== "default" && (
                <Button
                  type="button"
                  size="small"
                  color="error"
                  variant="outlined"
                  onClick={() => handleRemoveRegion(regionIndex)}
                  sx={{
                    flexShrink: 0,
                    bgcolor: "background.paper",
                    "&:hover": { bgcolor: "rgba(211, 47, 47, 0.04)" },
                  }}
                >
                  {t("shipping.deleteRegion")}
                </Button>
              )}
            </Box>

            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 2.5,
                p: 2,
              }}
            >
              <Box>
                <SectionLabel>{t("shipping.countryRegion")}</SectionLabel>
                <TextField
                  label={t("shipping.countryRegion")}
                  select={region.country !== "default"}
                  value={region.country}
                  onChange={(e) =>
                    handleRegionChange(regionIndex, "country", e.target.value)
                  }
                  required
                  disabled={region.country === "default" || countriesLoading}
                  fullWidth
                  size="small"
                  helperText={
                    region.country === "default"
                      ? t("shipping.defaultHelper")
                      : countriesLoading
                        ? t("shipping.loadingCountries")
                        : ""
                  }
                >
                  {region.country !== "default" &&
                    countryOptions
                      .filter(
                        (opt) =>
                          !regions.some(
                            (r, i) =>
                              i !== regionIndex && r.country === opt.value,
                          ),
                      )
                      .map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                          {option.label}
                        </MenuItem>
                      ))}
                </TextField>
              </Box>

              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                <SectionLabel>{t("shipping.carrierOptions")}</SectionLabel>

                {region.options.map((option, optionIndex) => (
                  <Paper
                    key={optionIndex}
                    variant="outlined"
                    sx={{
                      p: 0,
                      overflow: "hidden",
                      borderRadius: 1.5,
                    }}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 1,
                        px: 1.5,
                        py: 1,
                        bgcolor: "action.hover",
                        borderBottom: "1px solid",
                        borderColor: "divider",
                      }}
                    >
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {t("shipping.carrierCardTitle", {
                          n: optionIndex + 1,
                        })}
                        {option.name ? ` · ${option.name}` : ""}
                      </Typography>
                      {region.options.length > 1 && (
                        <Button
                          type="button"
                          size="small"
                          color="error"
                          onClick={() =>
                            handleRemoveOption(regionIndex, optionIndex)
                          }
                        >
                          {t("common.delete")}
                        </Button>
                      )}
                    </Box>
                    <Box
                      sx={{
                        display: "grid",
                        gap: 1.5,
                        p: 1.5,
                        gridTemplateColumns: {
                          xs: "1fr",
                          sm: "1fr 1fr",
                          md: "repeat(3, 1fr)",
                        },
                      }}
                    >
                      <TextField
                        label={t("shipping.carrierName")}
                        select
                        size="small"
                        value={option.name}
                        onChange={(e) => {
                          const carrier = SHIPPING_CARRIERS.find(
                            (c) => c.name === e.target.value,
                          );
                          if (carrier) {
                            const newRegions = [...regions];
                            const newOptions = [
                              ...newRegions[regionIndex].options,
                            ];
                            newOptions[optionIndex] = {
                              ...newOptions[optionIndex],
                              name: carrier.name,
                              estimatedDays: carrier.estimatedDays,
                            };
                            newRegions[regionIndex] = {
                              ...newRegions[regionIndex],
                              options: newOptions,
                            };
                            onChange(newRegions);
                          }
                        }}
                        required
                      >
                        {option.name &&
                        !SHIPPING_CARRIERS.some(
                          (carrier) => carrier.name === option.name,
                        ) ? (
                          <MenuItem value={option.name}>{option.name}</MenuItem>
                        ) : null}
                        {SHIPPING_CARRIERS.map((carrier) => (
                          <MenuItem key={carrier.key} value={carrier.name}>
                            {carrier.name}
                          </MenuItem>
                        ))}
                      </TextField>
                      <TextField
                        label={t("shipping.basePrice")}
                        type="number"
                        size="small"
                        value={option.basePrice}
                        onChange={(e) =>
                          handleOptionChange(
                            regionIndex,
                            optionIndex,
                            "basePrice",
                            Number(e.target.value),
                          )
                        }
                        required
                      />
                      <TextField
                        label={t("shipping.perItemPrice")}
                        type="number"
                        size="small"
                        value={option.perItemPrice}
                        onChange={(e) =>
                          handleOptionChange(
                            regionIndex,
                            optionIndex,
                            "perItemPrice",
                            Number(e.target.value),
                          )
                        }
                      />
                      <TextField
                        label={t("shipping.freeShippingQty")}
                        type="number"
                        size="small"
                        value={option.freeShippingQty ?? ""}
                        onChange={(e) =>
                          handleOptionChange(
                            regionIndex,
                            optionIndex,
                            "freeShippingQty",
                            e.target.value ? Number(e.target.value) : null,
                          )
                        }
                      />
                      <TextField
                        label={t("shipping.freeShippingAmount")}
                        type="number"
                        size="small"
                        value={option.freeShippingAmount ?? ""}
                        onChange={(e) =>
                          handleOptionChange(
                            regionIndex,
                            optionIndex,
                            "freeShippingAmount",
                            e.target.value ? Number(e.target.value) : null,
                          )
                        }
                      />
                      <TextField
                        label={t("shipping.estimatedDays")}
                        type="number"
                        size="small"
                        value={option.estimatedDays}
                        onChange={(e) =>
                          handleOptionChange(
                            regionIndex,
                            optionIndex,
                            "estimatedDays",
                            Number(e.target.value),
                          )
                        }
                      />
                    </Box>
                  </Paper>
                ))}

                <Button
                  type="button"
                  size="small"
                  startIcon={<Add />}
                  onClick={() => handleAddOption(regionIndex)}
                  sx={{ alignSelf: "flex-start" }}
                >
                  {t("shipping.addCarrier")}
                </Button>
              </Box>
            </Box>
          </Paper>
        );
      })}

      <Button
        type="button"
        variant="outlined"
        startIcon={<Add />}
        onClick={handleAddRegion}
        sx={{ alignSelf: "flex-start" }}
      >
        {t("shipping.addRegion")}
      </Button>
    </Box>
  );
}
