"use client";
import { createContext, useContext, type ReactNode } from "react";

/** "/s/<slug>" in path mode, "" in subdomain mode. Prepend it to every storefront link. */
const C = createContext("");
export function StorePrefixProvider({ value, children }: { value: string; children: ReactNode }) {
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const usePrefix = () => useContext(C);
