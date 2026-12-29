"use client";

import { type MouseEvent, type ReactNode } from "react";
import NextLink from "next/link";
import {
  CircularProgress,
  IconButton,
  type IconButtonProps,
} from "@mui/material";
import { adminHref } from "@/lib/admin/adminPaths";
import { useStorefrontLocale } from "@/lib/admin/useAdminPaths";
import { useAdminNavPending } from "@/components/admin/useAdminNavPending";

type AdminNavIconButtonProps = {
  /** Admin path, e.g. `/blogs/edit/slug/en`. Locale is added. */
  href: string;
  children: ReactNode;
  size?: IconButtonProps["size"];
  color?: IconButtonProps["color"];
  disabled?: boolean;
  "aria-label"?: string;
  title?: string;
};

/**
 * List-row icon (typically Edit): prefetches the form route and shows a
 * spinner after click so slow client navigations are not silent.
 */
export default function AdminNavIconButton({
  href,
  children,
  size,
  color = "primary",
  disabled,
  "aria-label": ariaLabel,
  title,
}: AdminNavIconButtonProps) {
  const locale = useStorefrontLocale();
  const resolvedHref = adminHref(locale, href);
  const { pending, handleClick } = useAdminNavPending();
  const spinnerSize = size === "small" ? 16 : 20;

  return (
    <IconButton
      component={NextLink}
      href={resolvedHref}
      prefetch
      size={size}
      color={color}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-busy={pending}
      title={title}
      tabIndex={pending || disabled ? -1 : undefined}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        handleClick(event);
      }}
      sx={pending ? { pointerEvents: "none" } : undefined}
    >
      {pending ? (
        <CircularProgress size={spinnerSize} color="inherit" />
      ) : (
        children
      )}
    </IconButton>
  );
}
