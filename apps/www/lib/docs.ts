import { readFileSync } from "node:fs";
import { join } from "node:path";

export type DocPage = {
  slug: string;
  title: string;
  section: string;
  description?: string;
  body: string;
  /** Parent slug for nested pages (e.g. oauth) */
  parent?: string;
  /** Horizontal sub-tab label when nested */
  tab?: string;
};

type DocMeta = {
  slug: string;
  title: string;
  section: string;
  description?: string;
  file: string;
  parent?: string;
  tab?: string;
  logo?: "x" | "bluesky" | "instagram" | "facebook";
  /** Hide from top-level section list (only under parent) */
  nestedOnly?: boolean;
};

/**
 * Single source of truth: markdown under /docs in the monorepo.
 */
const DOC_FILES: DocMeta[] = [
  // ——— Get started ———
  {
    slug: "introduction",
    title: "Introduction",
    section: "Get started",
    description: "What social-sdk is, what it is not, and the mental model.",
    file: "introduction.md",
  },
  {
    slug: "installation",
    title: "Installation",
    section: "Get started",
    description: "Packages, ESM, tree-shaking, and credentials.",
    file: "installation.md",
  },
  {
    slug: "quickstart",
    title: "Quickstart",
    section: "Get started",
    description: "Connect and publish with the mock provider in minutes.",
    file: "quickstart.md",
  },

  // ——— Core ———
  {
    slug: "client",
    title: "Client",
    section: "Core",
    description: "createSocialSDK config and full API surface.",
    file: "client.md",
  },
  {
    slug: "client-config",
    title: "Configuration",
    section: "Core",
    parent: "client",
    tab: "Config",
    nestedOnly: true,
    description: "Every SocialSDKConfig field explained.",
    file: "core/client-config.md",
  },
  {
    slug: "client-api",
    title: "API surface",
    section: "Core",
    parent: "client",
    tab: "API",
    nestedOnly: true,
    description: "auth, posts, capabilities, providers, recorder.",
    file: "core/client-api.md",
  },

  {
    slug: "oauth",
    title: "OAuth",
    section: "Core",
    description: "Connect, callback, refresh, multi-account, Bluesky auth.",
    file: "oauth.md",
  },
  {
    slug: "oauth-connect",
    title: "Connect",
    section: "Core",
    parent: "oauth",
    tab: "Connect",
    nestedOnly: true,
    file: "core/oauth-connect.md",
  },
  {
    slug: "oauth-callback",
    title: "Callback",
    section: "Core",
    parent: "oauth",
    tab: "Callback",
    nestedOnly: true,
    file: "core/oauth-callback.md",
  },
  {
    slug: "oauth-tokens",
    title: "Tokens",
    section: "Core",
    parent: "oauth",
    tab: "Tokens",
    nestedOnly: true,
    file: "core/oauth-tokens.md",
  },
  {
    slug: "oauth-multi-account",
    title: "Multi-account",
    section: "Core",
    parent: "oauth",
    tab: "Multi-account",
    nestedOnly: true,
    file: "core/oauth-multi-account.md",
  },

  {
    slug: "publishing",
    title: "Publishing",
    section: "Core",
    description: "Create and delete posts, media, overrides, idempotency.",
    file: "publishing.md",
  },
  {
    slug: "publishing-create",
    title: "Create",
    section: "Core",
    parent: "publishing",
    tab: "Create",
    nestedOnly: true,
    file: "core/publishing-create.md",
  },
  {
    slug: "publishing-media",
    title: "Media",
    section: "Core",
    parent: "publishing",
    tab: "Media",
    nestedOnly: true,
    file: "core/publishing-media.md",
  },
  {
    slug: "publishing-overrides",
    title: "Overrides",
    section: "Core",
    parent: "publishing",
    tab: "Overrides",
    nestedOnly: true,
    file: "core/publishing-overrides.md",
  },
  {
    slug: "publishing-idempotency",
    title: "Idempotency",
    section: "Core",
    parent: "publishing",
    tab: "Idempotency",
    nestedOnly: true,
    file: "core/publishing-idempotency.md",
  },
  {
    slug: "publishing-delete",
    title: "Delete",
    section: "Core",
    parent: "publishing",
    tab: "Delete",
    nestedOnly: true,
    file: "core/publishing-delete.md",
  },

  {
    slug: "storage",
    title: "Storage",
    section: "Core",
    description: "TokenStorage, session stores, and production adapters.",
    file: "storage.md",
  },
  {
    slug: "storage-adapters",
    title: "Adapters",
    section: "Core",
    parent: "storage",
    tab: "Adapters",
    nestedOnly: true,
    file: "core/storage-adapters.md",
  },
  {
    slug: "storage-production",
    title: "Production",
    section: "Core",
    parent: "storage",
    tab: "Production",
    nestedOnly: true,
    file: "core/storage-production.md",
  },

  {
    slug: "capabilities",
    title: "Capabilities",
    section: "Core",
    description: "Query platform limits before you build UI.",
    file: "capabilities.md",
  },

  {
    slug: "errors",
    title: "Errors",
    section: "Core",
    description: "SocialError codes and handling patterns.",
    file: "errors.md",
  },
  {
    slug: "errors-codes",
    title: "Codes",
    section: "Core",
    parent: "errors",
    tab: "Codes",
    nestedOnly: true,
    file: "core/errors-codes.md",
  },
  {
    slug: "errors-handling",
    title: "Handling",
    section: "Core",
    parent: "errors",
    tab: "Handling",
    nestedOnly: true,
    file: "core/errors-handling.md",
  },

  // ——— Tooling ———
  {
    slug: "cli",
    title: "CLI",
    section: "Tooling",
    description: "social-sdk init, doctor, inspect, health, and more.",
    file: "cli.md",
  },
  {
    slug: "cli-init",
    title: "Init",
    section: "Tooling",
    parent: "cli",
    tab: "Init",
    nestedOnly: true,
    file: "tooling/cli-init.md",
  },
  {
    slug: "cli-doctor",
    title: "Doctor & more",
    section: "Tooling",
    parent: "cli",
    tab: "Doctor",
    nestedOnly: true,
    file: "tooling/cli-doctor.md",
  },

  {
    slug: "mock-provider",
    title: "Mock provider",
    section: "Tooling",
    description: "Local provider for development, CI, and failure scenarios.",
    file: "mock-provider.md",
  },

  // ——— Guides ———
  {
    slug: "environments",
    title: "Environments",
    section: "Guides",
    description: "Sandbox, shadow, and production labels.",
    file: "guides/environments.md",
  },
  {
    slug: "webhooks",
    title: "Webhooks",
    section: "Guides",
    description: "App-owned webhook stubs and wiring tips.",
    file: "guides/webhooks.md",
  },
  {
    slug: "testing",
    title: "Testing",
    section: "Guides",
    description: "Mock provider, scenarios, and Vitest tips.",
    file: "guides/testing.md",
  },

  // ——— Providers ———
  {
    slug: "providers",
    title: "Overview",
    section: "Providers",
    description: "How providers plug into the SDK.",
    file: "providers/overview.md",
  },
  {
    slug: "x",
    title: "X",
    section: "Providers",
    logo: "x",
    description: "OAuth 2.0 PKCE, tweets, and media upload.",
    file: "providers/x.md",
  },
  {
    slug: "bluesky",
    title: "Bluesky",
    section: "Providers",
    logo: "bluesky",
    description: "App password / AT Proto session auth and posts.",
    file: "providers/bluesky.md",
  },
  {
    slug: "instagram",
    title: "Instagram",
    section: "Providers",
    logo: "instagram",
    description: "Meta Graph business publishing with public media URLs.",
    file: "providers/instagram.md",
  },
  {
    slug: "facebook",
    title: "Facebook",
    section: "Providers",
    logo: "facebook",
    description: "Facebook Pages posts and photos.",
    file: "providers/facebook.md",
  },

  // ——— Reference ———
  {
    slug: "architecture",
    title: "Architecture",
    section: "Reference",
    description: "Monorepo layout and SocialProvider contract.",
    file: "architecture.md",
  },
  {
    slug: "platform-differences",
    title: "Platform differences",
    section: "Reference",
    description: "Auth, media, and limit comparison matrix.",
    file: "platform-differences.md",
  },
  {
    slug: "troubleshooting",
    title: "Troubleshooting",
    section: "Reference",
    description: "Common failures and how to fix them.",
    file: "troubleshooting.md",
  },

  // ——— Community ———
  {
    slug: "ask",
    title: "Ask",
    section: "Community",
    description: "Ask the community a question about social-sdk.",
    file: "ask.md",
  },
];

const SECTION_ORDER = [
  "Get started",
  "Core",
  "Tooling",
  "Guides",
  "Providers",
  "Reference",
  "Community",
];

export type DocNavChild = {
  slug: string;
  title: string;
  tab: string;
};

export type DocNavItem = {
  slug: string;
  title: string;
  logo?: "x" | "bluesky" | "instagram" | "facebook";
  children?: DocNavChild[];
};

function childrenOf(parent: string): DocNavChild[] {
  return DOC_FILES.filter((d) => d.parent === parent).map((d) => ({
    slug: d.slug,
    title: d.title,
    tab: d.tab ?? d.title,
  }));
}

export const DOC_NAV: { section: string; items: DocNavItem[] }[] =
  SECTION_ORDER.map((section) => ({
    section,
    items: DOC_FILES.filter((d) => d.section === section && !d.nestedOnly).map(
      (d) => ({
        slug: d.slug,
        title: d.title,
        logo: d.logo,
        children: childrenOf(d.slug),
      }),
    ),
  })).filter((g) => g.items.length > 0);

function docsRoot(): string {
  const bundled = join(process.cwd(), "content", "docs");
  const monorepo = join(process.cwd(), "..", "..", "docs");
  try {
    // Prefer bundled copy (Vercel / production builds).
    readFileSync(join(bundled, "introduction.md"), "utf8");
    return bundled;
  } catch {
    return monorepo;
  }
}

/** Rewrite repo-relative markdown links to site routes. */
function rewriteLinks(md: string): string {
  return md
    .replace(/\]\(\.\/providers\/overview\.md\)/g, "](/docs/providers)")
    .replace(/\]\(\.\/providers\/([a-z0-9-]+)\.md\)/g, "](/docs/$1)")
    .replace(/\]\(\.\/v1-dashboard\.md\)/g, "](/docs/cli)")
    .replace(/\]\(\.\/devtools\.md(#[^)]+)?\)/g, "](/docs/cli$1)")
    .replace(/\]\(\.\/core\/([a-z0-9-]+)\.md(#[^)]+)?\)/g, "](/docs/$1$2)")
    .replace(/\]\(\.\/tooling\/([a-z0-9-]+)\.md(#[^)]+)?\)/g, "](/docs/$1$2)")
    .replace(/\]\(\.\/guides\/([a-z0-9-]+)\.md(#[^)]+)?\)/g, "](/docs/$1$2)")
    .replace(/\]\(\.\.\/([a-z0-9-]+)\.md(#[^)]+)?\)/g, "](/docs/$1$2)")
    .replace(/\]\(\.\/([a-z0-9-]+)\.md(#[^)]+)?\)/g, "](/docs/$1$2)")
    .replace(
      /\]\(\.\.\/FEATURES\.md\)/g,
      "](https://github.com/klinly/social-sdk/blob/main/FEATURES.md)",
    )
    .replace(
      /\]\(\.\.\/examples\/([^)]+)\)/g,
      "](https://github.com/klinly/social-sdk/tree/main/examples/$1)",
    )
    .replace(
      /\]\(\.\.\/CONTRIBUTING\.md\)/g,
      "](https://github.com/klinly/social-sdk/blob/main/CONTRIBUTING.md)",
    );
}

function loadBody(file: string): string {
  const full = join(docsRoot(), file);
  try {
    const raw = readFileSync(full, "utf8");
    return rewriteLinks(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return `# Missing doc\n\nCould not load \`${file}\`.\n\n${message}`;
  }
}

function buildDocs(): Record<string, DocPage> {
  const out: Record<string, DocPage> = {};
  for (const meta of DOC_FILES) {
    out[meta.slug] = {
      slug: meta.slug,
      title: meta.title,
      section: meta.section,
      description: meta.description,
      body: loadBody(meta.file),
      parent: meta.parent,
      tab: meta.tab,
    };
  }
  return out;
}

export const DOCS: Record<string, DocPage> = buildDocs();

export function getDoc(slug: string): DocPage | undefined {
  return DOCS[slug];
}

export function getAllDocSlugs(): string[] {
  return DOC_FILES.map((d) => d.slug);
}

/** Parent slug for a page (itself if it is a parent with children). */
export function getTabGroupSlug(slug: string): string | null {
  const page = getDoc(slug);
  if (!page) return null;
  if (page.parent) return page.parent;
  if (childrenOf(slug).length > 0) return slug;
  return null;
}

/** Overview + children for horizontal sub-tabs */
export function getSubTabs(slug: string): { slug: string; label: string }[] {
  const group = getTabGroupSlug(slug);
  if (!group) return [];
  const parent = getDoc(group);
  if (!parent) return [];
  return [
    { slug: group, label: "Overview" },
    ...childrenOf(group).map((c) => ({ slug: c.slug, label: c.tab })),
  ];
}

export function getDocNeighbors(slug: string): {
  prev?: { slug: string; title: string };
  next?: { slug: string; title: string };
} {
  const idx = DOC_FILES.findIndex((d) => d.slug === slug);
  if (idx < 0) return {};
  const prev = idx > 0 ? DOC_FILES[idx - 1] : undefined;
  const next = idx < DOC_FILES.length - 1 ? DOC_FILES[idx + 1] : undefined;
  return {
    prev: prev ? { slug: prev.slug, title: prev.title } : undefined,
    next: next ? { slug: next.slug, title: next.title } : undefined,
  };
}

export function isNestedChild(slug: string): boolean {
  return Boolean(getDoc(slug)?.parent);
}
