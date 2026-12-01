import { PageLoading } from "@/components/ui";

/** Shown while a store page is being fetched on the server, e.g. after tapping a product. */
export default function Loading() {
  return <PageLoading label="Loading…" />;
}
