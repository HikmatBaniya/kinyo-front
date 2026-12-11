import { Facets, FilterSettings } from "./api";

/** Which controls are worth showing: the owner's choice, minus anything that wouldn't narrow anything down. */
export function visibleFilters(s: FilterSettings, f: Facets) {
  const cats = f.collections.length >= 2 || (f.collections.length === 1 && f.collections[0].count < f.total_all);
  return {
    category: s.category && cats,
    price: s.price && f.price_min !== null && Number(f.price_min) < Number(f.price_max),
    stock: s.stock && f.in_stock_count > 0 && f.in_stock_count < f.total_all,
    sale: s.sale && f.on_sale_count > 0,
    sort: s.sort && f.total_all > 1,
  };
}
