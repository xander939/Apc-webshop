import type { Catalog, IntegrationConfig, Product, SiteContent, Store, StoreStock } from "../data/types";
import { recordPreview } from "./previewStore";

const WEEKDAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const MONTHS = [
  "januari",
  "februari",
  "maart",
  "april",
  "mei",
  "juni",
  "juli",
  "augustus",
  "september",
  "oktober",
  "november",
  "december",
];

/** Monday–Friday. Saturday closes at 13:00, so pickup from 13:00 skips the weekend. */
export function isPickupDay(date: Date): boolean {
  const day = date.getDay();
  return day >= 1 && day <= 5;
}

export function nextPickupReadyAt(now = new Date()): Date {
  const ready = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 13, 0, 0, 0);
  while (!isPickupDay(ready)) {
    ready.setDate(ready.getDate() + 1);
  }
  return ready;
}

export function formatPickupReady(site: SiteContent, now = new Date()): string {
  const ready = nextPickupReadyAt(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const isTomorrow =
    ready.getFullYear() === tomorrow.getFullYear() &&
    ready.getMonth() === tomorrow.getMonth() &&
    ready.getDate() === tomorrow.getDate();
  if (isTomorrow) return site.pickup.readyTomorrow;
  return site.pickup.readyOn
    .replace("{weekday}", WEEKDAYS[ready.getDay()])
    .replace("{day}", String(ready.getDate()))
    .replace("{month}", MONTHS[ready.getMonth()]);
}

export function storeById(site: SiteContent, storeId: string | null | undefined): Store | undefined {
  if (!storeId) return undefined;
  return site.stores.find((store) => store.id === storeId);
}

export function storeAddress(store: Store): string {
  return `${store.name} – ${store.street}`;
}

export function productInCategories(catalog: Catalog, product: Product, slugs: string[], exclude: string[] = []): boolean {
  if (slugs.length === 0) return false;
  const wanted = new Set(slugs);
  const blocked = new Set(exclude);
  const seen = new Set<string>();
  const queue = [...product.categorySlugs];
  while (queue.length > 0) {
    const slug = queue.pop()!;
    if (seen.has(slug)) continue;
    seen.add(slug);
    if (blocked.has(slug)) return false;
    if (wanted.has(slug)) return true;
    const category = catalog.categories.find((item) => item.slug === slug);
    if (category?.parentSlug) queue.push(category.parentSlug);
  }
  return product.categorySlugs.some((slug) => wanted.has(slug) && !blocked.has(slug));
}

export function storeStock(product: Product, storeId: string, site: SiteContent): StoreStock {
  const recorded = product.stockByStore?.[storeId];
  if (recorded) return recorded;
  return {
    status: "in_stock",
    quantity: null,
    label: site.pickup.inStockLabel,
    mock: true,
  };
}

export function pickupPromise(product: Product, storeId: string, site: SiteContent, now = new Date()): string {
  const stock = storeStock(product, storeId, site);
  if (stock.status === "in_stock") return formatPickupReady(site, now);
  return site.pickup.orderNote;
}

export type PickupNotice = {
  storeId: string;
  email: string;
  phone: string;
  readyLabel: string;
  productIds: string[];
};

export type PickupNoticeResult = { ok: boolean; message: string };

export interface PickupNoticeAdapter {
  notifyReady(input: PickupNotice): Promise<PickupNoticeResult>;
}

const previewAdapter: PickupNoticeAdapter = {
  async notifyReady(input) {
    recordPreview("pickup-ready", input);
    return {
      ok: true,
      message: "Preview: de melding ‘klaar om af te halen’ is bewaard in de browser. Er is nog geen e-mail of sms verstuurd.",
    };
  },
};

/**
 * TODO: when integrations.pickupNotice.provider is "api", POST to /api/notifications/pickup-ready.
 * Send e-mail and SMS on the server. Do not put provider keys in site.json or the browser.
 */
export function getPickupNoticeAdapter(config: IntegrationConfig["pickupNotice"]): PickupNoticeAdapter {
  if (config.provider === "api") {
    return {
      async notifyReady(input) {
        recordPreview("pickup-ready-unwired", input);
        return {
          ok: false,
          message: "Preview: de afhaalmelding staat op api, maar de e-mail- en sms-koppeling is nog niet gebouwd.",
        };
      },
    };
  }
  return previewAdapter;
}
