import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = join(here, "..");
const monorepoDocs = join(appRoot, "..", "..", "docs");
const bundledDocs = join(appRoot, "content", "docs");

if (!existsSync(monorepoDocs)) {
  console.error(`[copy-docs] Missing monorepo docs at ${monorepoDocs}`);
  process.exit(1);
}

rmSync(bundledDocs, { recursive: true, force: true });
mkdirSync(dirname(bundledDocs), { recursive: true });
cpSync(monorepoDocs, bundledDocs, { recursive: true });
console.log(`[copy-docs] Bundled docs → ${bundledDocs}`);
