# APC Autoparts Center

Modern redesign of the APC webshop. The catalog, prices, texts, and product photos come from [autopartscenter.be](https://www.autopartscenter.be/shop).

## Data

Edit products and site copy in `data/catalog.json` and `data/site.json`. Those two files are the only source. The shop copies them to `public/data/` and reads them through `src/data/repository.ts`. Product copy is not stored in React components. See `data/SCHEMA.md`.

`renderImage` on each product is reserved for a later phase of AI product renders. When that field is set, the shop shows it instead of the migrated photo.

A later admin UI or API can write the same JSON shape. Switch the repository to `/api/catalog` and `/api/site`, or set `VITE_CATALOG_URL` and `VITE_SITE_URL`.

Newsletter, alerts, accounts, campaigns, and bundles go through adapters in `src/services/`. Provider names live in `data/site.json`. See `INTEGRATIONS.md`.

## Develop

```bash
npm install
npm run dev
```

## Rebuild the catalog from a crawl

The migration script expects the crawled HTML under `/tmp/apc-crawl`. The committed JSON in `data/` is the source the site uses.
