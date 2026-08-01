#!/usr/bin/env node
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

try {
  // Prefer workspace/published CLI package
  await import("@social-sdk/cli");
} catch {
  try {
    require("@social-sdk/cli");
  } catch (error) {
    console.error(
      "Could not load @social-sdk/cli. Install it with: npm install @social-sdk/cli",
    );
    console.error(error);
    process.exit(1);
  }
}
