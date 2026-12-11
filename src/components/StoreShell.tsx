"use client";
import { useEffect } from "react";
import { useParams, usePathname } from "next/navigation";
import Shell from "./Shell";
import { LAST_STORE } from "@/lib/client";

export function useStoreId() { return useParams<{ id: string }>().id; }

export default function StoreShell({ children }: { children: React.ReactNode }) {
  const id = useStoreId();
  useEffect(() => { if (id) localStorage.setItem(LAST_STORE, id); }, [id]);
  return <Shell storeId={id} path={usePathname()}>{children}</Shell>;
}
