"use client";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { Badge, Button, Card, ErrorText, Input } from "@/components/ui";
import { Product, formatPrice } from "@/lib/api";
import { call, useLoad } from "@/lib/client";

const blank = { title: "", description: "", image: "", sku: "", price: "", on_hand: "0", publish: true };

export default function Products() {
  const id = useStoreId();
  const { data, reload } = useLoad(() => call<Product[]>("/store/products", { storeId: id }), [id]);
  const [f, setF] = useState(blank);
  const [err, setErr] = useState("");
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      await call("/store/products", { storeId: id, body: {
        title: f.title, description: f.description, status: f.publish ? "published" : "draft",
        images: f.image ? [f.image] : [],
        variants: [{ sku: f.sku, price: f.price, on_hand: Number(f.on_hand) }],
      } });
      setF(blank); reload();
    } catch (e) { setErr((e as Error).message); }
  }

  async function stock(variantId: string, value: string) {
    try { await call(`/store/variants/${variantId}/stock`, { method: "PUT", storeId: id, body: { on_hand: Number(value) } }); reload(); }
    catch (e) { setErr((e as Error).message); }
  }

  async function toggle(p: Product) {
    await call(`/store/products/${p.id}`, { method: "PATCH", storeId: id, body: { status: p.status === "published" ? "draft" : "published" } });
    reload();
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        {data?.map((p) => (
          <Card key={p.id}>
            <div className="flex items-center justify-between">
              <h3 className="font-medium">{p.title}</h3>
              <div className="flex items-center gap-3"><Badge v={p.status} />
                {p.status !== "archived" && <button className="text-xs underline" onClick={() => toggle(p)}>{p.status === "published" ? "Unpublish" : "Publish"}</button>}
              </div>
            </div>
            <table className="mt-2 w-full text-sm">
              <tbody>
                {p.variants.map((v) => (
                  <tr key={v.id} className="border-t">
                    <td className="py-1.5 font-mono text-xs">{v.sku}</td>
                    <td>{v.title}</td>
                    <td>{formatPrice(v.price)}</td>
                    <td className="text-right">
                      <label className="text-xs text-gray-500">on hand{" "}
                        <input type="number" min={v.reserved} defaultValue={v.on_hand} className="w-20 rounded border px-2 py-1 text-sm text-gray-900"
                          onBlur={(e) => Number(e.target.value) !== v.on_hand && stock(v.id, e.target.value)} />
                      </label>
                      {v.reserved > 0 && <span className="ml-2 text-xs text-gray-500">{v.reserved} reserved</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ))}
        {data?.length === 0 && <p className="text-gray-600">No products yet.</p>}
      </div>
      <Card className="h-fit">
        <h2 className="mb-3 font-semibold">Add product</h2>
        <form onSubmit={create} className="space-y-3">
          <Input label="Title" required value={f.title} onChange={set("title")} />
          <label className="block text-sm"><span className="mb-1 block font-medium text-gray-700">Description</span>
            <textarea className="w-full rounded-md border border-gray-300 px-3 py-2" rows={3} value={f.description} onChange={set("description")} /></label>
          <Input label="Image URL" type="url" value={f.image} onChange={set("image")} />
          <div className="grid grid-cols-2 gap-2">
            <Input label="SKU" required value={f.sku} onChange={set("sku")} />
            <Input label="Price" required type="number" min="0" step="0.01" value={f.price} onChange={set("price")} />
          </div>
          <Input label="Stock on hand" type="number" min="0" value={f.on_hand} onChange={set("on_hand")} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.publish} onChange={(e) => setF({ ...f, publish: e.target.checked })} /> Publish now</label>
          <ErrorText>{err}</ErrorText>
          <Button className="w-full">Create product</Button>
        </form>
      </Card>
    </div>
  );
}
