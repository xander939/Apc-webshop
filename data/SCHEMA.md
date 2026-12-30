# APC catalog schema

The storefront never reads crawled HTML and never stores product copy in React components.

There is one editable source:

- `data/catalog.json` — products, categories, shop order
- `data/site.json` — brand, stores, homepage copy, page texts

`npm run dev` and `npm run build` copy those files to `public/data/` so the browser can fetch them. The frontend reads them only through `src/data/repository.ts` (`loadCatalog`, `loadSite`).

A later admin UI or API should write the same records. Point the repository at `/api/catalog` and `/api/site`, or set `VITE_CATALOG_URL` and `VITE_SITE_URL`. Pages do not need a rewrite.

## Catalog (`schemaVersion` 1)

### Product

| Field | Meaning |
| --- | --- |
| `id` | Stable product id from the current shop |
| `slug` | URL slug, also used at `/shop/:slug` when it is not a category |
| `name` | Product name |
| `sku` | Article number |
| `priceCents` | Price in euro cents, VAT included. `null` means price on request |
| `compareAtPriceCents` | Previous price when the source showed one, otherwise `null` |
| `currency` | `EUR` |
| `vatIncluded` | `true` |
| `description` | Paragraphs of the product description |
| `images` | Original photos. `src` is the path a future backend or CDN can serve. `sourceUrl` is the current photo on autopartscenter.be. `role` is `primary` or `gallery`. The product page shows the lifestyle render first, then these originals. |
| `imageStatus` | `migrated` or `missing` |
| `renderImage` | AI lifestyle render. When set, listings and the product page use it as the main image. Original photos stay in `images` |
| `renderThumb` | Smaller WebP of the same render for cards, search, and gallery thumbnails |
| `categorySlugs` | Categories that list this product |
| `breadcrumb` | Category trail shown on the product page |
| `shopPosition` | Position in the shop listing |
| `sourceUrl` | Original product URL |
| `stockByStore` | Optional stock per store id. Each entry has `status` (`in_stock`, `order`, `unknown`), `quantity` (or `null`), and `label`. When the field or a store is missing, the shop shows the preview label `Op voorraad` from `site.pickup.inStockLabel`. A later stock API fills this map. |

### Category

| Field | Meaning |
| --- | --- |
| `slug` | Category slug |
| `name` | Navigation label |
| `parentSlug` | Parent category, or `null` for a top-level shop category |
| `childSlugs` | Direct children |
| `productSlugs` | Products listed on that category page |
| `image` | Category image, or `null` |
| `inNavigation` | Whether the category appears in the shop menu |

## Site

`data/site.json` holds brand (including `slogan` and `subslogan`), contact, stores, opening hours, homepage highlights, promises, footer note, short UI copy, homepage blocks, commerce preview settings, login and account copy, newsletter and popup settings, the monthly deal countdown, the monthly campaign band, seasonal campaign pages, bundles, merchandising rules, alert copy, a hidden loyalty placeholder, Google review scores, pickup copy, the Louego rental block, montage and appointment copy, SEO titles, integration provider names, migrated page texts, and media paths. The free-shipping amount, newsletter welcome discount, bundle discount, deal countdown, and monthly campaign discounts are preview settings, not confirmed shop rules. See `INTEGRATIONS.md`.

### Monthly campaigns

`monthlyCampaigns` drives the full-width “Actie van de maand” band under the header search on every page. A later admin edits this same block. The shop reads it through `src/services/promotions.ts`.

| Field | Meaning |
| --- | --- |
| `label` | Band label, `Actie van de maand` |
| `ctaLabel` | Button text on the band |
| `exampleNote` | Internal note kept in the data. The shop does not display it. |
| `discountsAreExamples` | Internal flag. When `true`, campaign discounts are still examples. The shop does not display a badge for it. |
| `overrideMonth` | `1`–`12` forces that month. `null` uses the current calendar month. The preview site sets `1` so January is shown. |
| `items` | One campaign per month. July and August share one item with `months: [7, 8]`. |

Each item has `id`, `months`, `title`, `description`, `categorySlug`, `searchQuery`, optional `searchTerms`, and `enabled`. The call to action opens `/shop/:categorySlug` when that category exists in `data/catalog.json`. Otherwise it opens `/shop?actie=maand`, and the filter unions `searchTerms` with `searchQuery`. The shop filter chip `Actie van de maand` uses the same mapping. The campaign has no countdown and no end-date timer.

### Pickup, rental, montage, SEO

| Block | What it controls |
| --- | --- |
| `pickup` | Store picker copy, the preview stock label, and the “klaar om af te halen” sentences. `readyTomorrow` is used when the next pickup day is tomorrow. `readyOn` is used when Saturday and Sunday are skipped. Pickup from 13:00 is offered on the next Monday–Friday. |
| `rental.categorySlugs` | Categories whose product pages show “Liever huren?” and the Louego link. |
| `montage.categorySlugs` | Categories that offer “Montage in de winkel” at price `op aanvraag`. `dakdragers` and `ruitenwissers` are listed for later; those categories are not in the migrated catalog. |
| `montage.excludeCategorySlugs` | Categories that never show montage, even under a parent that does. |
| `appointments` | Appointment form copy and the preview time slots. Sunday is closed. |
| `seo` | Site name, public site URL, title templates, and per-page titles and descriptions. |

## Later admin and API

Keep writes on these documents. Do not add a second product list in components, CSS, or page templates. The cart stores only `productId`, `slug`, and `quantity`, and looks the live price and name up from the catalog.
