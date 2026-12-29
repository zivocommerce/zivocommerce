"use client";

import {
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
} from "@mui/material";
import { Link as LinkIcon } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import type { ShippingVariant } from "@/lib/shipping/gen3Shipping";
import type { listAdminProductIndex } from "@/lib/admin/gen3Products";
import {
  formatVariantAttributes,
  getPrimaryContentLanguage,
} from "@/i18n/locales";
import { shippingProductName } from "@/components/admin/shipping/shippingProductName";

type Product = Awaited<ReturnType<typeof listAdminProductIndex>>[number];

interface Props {
  variants: ShippingVariant[];
  products: Map<string, Product>;
  onOpenDialog: () => void;
  onUnlink: (variantId: string) => void;
}

export default function LinkedVariantsTable({
  variants,
  products,
  onOpenDialog,
  onUnlink,
}: Props) {
  const t = useTranslations("admin");

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          justifyContent: "flex-end",
          mb: 2,
        }}
      >
        <Button type="button" startIcon={<LinkIcon />} onClick={onOpenDialog}>
          {t("shipping.batchAddVariants")}
        </Button>
      </Box>

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t("shipping.productName")}</TableCell>
              <TableCell>SKU</TableCell>
              <TableCell>{t("shipping.variant")}</TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>
                {t("products.stock")}
              </TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>
                {t("common.status")}
              </TableCell>
              <TableCell sx={{ whiteSpace: "nowrap", width: "1%" }}>
                {t("common.actions")}
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {variants.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  {t("shipping.noLinkedVariants")}
                </TableCell>
              </TableRow>
            ) : (
              variants.map((variant) => {
                const productName = shippingProductName(
                  products.get(variant.productSlug)?.name,
                );

                const attrDisplay =
                  formatVariantAttributes(
                    variant.attributes,
                    getPrimaryContentLanguage(),
                  ) ||
                  variant.sku ||
                  "-";

                return (
                  <TableRow key={variant.id}>
                    <TableCell sx={{ overflowWrap: "anywhere" }}>
                      {productName}
                    </TableCell>
                    <TableCell sx={{ overflowWrap: "anywhere" }}>
                      {variant.sku}
                    </TableCell>
                    <TableCell>{attrDisplay}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {variant.stock}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      <Chip
                        label={
                          variant.isActive
                            ? t("common.enabled")
                            : t("common.disabled")
                        }
                        color={variant.isActive ? "success" : "default"}
                        size="small"
                      />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap", width: "1%" }}>
                      <Button
                        type="button"
                        size="small"
                        variant="outlined"
                        color="error"
                        onClick={() => onUnlink(variant.id)}
                        sx={{ whiteSpace: "nowrap" }}
                      >
                        {t("shipping.unlink")}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
