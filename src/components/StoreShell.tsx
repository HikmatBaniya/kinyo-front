"use client";
import { useParams, usePathname } from "next/navigation";
import Shell from "./Shell";

export function useStoreId() { return useParams<{ id: string }>().id; }

export default function StoreShell({ children }: { children: React.ReactNode }) {
  return <Shell storeId={useStoreId()} path={usePathname()}>{children}</Shell>;
}
