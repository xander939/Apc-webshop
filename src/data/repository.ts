import type { Catalog, Category, Product, ProductImage, SiteContent } from "./types";

/**
 * Single read path for storefront data.
 * Today this loads the JSON documents copied from `data/`.
 * Later the same functions can call `/api/catalog` and `/api/site`,
 * or `VITE_CATALOG_URL` / `VITE_SITE_URL`, without changing pages.
 */
const CATALOG_URL = import.meta.env.VITE_CATALOG_URL || "/data/catalog.json";
const SITE_URL = import.meta.env.VITE_SITE_URL || "/data/site.json";
const SCHEMA_VERSION = 1;

let catalogPromise: Promise<Catalog> | null = null;
let sitePromise: Promise<SiteContent> | null = null;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Kon ${url} niet laden (${response.status})`);
  }
  return response.json() as Promise<T>;
}

function assertSchema(label: string, schemaVersion: number) {
  if (schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`${label} heeft schemaversie ${schemaVersion}, verwacht ${SCHEMA_VERSION}`);
  }
}

export function loadCatalog(): Promise<Catalog> {
  catalogPromise ??= fetchJson<Catalog>(CATALOG_URL).then((catalog) => {
    assertSchema("Catalogus", catalog.schemaVersion);
    return catalog;
  });
  return catalogPromise;
}

export function loadSite(): Promise<SiteContent> {
  sitePromise ??= fetchJson<SiteContent>(SITE_URL).then((site) => {
    assertSchema("Sitegegevens", site.schemaVersion);
    return site;
  });
  return sitePromise;
}

/** Original photo URL. Prefers a future CDN `src`, then the live shop `sourceUrl`. */
export function originalImageSrc(image: ProductImage): string {
  const raw = /^https?:\/\//.test(image.src) ? image.src : image.sourceUrl || image.src;
  if (!/^https?:\/\//.test(raw)) return raw;
  try {
    const url = new URL(raw);
    url.pathname = url.pathname
      .split("/")
      .map((part) => encodeURIComponent(decodeURIComponent(part)))
      .join("/");
    return url.toString();
  } catch {
    return raw;
  }
}

/** Full image for the product page. Prefers the lifestyle render. */
export function productImage(product: Product): string | null {
  if (product.renderImage) return product.renderImage;
  return product.images[0] ? originalImageSrc(product.images[0]) : null;
}

/** Card and thumbnail image. Uses the smaller render when one was imported. */
export function productCardImage(product: Product): string | null {
  if (product.renderThumb || product.renderImage) return product.renderThumb ?? product.renderImage;
  return product.images[0] ? originalImageSrc(product.images[0]) : null;
}

export function productGallery(product: Product): { src: string; thumb: string; alt: string; original: boolean }[] {
  const photos = product.images.map((image) => {
    const src = originalImageSrc(image);
    return {
      src,
      thumb: src,
      alt: image.alt || product.name,
      original: true,
    };
  });
  if (!product.renderImage) return photos;
  return [
    {
      src: product.renderImage,
      thumb: product.renderThumb ?? product.renderImage,
      alt: product.name,
      original: false,
    },
    ...photos,
  ];
}

export function formatPrice(cents: number | null): string {
  if (cents == null) return "Prijs op aanvraag";
  return new Intl.NumberFormat("nl-BE", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

export function getProduct(catalog: Catalog, slug: string): Product | undefined {
  return catalog.products.find((product) => product.slug === slug);
}

export function getCategory(catalog: Catalog, slug: string): Category | undefined {
  return catalog.categories.find((category) => category.slug === slug);
}

export function rootCategories(catalog: Catalog): Category[] {
  return catalog.categories.filter((category) => category.inNavigation && category.parentSlug === null);
}

export function childCategories(catalog: Catalog, slug: string): Category[] {
  const category = getCategory(catalog, slug);
  if (!category) return [];
  return category.childSlugs
    .map((child) => getCategory(catalog, child))
    .filter((child): child is Category => Boolean(child));
}

export function categoryTrail(catalog: Catalog, slug: string): Category[] {
  const trail: Category[] = [];
  let current = getCategory(catalog, slug);
  while (current) {
    trail.unshift(current);
    current = current.parentSlug ? getCategory(catalog, current.parentSlug) : undefined;
  }
  return trail;
}

/** Lifestyle render for a homepage category tile, including products in child categories. */
export function categoryCardImage(catalog: Catalog, slug: string): string | null {
  const seen = new Set<string>();
  const queue = [slug];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || seen.has(current)) continue;
    seen.add(current);
    const category = getCategory(catalog, current);
    if (!category) continue;
    for (const product of productsForCategory(catalog, current)) {
      if (product.renderImage) return product.renderThumb ?? product.renderImage;
    }
    queue.push(...category.childSlugs);
  }
  return getCategory(catalog, slug)?.image ?? null;
}

export function productsForCategory(catalog: Catalog, slug: string): Product[] {
  const category = getCategory(catalog, slug);
  if (!category) return [];
  const bySlug = new Map(catalog.products.map((product) => [product.slug, product]));
  return category.productSlugs
    .map((productSlug) => bySlug.get(productSlug))
    .filter((product): product is Product => Boolean(product));
}

export function searchProducts(catalog: Catalog, query: string): Product[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const scored = catalog.products
    .map((product) => {
      const name = product.name.toLowerCase();
      const sku = product.sku.toLowerCase();
      const description = product.description.join(" ").toLowerCase();
      let score = 0;
      if (name.includes(needle)) score += 3;
      if (sku.includes(needle)) score += 2;
      if (description.includes(needle)) score += 1;
      return { product, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.product.shopPosition - b.product.shopPosition);
  return scored.map((item) => item.product);
}

export function shopProducts(catalog: Catalog): Product[] {
  const bySlug = new Map(catalog.products.map((product) => [product.slug, product]));
  return catalog.shopOrder
    .map((slug) => bySlug.get(slug))
    .filter((product): product is Product => Boolean(product));
}
