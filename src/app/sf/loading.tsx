import { Skel } from "@/components/ui";

/** Storefront skeleton: header, banner and a product grid, so pages never flash blank. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between"><Skel className="h-7 w-36" /><div className="flex gap-3"><Skel className="h-9 w-24 !rounded-full" /><Skel className="h-9 w-9 !rounded-full" /></div></div>
      <Skel className="mt-6 h-48 !rounded-2xl sm:h-64" />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i}><Skel className="aspect-[4/5] !rounded-xl" /><Skel className="mt-3 h-3.5 w-3/4" /><Skel className="mt-2 h-3 w-1/3" /></div>
        ))}
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
