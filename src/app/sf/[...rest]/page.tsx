import type { Metadata } from "next";
import StorePageNotFound from "../not-found";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/** Any unknown address inside a store keeps the store's header, colours and footer. */
export default function UnknownStorePage() {
  return <StorePageNotFound />;
}
