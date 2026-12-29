"use client";

import { createContext, useContext } from "react";
import type { HomeBlock } from "@/lib/data/site";

type PageChrome = {
  pageHero: HomeBlock | null;
  cta: HomeBlock | null;
};

const PageChromeContext = createContext<PageChrome>({
  pageHero: null,
  cta: null,
});

export function PageChromeProvider({
  children,
  pageHero,
  cta,
}: {
  children: React.ReactNode;
  pageHero: HomeBlock | null;
  cta: HomeBlock | null;
}) {
  return (
    <PageChromeContext.Provider value={{ pageHero, cta }}>
      {children}
    </PageChromeContext.Provider>
  );
}

export function usePageChrome() {
  return useContext(PageChromeContext);
}
