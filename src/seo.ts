import type { Catalog, Product, SiteContent } from "./data/types";
import { getCategory, getProduct, originalImageSrc } from "./data/repository";
import { campaignBySlug } from "./services/promotions";

export type PageSeo = {
  title: string;
  description: string;
  image: string;
  type: "website" | "product";
};

function clip(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

function absolute(site: SiteContent, path: string): string {
  if (path.startsWith("http")) return path;
  return `${site.seo.siteUrl.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

export function seoForLocation(catalog: Catalog, site: SiteContent, pathname: string, search: string): PageSeo {
  const pages = site.seo.pages;
  const fallback: PageSeo = {
    title: site.seo.defaultTitle,
    description: site.seo.defaultDescription,
    image: absolute(site, site.brand.logo),
    type: "website",
  };

  const shopSlug = pathname.startsWith("/shop/") ? pathname.slice("/shop/".length) : "";
  if (shopSlug) {
    const category = getCategory(catalog, shopSlug);
    if (category) {
      return {
        title: fill(site.seo.categoryTitle, { name: category.name }),
        description: clip(fill(site.seo.categoryDescription, { name: category.name })),
        image: absolute(site, category.image || site.brand.logo),
        type: "website",
      };
    }
    const product = getProduct(catalog, shopSlug);
    if (product) return productSeo(site, product);
    return { ...fallback, title: pages.notFound.title, description: pages.notFound.description };
  }

  if (pathname.startsWith("/campagne/")) {
    const campaign = campaignBySlug(site, pathname.slice("/campagne/".length));
    if (!campaign) return { ...fallback, title: pages.notFound.title, description: pages.notFound.description };
    return {
      title: fill(site.seo.campaignTitle, { name: campaign.title }),
      description: clip(campaign.text),
      image: absolute(site, campaign.image || site.brand.logo),
      type: "website",
    };
  }

  if (pathname === "/zoeken") {
    const query = new URLSearchParams(search).get("q")?.trim();
    return {
      title: query ? fill(site.seo.searchTitle, { query }) : pages.search.title,
      description: pages.search.description,
      image: fallback.image,
      type: "website",
    };
  }

  const page = pages[pathname] ?? (pathname === "/" ? pages["/"] : undefined);
  if (!page) return { ...fallback, title: pages.notFound.title, description: pages.notFound.description };
  return {
    title: page.title,
    description: page.description,
    image: fallback.image,
    type: "website",
  };
}

function productSeo(site: SiteContent, product: Product): PageSeo {
  const description = product.description[0] || fill(site.seo.productDescription, { name: product.name });
  const image = product.renderImage || (product.images[0] ? originalImageSrc(product.images[0]) : "") || site.brand.logo;
  return {
    title: fill(site.seo.productTitle, { name: product.name }),
    description: clip(description),
    image: absolute(site, image),
    type: "product",
  };
}

function upsertMeta(selector: string, attributes: Record<string, string>) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    document.head.appendChild(element);
  }
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
}

function upsertLink(rel: string, href: string) {
  let element = document.head.querySelector(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", rel);
    document.head.appendChild(element);
  }
  element.setAttribute("href", href);
}

export function applyPageSeo(site: SiteContent, seo: PageSeo, pathname: string, search: string) {
  const url = `${site.seo.siteUrl.replace(/\/$/, "")}${pathname}${search}`;
  document.title = seo.title;
  upsertMeta('meta[name="description"]', { name: "description", content: seo.description });
  upsertMeta('meta[property="og:title"]', { property: "og:title", content: seo.title });
  upsertMeta('meta[property="og:description"]', { property: "og:description", content: seo.description });
  upsertMeta('meta[property="og:type"]', { property: "og:type", content: seo.type });
  upsertMeta('meta[property="og:url"]', { property: "og:url", content: url });
  upsertMeta('meta[property="og:image"]', { property: "og:image", content: seo.image });
  upsertMeta('meta[property="og:locale"]', { property: "og:locale", content: "nl_BE" });
  upsertMeta('meta[property="og:site_name"]', { property: "og:site_name", content: site.seo.siteName });
  upsertMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary_large_image" });
  upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: seo.title });
  upsertMeta('meta[name="twitter:description"]', { name: "twitter:description", content: seo.description });
  upsertLink("canonical", url);
}
