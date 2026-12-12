"use client";
import { call, useLoad } from "@/lib/client";

/** Subscription plans: shapes returned by /admin/plans and /store/plan. */

export type CatalogueEntry = { label: string; description: string };
export type Catalogue = { features: Record<string, CatalogueEntry>; limits: Record<string, CatalogueEntry> };

export type Plan = {
  id: string; code: string; name: string; description: string; price_monthly: number;
  limits: Record<string, number | null>; features: Record<string, boolean>;
  is_default: boolean; is_active: boolean; sort: number; stores: number;
};
export type AdminPlans = { catalogue: Catalogue; plans: Plan[] };

/** A store's plan as it applies right now (expiry and per-store overrides already worked out). */
export type StorePlan = {
  plan: { id: string; code: string; name: string; price_monthly: number };
  expires_at: string | null; expired: boolean;
  features: Record<string, boolean>; limits: Record<string, number | null>; usage: Record<string, number>;
  overrides: Record<string, boolean>;
};

export const price = (n: number) => (n ? `Rs. ${n.toLocaleString("en-IN")}/month` : "Free");
export const limitText = (n: number | null | undefined) => (n == null ? "Unlimited" : n.toLocaleString("en-IN"));

/** The current store's plan; null while loading. */
export function useStorePlan(storeId: string) {
  return useLoad(() => call<StorePlan>("/store/plan", { storeId }), [storeId]).data;
}

/** true once loaded and the feature is off: callers show a lock, never hide the control. */
export const locked = (p: StorePlan | null, feature: string) => !!p && !p.features[feature];
