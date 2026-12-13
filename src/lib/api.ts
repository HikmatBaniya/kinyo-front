export const SERVER_API = process.env.API_URL ?? "http://localhost:8000";
export const BROWSER_API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Variant = {
  id: string; sku: string; title: string; price: string;
  /** Regular price while on sale (`price` is then the sale price). */
  compare_at_price: string | null; cost_price: string | null;
  options: Record<string, string>; on_hand: number; reserved: number; track_inventory: boolean;
};
export type ProductStatus = "draft" | "published" | "archived";
export type Product = {
  id: string; title: string; slug: string; short_description: string; description: string; brand: string; tags: string[];
  featured: boolean; status: ProductStatus; images: string[]; variants: Variant[]; collection_ids: string[];
  created_at: string; updated_at: string | null;
};
export type StorefrontCardProduct = {
  id: string; title: string; slug: string; images: string[];
  variants: Pick<Variant, "id" | "price" | "on_hand" | "reserved" | "track_inventory">[];
};
export type ProductPage = { items: Product[]; total: number; counts: Record<ProductStatus | "all", number>; brands: string[]; tags: string[] };
export type Collection = { id: string; title: string; slug: string; products?: number; published?: number };
import type { DesignOverrides, TemplateId } from "./design";
export type Template = TemplateId;
export type FilterSettings = { enabled: boolean; category: boolean; price: boolean; stock: boolean; sale: boolean; sort: boolean };
export const DEFAULT_FILTERS: FilterSettings = { enabled: false, category: true, price: true, stock: true, sale: true, sort: true };
export type Facets = { total: number; total_all: number; collections: { slug: string; title: string; count: number }[]; price_min: string | null; price_max: string | null; on_sale_count: number; in_stock_count: number };
export type HeaderDisplay = "both" | "logo" | "name";
export type Theme = { design?: DesignOverrides; header?: HeaderDisplay; filters?: Partial<FilterSettings>; template?: Template; primary?: string; tagline?: string; banner_url?: string | null; banner_title?: string; banner_subtitle?: string; banner_cta?: string; banner_layout?: BannerLayout; banner_height?: BannerHeight; banner_align?: "left" | "center"; banner_shade?: "dark" | "light" | "none" };
export type BannerLayout = "card" | "full" | "split" | "below";
export type BannerHeight = "short" | "medium" | "tall";
export type PaymentMode = "cod" | "khalti" | "both";
export type Store = { id: string; name: string; slug: string; status: "pending" | "active" | "suspended"; currency: string; theme: Theme; logo_url: string | null; shipping_fee: string; free_shipping_over: string | null; payment_mode?: PaymentMode; khalti_enabled?: boolean; khalti_public_key?: string | null };
export type MyStore = Store & { role: "owner" | "manager" | "staff" };
export type CartLine = { variant_id: string; product_title: string; product_slug: string; variant_title: string; image: string | null; unit_price: string; quantity: number; line_total: string; available: number | null; ok: boolean };
export type Cart = { token: string; lines: CartLine[]; subtotal: string; discount: string; shipping: string; total: string; free_shipping_over: string | null; count: number; coupon_code: string | null; coupon_note: string | null; coupon_ok: boolean };
export type OrderStatus = "pending" | "confirmed" | "out_for_delivery" | "delivered" | "cancelled";
export type OrderItem = { product_title: string; variant_title: string; sku: string; image: string | null; unit_price: string; quantity: number; line_total: string };
export type Order = { id: string; number: number; status: OrderStatus; payment_status: "unpaid" | "paid"; payment_method?: "cod" | "khalti"; payment_checkout_url?: string | null; customer_name: string; phone: string; email: string | null; address: string; city: string; notes: string; subtotal: string; discount: string; coupon_code: string | null; shipping: string; total: string; created_at: string; items: OrderItem[] };
export type CouponStatus = "active" | "paused" | "scheduled" | "expired" | "used_up";
export type Coupon = { id: string; code: string; kind: "percent" | "fixed"; value: string; max_discount: string | null; min_subtotal: string | null; usage_limit: number | null; used_count: number; starts_at: string | null; expires_at: string | null; active: boolean; status: CouponStatus; summary: string; created_at: string };
export type OrderPage = { items: Order[]; total: number; counts: Record<OrderStatus | "all" | "open", number>; to_collect: string; delivered_value: string; cities: string[] };
export type Overview = { pending_orders: number; open_orders: number; revenue: string; published: number; drafts: number; low_stock: number };
export type Role = "owner" | "manager" | "staff";
export type Member = { user_id: string; email: string; full_name: string; role: Role; joined_at: string | null };
export type InviteStatus = "pending" | "expired" | "accepted" | "declined" | "revoked";
export type Invitation = {
  id: string; email: string; role: Role; status: InviteStatus; created_at: string; expires_at: string;
  last_sent_at: string | null; send_count: number; email_error: string | null; invited_by_name: string | null; link: string | null;
};
export type AddMemberResult = { kind: "added" | "invited"; member: Member | null; invitation: Invitation | null; email_sent: boolean };
export type User = {
  id: string; email: string; full_name: string; is_platform_admin: boolean;
  avatar_url: string | null; has_password: boolean; google_linked: boolean; password_changed_at: string | null; created_at: string | null;
};

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function formatPrice(amount: string | number, currency = "NPR") {
  return `${currency === "NPR" ? "Rs." : currency} ${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Server-side storefront fetch; the API resolves the tenant from the slug (path mode) or Host (subdomain mode). */
export async function storefront<T>(path: string, ctx: { host: string; slug: string | null; draft?: string | null }): Promise<T | null> {
  const headers: Record<string, string> = ctx.slug ? { "X-Store-Slug": ctx.slug } : { "X-Store-Host": ctx.host };
  if (ctx.draft) headers["X-Page-Draft"] = ctx.draft;
  // Cache public storefront reads briefly at the Next.js edge/server, with tenant identity in the
  // request headers. Preview requests stay uncached so draft changes appear immediately.
  const options = ctx.draft ? { headers, cache: "no-store" as const } : { headers, next: { revalidate: 30 } };
  const r = await fetch(`${SERVER_API}/v1/public${path}`, options);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`API ${r.status}`);
  return r.json();
}

/** Uploaded photos are stored as `/media/...` on the API; external links pass through. */
export const mediaUrl = (src: string) => (src.startsWith("/media/") ? `${BROWSER_API}${src}` : src);

/** Use Next's image optimizer for our API/Supabase media; untrusted external URLs stay direct. */
export function optimizedMediaSrcSet(src: string): string | undefined {
  const absolute = mediaUrl(src);
  try {
    const url = new URL(absolute);
    const apiHosts = [SERVER_API, BROWSER_API].flatMap((base) => {
      try { return [new URL(base).host]; } catch { return []; }
    });
    const trusted = apiHosts.includes(url.host) || (url.protocol === "https:" && url.hostname.endsWith(".supabase.co"));
    if (!trusted) return undefined;
    return [256, 384, 640, 828, 1080, 1200, 1920]
      .map((width) => `/_next/image?url=${encodeURIComponent(absolute)}&w=${width}&q=75 ${width}w`)
      .join(", ");
  } catch {
    return undefined;
  }
}

export type AnalyticsPoint = { date: string; orders: number; sales: number; visitors: number };
export type AnalyticsTotals = { sales: number; orders: number; visitors: number; avg_order: number; conversion: number | null };
export type Analytics = AnalyticsTotals & {
  days: number; from: string; to: string; prev_from: string; prev_to: string; bucket: "day" | "week";
  units: number; collected: number; to_collect: number; previous: AnalyticsTotals;
  delta: Record<"sales" | "orders" | "visitors" | "avg_order" | "conversion", number | null>;
  series: AnalyticsPoint[]; series_prev: AnalyticsPoint[];
  status: Record<string, number>;
  top_products: { title: string; units: number; revenue: number; orders: number; image: string | null }[];
  top_cities: { city: string; orders: number; sales: number }[];
  top_pages: { path: string; visitors: number }[];
  customers: { new: number; returning: number };
  funnel: { visitors: number; product_viewers: number; orders: number };
  heatmap: { dow: number; hour: number; orders: number }[];
};

export type Customer = {
  key: string; name: string; phone: string; email: string | null; city: string; address: string;
  orders: number; live_orders: number; open_orders: number; spent: string; to_collect: string; first_order: string; last_order: string;
};
export type CustomerSegment = "repeat" | "new" | "open" | "inactive" | "one_time";
export type CustomerPage = {
  items: Customer[]; total: number; counts: Record<CustomerSegment | "all", number>; cities: string[];
  summary: { customers: number; repeat: number; new_30d: number; repeat_rate: number; avg_spent: string };
};
export type CustomerDetail = Customer & { orders_list: Order[]; top_products: { product_title: string; qty: number; spent: string; image: string | null }[]; addresses: string[] };
