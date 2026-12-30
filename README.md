# APC Autoparts Center

Modern redesign of the APC webshop. The catalog, prices, texts, and product photos come from [autopartscenter.be](https://www.autopartscenter.be/shop).

## Data

Edit products and site copy in `data/catalog.json` and `data/site.json`. Those two files are the only source. The shop copies them to `public/data/` and reads them through `src/data/repository.ts`. Product copy is not stored in React components. See `data/SCHEMA.md`.

`renderImage` and `renderThumb` hold the AI lifestyle render. When `renderImage` is set, cards, home, search, and the product gallery show that render. Original shop photos stay in the catalog data, and the published shop ships the smaller renders.

Import or refresh renders from a folder with `manifest.json` and `images/<slug>.jpg`. Running the command again rewrites a product when its source image changed:

```bash
npm run import-renders -- /path/to/apc-renders
```

The script writes WebP files to `public/media/renders/` and updates `data/catalog.json` by product slug. Running it again adds new batches and refreshes changed files.

A later admin UI or API can write the same JSON shape. Switch the repository to `/api/catalog` and `/api/site`, or set `VITE_CATALOG_URL` and `VITE_SITE_URL`.

Newsletter, alerts, accounts, campaigns, the monthly campaign band, bundles, pickup notices, and appointments go through adapters in `src/services/`. Provider names live in `data/site.json`. See `INTEGRATIONS.md`. `npm run sync-data` also writes `public/sitemap.xml` and `public/robots.txt`.

## Develop

```bash
npm install
npm run dev
```

## Rebuild the catalog from a crawl

The migration script expects the crawled HTML under `/tmp/apc-crawl`. The committed JSON in `data/` is the source the site uses.
