# Integrations

The shop is still a front-end preview. Forms, campaigns, bundles, and cart rules already call small adapters. Nothing is sent to Mailchimp, Brevo, Mollie, or an account backend.

## Where to configure

Edit `data/site.json`. The shop reads it through `src/data/repository.ts`.

| Block | What it controls |
| --- | --- |
| `newsletter` | Home, footer, popup, and deal signup copy. `welcomeDiscountCents: null` means no amount is shown. |
| `deal` | Monthly deal highlight and countdown end. The countdown is marked as a preview. |
| `monthlyCampaigns` | The “Actie van de maand” band under the header search, and the matching shop filter chip. The band uses `overrideMonth` when it is set, otherwise the current month. The filter lists products from `categorySlug`, or from `searchQuery` when that category is missing. `discountPercent` on the active campaign is applied to that same product set, rounded to cents. `null` leaves list prices unchanged. `discountsAreExamples` stays in the data as an internal flag and is not shown on the band or campaign pages. The campaign has no countdown. |
| `campaigns` | Seasonal campaign pages and bundle links. These no longer render a sitewide banner. The active page is the first enabled item whose `startsOn`/`endsOn` includes today, unless `forcedId` is set. |
| `bundles` | Bundle cards and the products in each pakket. |
| `bundleDiscountPercent` | Percent off items added as a bundle, currently `10`. Bundle cards show `Bundelkorting -10%` with the old total struck through. The cart and checkout show that discount on its own line. A campaign discount on the same item does not stack; the higher percent wins. |
| `merchandising` | “Vaak samen gekocht” rules, cart add-ons under `commerce.cartAddOnMaxCents`, and `cartUpsell` for the cart click-through popup. `cartUpsell.source` is `rules` today. Set it to `orders` and fill `orderPairs` when real order data replaces the rules. |
| `commerce` | Free home delivery from `freeShippingFromCents` after campaign and bundle discounts, the pickup label, and `standardDeliveryCents` below that threshold. |
| `account` / `alerts` | Placeholder copy for account creation, stock alerts, and price alerts. |
| `loyalty` | Points model only. `visible: false`, so the shop does not show it. |
| `reviews` | Combined Google score shown as one strip under the home hero. Per-store ratings stay in this block for a later update and are not displayed. `quotes` stays empty. `highlights` holds verbatim 5-star Google reviews (`text`, `author`, `store`, `rating`, `sourceUrl`). The homepage shows a compact quote strip only when that list is non-empty. `quotePlaceholder` is not displayed. |
| `pickup` | Copy for store choice and the ready-for-pickup line. The chosen store is remembered in `localStorage` under `pickup.storageKey`. |
| `rental` | “Liever huren?” block. `categorySlugs` decides which product pages show it. The button opens `url` in a new tab. |
| `montage` / `appointments` | Montage offer and the appointment form. Prices stay `op aanvraag`. Time slots are a preview until an agenda is connected. |
| `seo` | Titles, descriptions, and the public site URL used by canonical tags, Open Graph, `robots.txt`, and `sitemap.xml`. |
| `integrations` | Which adapter to use. Today every provider is `preview` or `site-json`. `analytics.provider` stays `preview`: cart-upsell events are written to the local preview inbox. |

## Adapters

| Interface | File | Later plug-in |
| --- | --- | --- |
| `NewsletterAdapter.subscribe` | `src/services/newsletter.ts` | Mailchimp or Brevo. Set `integrations.newsletter.provider` and keep the API key on a server. |
| `AlertAdapter.subscribe` | `src/services/alerts.ts` | Stock and price alerts API. The catalog has no stock field yet, so the shop does not claim a product is unavailable. |
| `AccountAdapter.createFromCheckout` | `src/services/account.ts` | Account and orders backend, for the checkout checkbox and `/account`. |
| Campaign, monthly band, deal, and bundle helpers | `src/services/promotions.ts` | Future admin/API when `integrations.promotions.source` becomes `api`. The monthly band already reads only `site.monthlyCampaigns`. |
| Cart rules | `src/services/merchandising.ts` | Same rules, later edited in the admin. `cartCompanionSuggestions` reads `cartUpsell.orderPairs` when `cartUpsell.source` is `orders`. |
| `trackEvent` | `src/services/analytics.ts` | Analytics API. Set `integrations.analytics.provider` to `api`. Until then events stay in `apc-preview-inbox-v1`. |
| `loadReviews` | `src/services/reviews.ts` | Google Places API. Set `integrations.reviews.provider` to `google-places` and fetch ratings on the server. The shop already reads `site.reviews`. |
| `getPickupNoticeAdapter` | `src/services/pickup.ts` | `POST /api/notifications/pickup-ready` for the “klaar om af te halen” e-mail and SMS. Set `integrations.pickupNotice.provider` to `api`. |
| `getAppointmentAdapter` | `src/services/appointments.ts` | `POST /api/appointments`. Set `integrations.appointments.provider` to `api`. |
| Stock | `product.stockByStore` | Per-store stock API. Set `integrations.stock.provider` to `api` and write quantities into the catalog. Until then the shop shows `Op voorraad`. |

Preview submissions are stored in `localStorage` under `apc-preview-inbox-v1`. The newsletter popup remembers a visitor in `apc-newsletter-popup-v1` and does not open on checkout. The chosen pickup store is stored in `apc-pickup-store-v1`.

## Catalog notes

Companions and bundles only use products that exist in `data/catalog.json`. The migrated catalog has funnels, but no oil filters, and Thule boxes and bike carriers, but no roof bars. Those rules say so in config and can be extended when the products are added.

`product.renderImage` is the lifestyle render used on listings and as the first product-page image. Original photos stay in `product.images`. `src` is reserved for a future backend or CDN. Until then the product page loads `sourceUrl` from the current shop, lazily, and drops a photo that fails to load. Original photo files are not bundled.
