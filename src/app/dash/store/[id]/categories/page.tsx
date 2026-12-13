"use client";
import { useState } from "react";
import { useStoreId } from "@/components/StoreShell";
import { useToasts } from "@/components/list";
import { PremiumTag } from "@/components/PlanSummary";
import { Button, Empty, ErrorText, PageHeader, Panel, SkelRows } from "@/components/ui";
import { Collection, MyStore } from "@/lib/api";
import { call, useLoad } from "@/lib/client";
import { locked, useStorePlan } from "@/lib/plans";
import { dash, storefrontUrl } from "@/lib/routes";
import { useConfirm } from "@/components/ConfirmDialog";

const input = "h-10 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm outline-none focus:border-ink-900 focus:ring-4 focus:ring-marigold-500/25";

function CategoryRow({ c, storeId, slug, canEdit, onChanged, toast }: {
  c: Collection; storeId: string; slug: string | undefined; canEdit: boolean; onChanged: () => void; toast: (t: string, tone?: "ok" | "err") => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(c.title);
  const [busy, setBusy] = useState(false);
  const { ask: askConfirm, dialog: confirmDialog } = useConfirm();
  const n = c.products ?? 0, pub = c.published ?? 0;

  const rename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || title.trim() === c.title) { setEditing(false); return; }
    setBusy(true);
    try { await call(`/store/collections/${c.id}`, { method: "PATCH", storeId, body: { title: title.trim() } }); toast("Category renamed"); setEditing(false); onChanged(); }
    catch (x) { toast((x as Error).message, "err"); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await askConfirm({ title: `Delete "${c.title}"?`, message: n ? `Its ${n} product${n === 1 ? "" : "s"} stay in your store, just without this category.` : undefined, confirmLabel: "Delete", danger: true }))) return;
    setBusy(true);
    try { await call(`/store/collections/${c.id}`, { method: "DELETE", storeId }); toast(`"${c.title}" deleted`); onChanged(); }
    catch (x) { toast((x as Error).message, "err"); setBusy(false); }
  };

  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3.5">
      {confirmDialog}
      {editing ? (
        <form onSubmit={rename} className="flex min-w-0 flex-1 gap-2">
          <input autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (setTitle(c.title), setEditing(false))} aria-label="Category name" className={input} />
          <Button busy={busy} type="submit">Save</Button>
          <Button variant="ghost" type="button" onClick={() => { setTitle(c.title); setEditing(false); }}>Cancel</Button>
        </form>
      ) : (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{c.title}</span>
            <span className="text-xs text-ink-500">{n ? `${n} product${n === 1 ? "" : "s"} · ${pub} visible in your store` : "No products yet"}</span>
          </span>
          <a href={dash(`/store/${storeId}/products?collection=${c.id}`)} className="text-sm font-semibold text-ink-600 hover:underline">View products</a>
          {slug && pub > 0 && <a href={`${storefrontUrl(slug)}/?category=${c.slug}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-ink-600 hover:underline">In store ↗</a>}
          {canEdit && <>
            <Button variant="ghost" onClick={() => setEditing(true)}>Rename</Button>
            <Button variant="ghost" busy={busy} onClick={remove}>Delete</Button>
          </>}
        </>
      )}
    </li>
  );
}

export default function Categories() {
  const id = useStoreId();
  const { data, error, reload } = useLoad(() => call<Collection[]>("/store/collections", { storeId: id }), [id]);
  const { data: stores } = useLoad(() => call<MyStore[]>("/stores/mine"));
  const store = stores?.find((s) => s.id === id);
  const canEdit = store ? store.role !== "staff" : false;
  const noCreate = locked(useStorePlan(id), "collections");
  const { toast, toasts } = useToasts();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try { await call("/store/collections", { storeId: id, body: { title: title.trim() } }); toast(`"${title.trim()}" added`); setTitle(""); reload(); }
    catch (x) { toast((x as Error).message, "err"); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Categories" sub="Group your products so customers can browse and filter by them. A product can be in more than one category." />
      <ErrorText>{error}</ErrorText>

      {canEdit && (
        <Panel className="mb-5 p-4">
          <form onSubmit={add} className="flex flex-wrap items-center gap-2">
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} disabled={noCreate} placeholder={noCreate ? "Creating categories is a premium feature" : "New category, e.g. Kurtas"} aria-label="New category name" className={`${input} min-w-[220px] flex-1 disabled:bg-ink-50`} />
            <Button type="submit" busy={busy} disabled={noCreate || !title.trim()}>Add category{noCreate && <PremiumTag />}</Button>
          </form>
          {noCreate && <p className="mt-2 text-xs text-ink-500">Your plan doesn&apos;t include creating categories. You can still rename and delete existing ones. See Billing to compare plans.</p>}
        </Panel>
      )}

      <Panel className="overflow-hidden">
        {!data ? <SkelRows rows={4} avatar={false} label="Loading categories" />
          : data.length === 0 ? <Empty icon="box" title="No categories yet" text="Add one above, or create them while editing a product." />
            : <ul className="divide-y divide-ink-100">{data.map((c) => <CategoryRow key={c.id + c.title} c={c} storeId={id} slug={store?.slug} canEdit={canEdit} onChanged={reload} toast={toast} />)}</ul>}
      </Panel>
      <p className="mt-3 text-xs text-ink-500">Renaming keeps the category&apos;s link, so links you&apos;ve shared keep working. To show categories as a filter in your store, turn on Category under Brand and theme.</p>
      {toasts}
    </div>
  );
}
