"use client";
import { useState } from "react";
import { useCart } from "./CartProvider";

export default function QuickAdd({ variantId }: { variantId: string }) {
  const { add } = useCart();
  const [err, setErr] = useState("");
  return (
    <div>
      <button type="button" onClick={async () => setErr((await add(variantId)) ?? "")} className="w-full rounded-md py-1.5 text-sm font-bold text-white" style={{ background: "var(--brand)" }}>Add to cart</button>
      {err && <p role="alert" className="mt-1 text-xs text-magenta-600">{err}</p>}
    </div>
  );
}
