import { Skel, SkelChart, SkelRows, SkelTiles } from "@/components/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading dashboard page" className="mx-auto max-w-6xl animate-pulse">
      <span className="sr-only">Loading dashboard page</span>
      <Skel className="mb-2 h-7 w-44" />
      <Skel className="mb-6 h-4 w-72" />
      <SkelTiles />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <SkelRows />
        <SkelChart />
      </div>
    </div>
  );
}
