import type { Metadata } from "next";
import StorePageNotFound from "../not-found";
import WishlistView from "@/components/storefront/WishlistView";
import { Store, storefront } from "@/lib/api";
import { resolveDesign } from "@/lib/design";
import { getStoreCtx } from "@/lib/server";

export const metadata: Metadata = { title: "Your wishlist" };

export default async function WishlistPage() {
  const ctx = await getStoreCtx();
  const store = await storefront<Store>("/store", ctx);
  if (!store) return <StorePageNotFound />;
  return <WishlistView design={resolveDesign(store.theme)} currency={store.currency} prefix={ctx.prefix} />;
}
