"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import { useTranslations } from "next-intl";
import AdminFormSection from "@/components/admin/AdminFormSection";
import {
  formatPickupPointAddress,
  type PickupPointSnapshot,
} from "@/config/pickup";

interface ShippingAddressProps {
  address: {
    fullName?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
    email?: string;
  };
  deliveryMethod?: string | null;
  pickupPointSnapshot?: PickupPointSnapshot | null;
}

function resolveDisplayName(address: ShippingAddressProps["address"]) {
  if (address?.fullName?.trim()) return address.fullName.trim();
  return [address?.firstName, address?.lastName]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(" ");
}

function tableLabel(label: string) {
  return label.replace(/[:：]\s*$/, "");
}

function cell(value?: string | null) {
  return value?.trim() ? value : "—";
}

export default function ShippingAddress({
  address,
  deliveryMethod,
  pickupPointSnapshot,
}: ShippingAddressProps) {
  const t = useTranslations("admin");
  const isDigital = deliveryMethod === "DIGITAL";
  const isPickup = deliveryMethod === "PICKUP" && pickupPointSnapshot;

  const columns = isDigital
    ? [{ label: t("orders.fieldEmail"), value: cell(address?.email) }]
    : isPickup
      ? [
          {
            label: t("pickup.fieldName"),
            value: cell(pickupPointSnapshot.name),
          },
          {
            label: t("orders.fieldAddress"),
            value: cell(formatPickupPointAddress(pickupPointSnapshot)),
          },
          ...(pickupPointSnapshot.businessHours
            ? [
                {
                  label: t("pickup.fieldBusinessHours"),
                  value: pickupPointSnapshot.businessHours,
                },
              ]
            : []),
          ...(pickupPointSnapshot.instructions
            ? [
                {
                  label: t("pickup.fieldInstructions"),
                  value: pickupPointSnapshot.instructions,
                },
              ]
            : []),
          {
            label: t("orders.pickupContact"),
            value: cell(
              [resolveDisplayName(address), address?.phone]
                .filter(Boolean)
                .join(" "),
            ),
          },
          ...(address?.email
            ? [{ label: t("orders.fieldEmail"), value: address.email }]
            : []),
        ]
      : [
          {
            label: t("orders.fieldFullName"),
            value: cell(resolveDisplayName(address)),
          },
          { label: t("orders.fieldPhone"), value: cell(address?.phone) },
          { label: t("orders.fieldAddress"), value: cell(address?.address) },
          { label: t("orders.fieldCity"), value: cell(address?.city) },
          { label: t("orders.fieldState"), value: cell(address?.state) },
          { label: t("orders.fieldZipCode"), value: cell(address?.zipCode) },
          { label: t("orders.fieldCountry"), value: cell(address?.country) },
          ...(address?.email
            ? [{ label: t("orders.fieldEmail"), value: address.email }]
            : []),
        ];

  return (
    <AdminFormSection
      title={
        isDigital
          ? t("orders.digitalDelivery")
          : isPickup
            ? t("orders.pickupPoint")
            : t("orders.shippingAddress")
      }
    >
      <TableContainer>
        <Table size="small" className="admin-order-meta-table">
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell key={column.label}>
                  {tableLabel(column.label)}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              {columns.map((column) => (
                <TableCell key={column.label}>{column.value}</TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
    </AdminFormSection>
  );
}
