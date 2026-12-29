"use client";

import { createContext, useContext } from "react";
import {
  getDefaultAfterSalesConfig,
  type AfterSalesConfig,
} from "@/config/afterSales";

const AfterSalesContext = createContext<AfterSalesConfig>(
  getDefaultAfterSalesConfig(),
);

export function AfterSalesProvider({
  children,
  config,
}: {
  children: React.ReactNode;
  config: AfterSalesConfig;
}) {
  return (
    <AfterSalesContext.Provider value={config}>
      {children}
    </AfterSalesContext.Provider>
  );
}

export function useAfterSales() {
  return useContext(AfterSalesContext);
}

export function useAfterSalesEnabled() {
  return useAfterSales().enabled;
}

export function useAfterSalesWindowDays() {
  return useAfterSales().windowDays;
}
