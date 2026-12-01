export const SERVER_API = process.env.API_URL ?? "http://localhost:8000";
export const BROWSER_API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Variant = { id: string; sku: string; title: string; price: string; options: Record<string, string>; on_hand: number; reserved: number; track_inventory: boolean };
export type Product = { id: string; title: string; slug: string; description: string; status: "draft" | "published" | "archived"; images: string[]; variants: Variant[]; collection_ids: string[] };
export type Store = { id: string; name: string; slug: string; status: "pending" | "active" | "suspended"; currency: string; theme: { primary?: string; tagline?: string } };
export type MyStore = Store & { role: "owner" | "manager" | "staff" };
export type Domain = { id: string; host: string; verified: boolean; verification_token: string };
export type Member = { user_id: string; email: string; full_name: string; role: string };
export type User = { id: string; email: string; full_name: string; is_platform_admin: boolean };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function formatPrice(amount: string | number, currency = "NPR") {
  return `${currency === "NPR" ? "Rs." : currency} ${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
}

/** Server-side storefront fetch; tenant is resolved by the API from the Host header. */
export async function storefront<T>(path: string, host: string): Promise<T | null> {
  const r = await fetch(`${SERVER_API}/v1/public${path}`, { headers: { "X-Store-Host": host }, next: { revalidate: 30 } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`API ${r.status}`);
  return r.json();
}
