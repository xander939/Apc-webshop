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
| `images` | Photos. `role` is `primary` or `gallery` |
| `imageStatus` | `migrated` or `missing` |
| `renderImage` | AI lifestyle render. When set, listings and the product page use it as the main image. Original photos stay in `images` |
| `renderThumb` | Smaller WebP of the same render for cards, search, and gallery thumbnails |
| `categorySlugs` | Categories that list this product |
| `breadcrumb` | Category trail shown on the product page |
| `shopPosition` | Position in the shop listing |
| `sourceUrl` | Original product URL |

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

`data/site.json` holds brand (including `slogan` and `subslogan`), contact, stores, opening hours, homepage highlights, promises, footer note, short UI copy, homepage blocks, commerce preview settings, login and account copy, newsletter and popup settings, the monthly deal countdown, seasonal campaigns, bundles, merchandising rules, alert copy, a hidden loyalty placeholder, Google review scores, integration provider names, migrated page texts, and media paths. The free-shipping amount, newsletter welcome discount, bundle discount, and deal countdown are preview settings, not confirmed shop rules. See `INTEGRATIONS.md`.

## Later admin and API

Keep writes on these documents. Do not add a second product list in components, CSS, or page templates. The cart stores only `productId`, `slug`, and `quantity`, and looks the live price and name up from the catalog.
