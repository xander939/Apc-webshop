import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(root, "public/data");

mkdirSync(target, { recursive: true });
for (const name of ["catalog.json", "site.json"]) {
  copyFileSync(resolve(root, "data", name), resolve(target, name));
}
await import("./write-seo.mjs");
