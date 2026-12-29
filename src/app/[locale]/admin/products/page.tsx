"use client";
import { useItemPromotions } from "@/components/admin/product/VariantDiscount";

import { useState, useEffect, useMemo } from "react";
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Box,
  Button,
  Avatar,
  Chip,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Typography,
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
} from "@mui/material";
import { Delete, Add, Edit, Speed } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import { resolveProductSaleStatus } from "@/lib/product/productSaleSchedule";

import { parseProductData } from "@/utils/productHelper";
import VariantPrice from "@/components/admin/product/VariantPrice";
import type { ProductDisplay, RawProduct } from "@/utils/productHelper";
import QuickEditVariantDialog from "@/components/admin/product/QuickEditVariantDialog";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";
import AdminListPagination from "@/components/admin/AdminListPagination";

import {
  archiveAdminProduct,
  getAdminTaxonomyOptions,
  listAdminProductIndex,
  loadAdminVariantPrices,
  type AdminTaxonomyOption,
} from "@/lib/admin/gen3Products";

const SALE_STATUS_COLOR = {
  unpublished: "default",
  scheduled: "warning",
  on_sale: "success",
} as const;

type ProductIndexRow = {
  slug: string;
  rawName: unknown;
  currency: string;
  imageKeys?: (string | null)[] | null;
  brandSlug?: string | null;
  isPublished?: boolean | null;
  saleStartAt?: string | null;
  searchText: string;
  variants?: RawProduct["variants"];
};

type AdminProductRow = ProductDisplay & {
  searchText: string;
  currency: string;
  brandSlug?: string;
};

function collectProductSearchText(name: unknown, slug: string): string {
  const parts = [slug];
  try {
    const obj = typeof name === "string" ? JSON.parse(name) : name;
    if (obj && typeof obj === "object" && obj !== null && !Array.isArray(obj)) {
      for (const value of Object.values(obj as Record<string, unknown>)) {
        if (typeof value === "string" && value.trim()) parts.push(value);
      }
    } else if (typeof name === "string" && name.trim()) {
      parts.push(name);
    }
  } catch {
    if (typeof name === "string" && name.trim()) parts.push(name);
  }
  return parts.join(" ").toLowerCase();
}

export default function ProductList() {
  const { rows: promotions, failed: promoFailed } = useItemPromotions();
  const t = useTranslations("admin");
  const [indexRows, setIndexRows] = useState<ProductIndexRow[]>([]);
  const [brands, setBrands] = useState<AdminTaxonomyOption[]>([]);
  const [selectedBrand, setSelectedBrand] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentLang, setCurrentLang] = useAdminListLanguage();
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [page, setPage] = useState(1);
  const itemsPerPage = 50;
  const [quickEditOpen, setQuickEditOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<{
    slug: string;
    name: string;
    currency: string;
  } | null>(null);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageSeverity, setMessageSeverity] = useState<"success" | "error">(
    "success",
  );

  const loadProducts = async () => {
    try {
      setIsInitialLoading(true);
      const data = await listAdminProductIndex();
      setIndexRows(
        data.map((product) => ({
          slug: product.slug,
          rawName: product.name,
          currency: product.currency,
          imageKeys: product.imageKeys,
          brandSlug: product.brandSlug,
          isPublished: product.isPublished,
          saleStartAt: product.saleStartAt,
          searchText: collectProductSearchText(product.name, product.slug),
        })),
      );
    } catch (error) {
      console.error("Failed to load products:", error);
    } finally {
      setIsInitialLoading(false);
    }
  };

  const loadBrands = async () => {
    try {
      const data = await getAdminTaxonomyOptions("catalog_brands");
      setBrands(data);
    } catch (error) {
      console.error("Failed to load brands:", error);
    }
  };

  const handleDelete = async (slug: string) => {
    if (deletingSlug) return;
    if (!confirm(t("products.confirmDelete"))) return;

    setDeletingSlug(slug);
    setMessage("");

    try {
      await archiveAdminProduct(slug);
      setIndexRows((prev) => prev.filter((product) => product.slug !== slug));
      setDeletingSlug(null);
      setMessageSeverity("success");
      setMessage(t("products.deleteSuccess"));
    } catch (error) {
      console.error("Failed to delete product:", error);
      setDeletingSlug(null);
      setMessageSeverity("error");
      setMessage(t("products.deleteFailed"));
    }
  };

  useEffect(() => {
    loadBrands();
  }, []);

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedBrand]);

  const products = useMemo<AdminProductRow[]>(
    () =>
      indexRows.map((row) => ({
        ...parseProductData(
          {
            slug: row.slug,
            name: row.rawName as RawProduct["name"],
            imageKeys: row.imageKeys,
            brandSlug: row.brandSlug,
            isPublished: row.isPublished,
            saleStartAt: row.saleStartAt,
            variants: row.variants,
          },
          currentLang,
          { promotions: promotions ?? [] },
        ),
        searchText: row.searchText,
        currency: row.currency,
        brandSlug: row.brandSlug ?? undefined,
      })),
    [indexRows, currentLang, promotions],
  );

  const brandFiltered = useMemo(() => {
    if (selectedBrand === "all") return products;
    return products.filter((product) => product.brandSlug === selectedBrand);
  }, [products, selectedBrand]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return brandFiltered;
    return brandFiltered.filter((product) => product.searchText.includes(q));
  }, [searchQuery, brandFiltered]);

  const pageCount = Math.max(
    1,
    Math.ceil(filteredProducts.length / itemsPerPage),
  );
  const currentPage = Math.min(page, pageCount);
  const visibleProducts = useMemo(
    () =>
      filteredProducts.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage,
      ),
    [filteredProducts, currentPage],
  );

  const missingVariantSlugs = useMemo(
    () =>
      visibleProducts
        .map((product) => product.slug)
        .filter((slug) => {
          const row = indexRows.find((item) => item.slug === slug);
          return Boolean(row && row.variants === undefined);
        }),
    [indexRows, visibleProducts],
  );
  const missingVariantKey = missingVariantSlugs.join("|");

  useEffect(() => {
    if (missingVariantSlugs.length === 0) return;
    let cancelled = false;
    void loadAdminVariantPrices(missingVariantSlugs)
      .then((variantMap) => {
        if (cancelled) return;
        setIndexRows((prev) =>
          prev.map((row) => {
            const variants = variantMap.get(row.slug);
            return variants
              ? {
                  ...row,
                  variants,
                }
              : row;
          }),
        );
      })
      .catch((error) => {
        if (!cancelled) console.error("Failed to load variant prices", error);
      });
    return () => {
      cancelled = true;
    };
    // missingVariantKey tracks which visible rows still need variant prices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingVariantKey]);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("products.title")}
        actions={
          <AdminNavButton href="/products/add" startIcon={<Add />}>
            {t("products.add")}
          </AdminNavButton>
        }
      />

      <Paper sx={{ p: 2 }}>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 2,
            mb: 2,
            alignItems: "center",
          }}
        >
          <AdminLangToggle value={currentLang} onChange={setCurrentLang} />
          <FormControl sx={{ minWidth: 200 }} size="small">
            <InputLabel>{t("products.filterBrand")}</InputLabel>
            <Select
              value={selectedBrand}
              label={t("products.filterBrand")}
              onChange={(e) => setSelectedBrand(e.target.value)}
            >
              <MenuItem value="all">{t("products.allBrands")}</MenuItem>
              {brands.map((brand) => {
                let enName = brand.slug;
                let zhName = "";
                try {
                  const nameData =
                    typeof brand.name === "string"
                      ? JSON.parse(brand.name)
                      : brand.name;
                  enName = nameData?.en || brand.slug;
                  zhName = nameData?.zh || "";
                } catch {
                  enName = brand.slug;
                }
                return (
                  <MenuItem key={brand.slug} value={brand.slug}>
                    {enName}
                    {zhName ? ` ${zhName}` : ""}
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>
          <TextField
            size="small"
            label={t("products.searchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ minWidth: 260 }}
          />
          {!isInitialLoading && (
            <Box
              component="span"
              sx={{ color: "text.secondary", fontSize: 14 }}
            >
              {t("products.showingCount", {
                filtered: filteredProducts.length,
                total: brandFiltered.length,
              })}
            </Box>
          )}
        </Box>
        {isInitialLoading ? (
          <AdminLoading variant="section" />
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell width="60">{t("common.image")}</TableCell>
                    <TableCell width="150">{t("common.name")}</TableCell>
                    <TableCell width="140">{t("common.slug")}</TableCell>
                    <TableCell width="120">{t("common.price")}</TableCell>
                    <TableCell width="60">{t("products.stock")}</TableCell>
                    <TableCell width="80">{t("common.status")}</TableCell>
                    <TableCell width="150">{t("common.actions")}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {brandFiltered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center">
                        {t("products.empty")}
                      </TableCell>
                    </TableRow>
                  ) : filteredProducts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center">
                        {t("products.noSearchMatch")}
                      </TableCell>
                    </TableRow>
                  ) : (
                    visibleProducts.map((product) => (
                      <TableRow key={product.slug}>
                        <TableCell>
                          {product.image ? (
                            <Avatar src={product.image} variant="rounded" />
                          ) : (
                            <Avatar variant="rounded">-</Avatar>
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: "bold" }}
                          >
                            {product.name}
                          </Typography>
                        </TableCell>
                        <TableCell>{product.slug}</TableCell>
                        <TableCell>
                          {promoFailed ? (
                            t("common.loadFailed")
                          ) : !promotions ? (
                            "…"
                          ) : product.price > 0 ? (
                            <VariantPrice
                              productSlug={product.slug}
                              variantId={product.variantId}
                              price={product.price}
                              currency={product.currency}
                              campaigns={promotions}
                            />
                          ) : (
                            "–"
                          )}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {product.stock || 0}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const status = resolveProductSaleStatus({
                              isPublished: product.isPublished,
                              saleStartAt: product.saleStartAt,
                            });
                            const statusLabelKey =
                              status === "on_sale"
                                ? "onSale"
                                : status === "scheduled"
                                  ? "scheduled"
                                  : "unpublished";
                            return (
                              <Chip
                                label={t(
                                  `products.saleStatus.${statusLabelKey}`,
                                )}
                                color={SALE_STATUS_COLOR[status]}
                                size="small"
                              />
                            );
                          })()}
                        </TableCell>
                        <TableCell>
                          <IconButton
                            color="secondary"
                            onClick={() => {
                              setSelectedProduct({
                                slug: product.slug,
                                name: product.name,
                                currency: product.currency,
                              });
                              setQuickEditOpen(true);
                            }}
                            title={t("products.quickEditVariants")}
                          >
                            <Speed />
                          </IconButton>
                          <AdminNavIconButton
                            href={`/products/edit/${encodeURIComponent(product.slug)}`}
                            aria-label={t("common.edit")}
                          >
                            <Edit />
                          </AdminNavIconButton>
                          <IconButton
                            color="error"
                            disabled={Boolean(deletingSlug)}
                            aria-label={
                              deletingSlug === product.slug
                                ? t("products.deleting")
                                : t("common.delete")
                            }
                            onClick={() => handleDelete(product.slug)}
                          >
                            {deletingSlug === product.slug ? (
                              <CircularProgress size={16} color="inherit" />
                            ) : (
                              <Delete />
                            )}
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <AdminListPagination
              page={currentPage}
              pageSize={itemsPerPage}
              total={filteredProducts.length}
              onPageChange={setPage}
            />
          </>
        )}
      </Paper>

      {selectedProduct && (
        <QuickEditVariantDialog
          open={quickEditOpen}
          productSlug={selectedProduct.slug}
          productName={selectedProduct.name}
          currency={selectedProduct.currency}
          onClose={() => {
            setQuickEditOpen(false);
            setSelectedProduct(null);
          }}
          onSuccess={() => {
            const slug = selectedProduct.slug;
            void loadAdminVariantPrices([slug])
              .then((variantMap) => {
                const variants = variantMap.get(slug);
                if (!variants) return;
                setIndexRows((prev) =>
                  prev.map((row) =>
                    row.slug === slug
                      ? {
                          ...row,
                          variants,
                        }
                      : row,
                  ),
                );
              })
              .catch((error) =>
                console.error("Could not refresh variant prices", error),
              );
          }}
        />
      )}
      <Dialog
        open={Boolean(message)}
        onClose={() => setMessage("")}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent>
          <Alert severity={messageSeverity}>{message}</Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMessage("")}>{t("common.close")}</Button>
        </DialogActions>
      </Dialog>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
