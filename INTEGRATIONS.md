# Integrations

The shop is still a front-end preview. Forms, campaigns, bundles, and cart rules already call small adapters. Nothing is sent to Mailchimp, Brevo, Mollie, or an account backend.

## Where to configure

Edit `data/site.json`. The shop reads it through `src/data/repository.ts`.

| Block | What it controls |
| --- | --- |
| `newsletter` | Home, footer, popup, and deal signup copy. `welcomeDiscountCents: null` means no amount is shown. |
| `deal` | Monthly deal highlight and countdown end. The countdown is marked as a preview. |
| `campaigns` | Seasonal campaigns. The active one is the first enabled item whose `startsOn`/`endsOn` includes today, unless `forcedId` is set. |
| `bundles` | Bundle cards. `discountCents: null` means the shop shows the sum of the real product prices and does not apply a discount. |
| `merchandising` | “Vaak samen gekocht” rules and cart add-ons under `commerce.cartAddOnMaxCents`. |
| `commerce` | Free-shipping preview threshold, pickup label, and the migrated home-delivery price. |
| `account` / `alerts` | Placeholder copy for account creation, stock alerts, and price alerts. |
| `loyalty` | Points model only. `visible: false`, so the shop does not show it. |
| `reviews` | Combined Google score shown as one strip under the home hero. Per-store ratings stay in this block for a later update and are not displayed. `quotes` stays empty until real review texts are added. |
| `integrations` | Which adapter to use. Today every provider is `preview` or `site-json`. |

## Adapters

| Interface | File | Later plug-in |
| --- | --- | --- |
| `NewsletterAdapter.subscribe` | `src/services/newsletter.ts` | Mailchimp or Brevo. Set `integrations.newsletter.provider` and keep the API key on a server. |
| `AlertAdapter.subscribe` | `src/services/alerts.ts` | Stock and price alerts API. The catalog has no stock field yet, so the shop does not claim a product is unavailable. |
| `AccountAdapter.createFromCheckout` | `src/services/account.ts` | Account and orders backend, for the checkout checkbox and `/account`. |
| Campaign, deal, and bundle helpers | `src/services/promotions.ts` | Future admin/API when `integrations.promotions.source` becomes `api`. |
| Cart rules | `src/services/merchandising.ts` | Same rules, later edited in the admin. |
| `loadReviews` | `src/services/reviews.ts` | Google Places API. Set `integrations.reviews.provider` to `google-places` and fetch ratings on the server. The shop already reads `site.reviews`. |

Preview submissions are stored in `localStorage` under `apc-preview-inbox-v1`. The newsletter popup remembers a visitor in `apc-newsletter-popup-v1` and does not open on checkout.

## Catalog notes

Companions and bundles only use products that exist in `data/catalog.json`. The migrated catalog has funnels, but no oil filters, and Thule boxes and bike carriers, but no roof bars. Those rules say so in config and can be extended when the products are added.

`product.renderImage` is still the hook for later AI lifestyle renders. When it is set, `productImage()` shows it instead of the migrated photo.
