"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { adminHref } from "@/lib/admin/adminPaths";
import { useStorefrontLocale } from "@/lib/admin/useAdminPaths";

type AdminLinkProps = Omit<ComponentProps<typeof NextLink>, "href"> & {
  /** Path under admin, e.g. `/admin/blogs` or `/blogs`. */
  href: string;
};

/** Admin internal link. The public path is `/admin`, not the admin UI language. */
export default function AdminLink({ href, ...props }: AdminLinkProps) {
  const locale = useStorefrontLocale();
  return <NextLink href={adminHref(locale, href)} {...props} />;
}
