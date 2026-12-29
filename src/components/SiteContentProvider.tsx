"use client";

import { createContext, useContext } from "react";
import type { NavSubmenuItem } from "@/lib/data/site";
import type { FooterPostLink } from "@/lib/blog/journalCategories";
import type { ResolvedNavItem } from "@/lib/navigation/headerMenu";

const SiteContentContext = createContext<{
  blogSubmenu: NavSubmenuItem[];
  blogSubmenuHasMore: boolean;
  headerMenu: ResolvedNavItem[] | null;
  footerLinks: FooterPostLink[];
}>({
  blogSubmenu: [],
  blogSubmenuHasMore: false,
  headerMenu: null,
  footerLinks: [],
});

export function SiteContentProvider({
  children,
  blogSubmenu,
  blogSubmenuHasMore,
  headerMenu,
  footerLinks,
}: {
  children: React.ReactNode;
  blogSubmenu: NavSubmenuItem[];
  blogSubmenuHasMore: boolean;
  headerMenu: ResolvedNavItem[] | null;
  footerLinks: FooterPostLink[];
}) {
  return (
    <SiteContentContext.Provider
      value={{ blogSubmenu, blogSubmenuHasMore, headerMenu, footerLinks }}
    >
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  return useContext(SiteContentContext);
}
