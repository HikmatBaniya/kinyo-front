"use client";
import { createContext, useContext } from "react";

/** "/s/<slug>" in path mode, "" in subdomain mode. Prepend it to every storefront link. */
const C = createContext("");
export const StorePrefixProvider = C.Provider;
export const usePrefix = () => useContext(C);
