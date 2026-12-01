"use client";
import { useParams, usePathname } from "next/navigation";
import Shell from "./Shell";
import { Badge } from "./ui";
import { MyStore } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

const tabs = [["", "Products"], ["/domains", "Domains"], ["/team", "Team"], ["/settings", "Settings"]];

export function useStoreId() { return useParams<{ id: string }>().id; }

export default function StoreShell({ children }: { children: React.ReactNode }) {
  const id = useStoreId();
  const path = usePathname();
  const { data } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const store = data?.find((s) => s.id === id);
  const base = `/store/${id}`;
  const nav = (
    <div className="mx-auto max-w-5xl px-6">
      <div className="flex items-center gap-3 py-2"><h1 className="font-semibold">{store?.name}</h1>{store && <Badge v={store.status} />}</div>
      <nav className="flex gap-5 text-sm">
        {tabs.map(([p, label]) => {
          const active = path === base + p || (p === "" && path === base);
          return <a key={label} href={base + p} className={`border-b-2 pb-2 ${active ? "border-gray-900 font-medium" : "border-transparent text-gray-600"}`}>{label}</a>;
        })}
      </nav>
    </div>
  );
  return <Shell nav={nav}>{children}</Shell>;
}
