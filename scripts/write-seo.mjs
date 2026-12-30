import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(readFileSync(resolve(root, "data/catalog.json"), "utf8"));
const site = JSON.parse(readFileSync(resolve(root, "data/site.json"), "utf8"));
const base = String(site.seo.siteUrl).replace(/\/$/, "");

const paths = [
  "/",
  "/shop",
  "/zoeken",
  "/winkelmandje",
  "/afrekenen",
  "/afspraak",
  "/login",
  "/account",
  "/pakketten",
  "/contact",
  "/over-ons",
  "/verhuur",
  "/levering",
  "/betaalwijze",
  "/retourneren",
  "/voorwaarden",
  "/privacy",
  ...site.campaigns.items.map((campaign) => `/campagne/${campaign.slug}`),
  ...catalog.categories.map((category) => `/shop/${category.slug}`),
  ...catalog.products.map((product) => `/shop/${product.slug}`),
];

const urls = [...new Set(paths)]
  .map((path) => `  <url><loc>${base}${path}</loc></url>`)
  .join("\n");

writeFileSync(
  resolve(root, "public/sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
);
writeFileSync(resolve(root, "public/robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
