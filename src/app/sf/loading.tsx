import { Skel } from "@/components/ui";

/** Storefront route skeleton: just the header and a content block. A product grid here flashed
 *  empty cards on pages that have none (cart, checkout, wishlist, order tracking, text pages). */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between"><Skel className="h-7 w-36" /><div className="flex gap-3"><Skel className="h-9 w-24 !rounded-full" /><Skel className="h-9 w-9 !rounded-full" /></div></div>
      <Skel className="mt-8 h-40 !rounded-2xl" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
