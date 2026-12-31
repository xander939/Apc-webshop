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

`data/site.json` holds brand (including `slogan` and `subslogan`; the homepage hero shows those two lines), contact, stores, opening hours, homepage highlights, promises, footer note, short UI copy, homepage blocks, commerce settings, login and account copy, newsletter and popup settings, the monthly deal countdown, the monthly campaign band, seasonal campaign pages, bundles, merchandising rules, alert copy, a hidden loyalty placeholder, Google review scores and verbatim review highlights, pickup copy, the Louego rental block, montage and appointment copy, SEO titles, integration provider names, migrated page texts, and media paths. The newsletter welcome discount and deal countdown stay preview settings. `bundleDiscountPercent` is the bundle discount, currently `10`. Home delivery is free from `commerce.freeShippingFromCents` (currently 5000, €50) after discounts; below that the shop charges `commerce.standardDeliveryCents` (€6.95). A later backend can change these amounts in this same file. See `INTEGRATIONS.md`.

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

Each item has `id`, `months`, `title`, `description`, `categorySlug`, `searchQuery`, optional `searchTerms`, `discountPercent`, and `enabled`. The call to action opens `/shop/:categorySlug` when that category exists in `data/catalog.json`. Otherwise it opens `/shop?actie=maand`, and the filter unions `searchTerms` with `searchQuery`. The shop filter chip `Actie van de maand` uses the same mapping. The campaign has no countdown and no end-date timer.

`discountPercent` is a simple percentage off every product in that campaign's selection. The sale price is `Math.round(listCents * (100 - discountPercent) / 100)`. Product cards, the product page, “Vaak samen gekocht”, cart add-ons, the cart, and checkout use that sale price. A campaign that is not a percentage, such as free montage, 3-for-2, an unspecified discount, a fixed bundle price, or a gift voucher, sets `discountPercent` to `null` and leaves list prices unchanged. January is `15`. May and the shared July/August campaign are `10`. A later backend can set the same field. The shop does not show a “Voorbeeldkorting” badge.

### Commerce

| Field | Meaning |
| --- | --- |
| `freeShippingFromCents` | Home delivery is €0 when the order subtotal after discounts is at least this amount. Currently `5000`. |
| `standardDeliveryCents` | Home delivery cost below that threshold. Currently `695`. Pickup stays free. |
| `freeShippingNote` | Short label kept with the commerce block, currently `Gratis levering vanaf €50`. |
| `pickupLabel` | Pickup alternative shown in the cart while the order is under the free-delivery threshold. |
| `cartAddOnMaxCents` | Cart add-ons stay under this list price. |

The cart and mini-cart show `Nog €X tot gratis levering` until the subtotal after campaign and bundle discounts reaches the threshold, then `Gratis levering!`.

### Bundles

`bundleDiscountPercent` is the percent off items added with a bundle. Bundle cards show `Bundelkorting -10%`, the previous total struck through, and the new total. The cart remembers which bundles were added. The cart and checkout show the bundle discount as its own line. If a bundle item is also in the monthly campaign, the shop applies only the higher percent for that item. Removing a bundle item drops the bundle discount until every item of that bundle is in the cart again.

### Cart upsell

`merchandising.cartUpsell` drives the “Deze items worden vaak samen gekocht” popup. It opens at most once per session (`storageKey` in `sessionStorage`) when the customer clicks through to the cart: the header `Winkelmand` button, `Naar winkelmand` after an add, or the mini-cart link. The popup is skipped when the cart is empty or there are no suggestions. Suggestions reuse `frequentlyBoughtTogether`, exclude items already in the cart, prefer in-stock products, and show at most `maxSuggestions` (4). Prices use the monthly campaign discount and, when adding the item completes a bundle, the bundle discount. The higher percent wins. `source: "rules"` uses the category rules. `source: "orders"` reads `orderPairs` (`productSlug`, `companionSlugs`) so real order data can replace the rules later. `orderPairs` stays empty until that data exists.

### Reviews

`reviews.highlights` is a list of real Google reviews. Each item has `text` (verbatim), `author`, `store`, `rating`, and `sourceUrl`. The homepage shows a compact strip of 5-star quotes only when the list is non-empty. Desktop shows three quotes in one row. Mobile shows a horizontal swipe row of one-line quotes. Per-store scores stay in `reviews.stores` and are not displayed. `quotePlaceholder` is not displayed.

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
