"use client";

import { type MouseEvent, type ReactNode } from "react";
import NextLink from "next/link";
import { Button, CircularProgress, type ButtonProps } from "@mui/material";
import { adminHref } from "@/lib/admin/adminPaths";
import { useStorefrontLocale } from "@/lib/admin/useAdminPaths";
import { useAdminNavPending } from "@/components/admin/useAdminNavPending";

type AdminNavButtonProps = {
  /** Admin path, e.g. `/blogs/add` or `/admin/blogs/add`. Locale is added. */
  href: string;
  children: ReactNode;
  startIcon?: ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
};

/**
 * List-page "Add" control: prefetches the form route and shows a spinner
 * after click so slow client navigations are not silent.
 */
export default function AdminNavButton({
  href,
  children,
  startIcon,
  variant = "contained",
  size,
}: AdminNavButtonProps) {
  const locale = useStorefrontLocale();
  const resolvedHref = adminHref(locale, href);
  const { pending, handleClick } = useAdminNavPending();

  return (
    <Button
      component={NextLink}
      href={resolvedHref}
      prefetch
      variant={variant}
      size={size}
      aria-busy={pending}
      aria-disabled={pending}
      tabIndex={pending ? -1 : undefined}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        handleClick(event);
      }}
      startIcon={
        pending ? <CircularProgress size={16} color="inherit" /> : startIcon
      }
      sx={pending ? { pointerEvents: "none" } : undefined}
    >
      {children}
    </Button>
  );
}
