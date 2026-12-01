"use client";
import { useEffect, useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Badge, Button, ErrorText, Input, PageHeader, Panel, Placeholder } from "@/components/ui";
import PhotoManager from "@/components/PhotoManager";
import { Product, formatPrice, mediaUrl } from "@/lib/api";
import { call, useBusy, useLoad } from "@/lib/client";

const blank = { title: "", description: "", images: [] as string[], sku: "", price: "", on_hand: "0", publish: true };
const LOW = 3;

export default function Products() {
  const id = useStoreId();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 250); return () => clearTimeout(t); }, [search]);
  const { data, error, reload } = useLoad(() => call<Product[]>(`/store/products${q ? `?q=${encodeURIComponent(q)}` : ""}`, { storeId: id }), [id, q]);
  const [f, setF] = useState(blank);
  const [err, setErr] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const live = data?.filter((p) => p.status !== "archived") ?? [];
  const variants = live.flatMap((p) => p.variants);
  const stats = [
    { label: "Published", value: live.filter((p) => p.status === "published").length },
    { label: "Drafts", value: live.filter((p) => p.status === "draft").length },
    { label: "Units on hand", value: variants.reduce((a, v) => a + v.on_hand, 0) },
    { label: "Running low", value: variants.filter((v) => v.track_inventory && v.on_hand - v.reserved <= LOW).length, warn: true },
  ];

  const [busy, run] = useBusy();
  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    await run(async () => {
      try {
        await call("/store/products", { storeId: id, body: {
          title: f.title, description: f.description, status: f.publish ? "published" : "draft",
          images: f.images, variants: [{ sku: f.sku, price: f.price, on_hand: Number(f.on_hand) }],
        } });
        setF(blank); setAdding(false); reload();
      } catch (e) { setErr((e as Error).message); }
    });
  }
  async function stock(variantId: string, value: string) {
    setErr("");
    try { await call(`/store/variants/${variantId}/stock`, { method: "PUT", storeId: id, body: { on_hand: Number(value) } }); reload(); }
    catch (e) { setErr((e as Error).message); }
  }
  async function savePhotos(p: Product, images: string[]) {
    setErr("");
    try { await call(`/store/products/${p.id}`, { method: "PATCH", storeId: id, body: { images } }); reload(); }
    catch (e) { setErr((e as Error).message); }
  }
  async function toggle(p: Product) {
    await call(`/store/products/${p.id}`, { method: "PATCH", storeId: id, body: { status: p.status === "published" ? "draft" : "published" } });
    reload();
  }

  return (
    <>
      <PageHeader title="Products" sub="Edit stock in place. Changes save when you leave the field.">
        <Button variant="accent" onClick={() => setAdding(!adding)}>{adding ? "Close" : "Add product"}</Button>
      </PageHeader>

      <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-ink-200 bg-ink-200 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white px-5 py-4">
            <dd className={`font-display text-3xl font-bold tnum ${s.warn && s.value > 0 ? "text-magenta-600" : ""}`}>{s.value}</dd>
            <dt className="text-sm text-ink-500">{s.label}</dt>
          </div>
        ))}
      </dl>

      <ErrorText>{err || error}</ErrorText>

      {adding && (
        <Panel className="mb-6 p-6">
          <h2 className="mb-4 text-lg font-semibold">New product</h2>
          <form onSubmit={create} className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2"><Input label="Title" required value={f.title} onChange={set("title")} /></div>
            <label className="block text-sm md:col-span-2"><span className="mb-1.5 block font-medium text-ink-800">Description</span>
              <textarea rows={3} className="w-full rounded-lg border border-ink-200 px-3 py-2.5 focus:border-ink-700 focus:outline-none focus:ring-2 focus:ring-marigold-500/40" value={f.description} onChange={set("description")} /></label>
            <div className="md:col-span-2"><p className="mb-1.5 text-sm font-medium text-ink-800">Photos</p><PhotoManager storeId={id} value={f.images} onChange={(images) => setF({ ...f, images })} /></div>
            <Input label="SKU" required value={f.sku} onChange={set("sku")} hint="Your own code, unique in this store" />
            <Input label="Price (Rs.)" required type="number" min="0" step="0.01" value={f.price} onChange={set("price")} />
            <Input label="Stock on hand" type="number" min="0" value={f.on_hand} onChange={set("on_hand")} />
            <label className="flex items-end gap-2 pb-2.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-ink-900" checked={f.publish} onChange={(e) => setF({ ...f, publish: e.target.checked })} />Show on storefront right away</label>
            <div className="md:col-span-2"><Button busy={busy}>{busy ? "Saving…" : "Save product"}</Button></div>
          </form>
        </Panel>
      )}

      <div className="mb-3">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search your products" placeholder="Search by name, description or SKU"
          className="w-full max-w-md rounded-lg border border-ink-200 bg-white px-3.5 py-2.5 text-sm placeholder:text-ink-400 focus:border-ink-700 focus:outline-none focus:ring-2 focus:ring-marigold-500/40" />
      </div>
      <Panel className="overflow-hidden">
        {live.length === 0 ? (
          q ? <div className="px-6 py-14 text-center"><p className="font-display text-xl font-semibold">No products match “{q}”</p><button className="mt-2 text-sm font-medium underline" onClick={() => setSearch("")}>Clear search</button></div>
          : <div className="px-6 py-14 text-center"><p className="font-display text-xl font-semibold">Your catalogue is empty</p><p className="mt-1 text-sm text-ink-500">Add a product to see it on your storefront.</p></div>
        ) : (
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-ink-50 text-ink-500"><tr><th className="px-5 py-3 font-medium">Product</th><th className="font-medium">Status</th><th className="font-medium">Price</th><th className="font-medium">On hand</th><th /></tr></thead>
            <tbody className="divide-y divide-ink-100">
              {live.flatMap((p) => p.variants.map((v, i) => [
                i === 0 && editing === p.id ? (
                  <tr key={`${p.id}-photos`} className="bg-ink-50"><td colSpan={5} className="px-5 py-4"><PhotoManager storeId={id} value={p.images} onChange={(imgs) => savePhotos(p, imgs)} /></td></tr>
                ) : null,
                <tr key={v.id} className="align-middle">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.images[0] ? <img src={mediaUrl(p.images[0])} alt="" className="h-full w-full object-cover" /> : <Placeholder text={p.title} className="!text-sm" />}
                      </div>
                      <div><p className="font-semibold">{i === 0 ? p.title : ""}</p><p className="text-xs text-ink-500">{v.sku}{p.variants.length > 1 ? ` · ${v.title}` : ""}</p>
                        {i === 0 && <button className="text-xs font-medium text-ink-700 underline underline-offset-2" onClick={() => setEditing(editing === p.id ? null : p.id)} aria-expanded={editing === p.id}>{p.images.length ? `${p.images.length} photo${p.images.length > 1 ? "s" : ""}` : "Add photos"}</button>}</div>
                    </div>
                  </td>
                  <td>{i === 0 && <Badge v={p.status} />}</td>
                  <td className="tnum">{formatPrice(v.price)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <input aria-label={`Stock for ${v.sku}`} type="number" min={v.reserved} defaultValue={v.on_hand}
                        className={`w-20 rounded-lg border px-2 py-1.5 tnum focus:outline-none focus:ring-2 focus:ring-marigold-500/40 ${v.track_inventory && v.on_hand - v.reserved <= LOW ? "border-magenta-600/50 bg-magenta-100/40" : "border-ink-200"}`}
                        onBlur={(e) => Number(e.target.value) !== v.on_hand && stock(v.id, e.target.value)} />
                      {v.reserved > 0 && <span className="text-xs text-ink-500">{v.reserved} reserved</span>}
                    </div>
                  </td>
                  <td className="px-5 text-right">{i === 0 && <button className="text-sm font-medium text-ink-700 underline underline-offset-2" onClick={() => toggle(p)}>{p.status === "published" ? "Unpublish" : "Publish"}</button>}</td>
                </tr>,
              ]))}
            </tbody>
          </table></div>
        )}
      </Panel>
    </>
  );
}
