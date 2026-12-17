"use client";
import { useEffect, useState } from "react";
import { Order, formatPrice } from "@/lib/api";
import { ordersKey, sf } from "@/components/storefront/CartProvider";
import { usePrefix } from "@/components/storefront/StorePrefix";

const label: Record<string, string> = { pending: "Order placed", confirmed: "Confirmed", out_for_delivery: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };
const field = "w-full border border-ink-200 bg-surface px-3 py-2.5 focus:border-ink-700 focus:outline-none focus:ring-2 focus:ring-marigold-500/40";

export default function Track() {
  const prefix = usePrefix();
  const [mine, setMine] = useState<Order[] | null>(null);
  const [num, setNum] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    const seen = JSON.parse(localStorage.getItem(ordersKey()) ?? "[]") as { number: number; phone: string }[];
    Promise.all(seen.map((o) => sf<Order>(`/orders/${o.number}?phone=${encodeURIComponent(o.phone)}`).then((r) => (r.ok ? { ...r.data, phone: o.phone } : null))))
      .then((list) => setMine(list.filter(Boolean) as Order[]));
  }, []);

  function find(e: React.FormEvent) {
    e.preventDefault();
    const n = num.replace(/\D/g, "");
    if (!n) return setErr("Enter the order number from your confirmation, like 1001.");
    window.location.href = `${prefix}/order/${n}?phone=${encodeURIComponent(phone)}`;
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold sm:text-3xl">Track your order</h1>
      <p className="mt-1 text-ink-500">Use the order number from your confirmation and the phone number you gave at checkout.</p>
      <form onSubmit={find} className="mt-6 space-y-4 border border-ink-200 bg-surface p-5" style={{ borderRadius: "var(--r)" }}>
        <label className="block text-sm"><span className="mb-1.5 block font-medium">Order number</span><input required inputMode="numeric" className={field} style={{ borderRadius: "var(--r)" }} value={num} onChange={(e) => setNum(e.target.value)} placeholder="1001" /></label>
        <label className="block text-sm"><span className="mb-1.5 block font-medium">Phone number</span><input required inputMode="tel" className={field} style={{ borderRadius: "var(--r)" }} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" /></label>
        {err && <p role="alert" className="text-sm text-magenta-600">{err}</p>}
        <button className="w-full py-3 font-semibold" style={{ background: "var(--brand)", color: "var(--on-brand)", borderRadius: "var(--btn-r)" }}>Find my order</button>
      </form>

      {!!mine?.length && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">Orders on this device</h2>
          <ul className="mt-3 divide-y divide-ink-100 border-y border-ink-100">
            {mine.map((o) => (
              <li key={o.number}>
                <a href={`${prefix}/order/${o.number}?phone=${encodeURIComponent(o.phone)}`} className="flex items-center justify-between py-4 hover:bg-ink-50">
                  <div><p className="font-semibold">Order #{o.number}</p><p className="text-sm text-ink-500">{new Date(o.created_at).toLocaleDateString()} · {formatPrice(o.total)}</p></div>
                  <span className="rounded-full bg-ink-100 px-3 py-1 text-sm font-medium">{label[o.status]}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
