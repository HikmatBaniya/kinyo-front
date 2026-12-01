"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { sf } from "./CartProvider";
import { usePrefix } from "./StorePrefix";

/** Counts storefront page views with a random id kept in the browser. No cookies, no IP address stored. */
export default function Tracker() {
  const full = usePathname();
  const prefix = usePrefix();
  const path = prefix && full.startsWith(prefix) ? full.slice(prefix.length) || "/" : full;
  useEffect(() => {
    let v = localStorage.getItem("kinyo_visitor");
    if (!v) { v = crypto.randomUUID(); localStorage.setItem("kinyo_visitor", v); }
    sf("/track", { method: "POST", json: { visitor: v, path } }).catch(() => {});
  }, [path]);
  return null;
}
