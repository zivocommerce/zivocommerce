"use client";

import { createContext, useContext } from "react";
import {
  getDefaultStoreCommerceSettings,
  type StoreCommerceSettings,
} from "@/config/storeCommerce";

const StoreCommerceContext = createContext<StoreCommerceSettings>(
  getDefaultStoreCommerceSettings(),
);

export function StoreCommerceProvider({
  children,
  settings,
}: {
  children: React.ReactNode;
  settings: StoreCommerceSettings;
}) {
  return (
    <StoreCommerceContext.Provider value={settings}>
      {children}
    </StoreCommerceContext.Provider>
  );
}

export function useStoreCommerce() {
  return useContext(StoreCommerceContext);
}
