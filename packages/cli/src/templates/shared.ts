export type Framework = "nextjs" | "express" | "hono" | "fastify";

export interface ProviderMeta {
  id: string;
  packageName: string;
  factory: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  redirectUriEnv: string;
  defaultScopes: string[];
}

export const PROVIDER_META: Record<string, ProviderMeta> = {
  mock: {
    id: "mock",
    packageName: "@social-sdk/mock-provider",
    factory: "createMockProvider",
    clientIdEnv: "MOCK_CLIENT_ID",
    clientSecretEnv: "MOCK_CLIENT_SECRET",
    redirectUriEnv: "MOCK_REDIRECT_URI",
    defaultScopes: ["read", "write", "publish"],
  },
  x: {
    id: "x",
    packageName: "@social-sdk/x",
    factory: "createXProvider",
    clientIdEnv: "X_CLIENT_ID",
    clientSecretEnv: "X_CLIENT_SECRET",
    redirectUriEnv: "X_REDIRECT_URI",
    defaultScopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
  },
  bluesky: {
    id: "bluesky",
    packageName: "@social-sdk/bluesky",
    factory: "createBlueskyProvider",
    clientIdEnv: "BLUESKY_CLIENT_ID",
    clientSecretEnv: "BLUESKY_CLIENT_SECRET",
    redirectUriEnv: "BLUESKY_REDIRECT_URI",
    defaultScopes: ["atproto"],
  },
  instagram: {
    id: "instagram",
    packageName: "@social-sdk/instagram",
    factory: "createInstagramProvider",
    clientIdEnv: "INSTAGRAM_CLIENT_ID",
    clientSecretEnv: "INSTAGRAM_CLIENT_SECRET",
    redirectUriEnv: "INSTAGRAM_REDIRECT_URI",
    defaultScopes: ["instagram_basic", "instagram_content_publish"],
  },
  facebook: {
    id: "facebook",
    packageName: "@social-sdk/facebook",
    factory: "createFacebookProvider",
    clientIdEnv: "FACEBOOK_CLIENT_ID",
    clientSecretEnv: "FACEBOOK_CLIENT_SECRET",
    redirectUriEnv: "FACEBOOK_REDIRECT_URI",
    defaultScopes: ["pages_manage_posts", "pages_read_engagement"],
  },
};

export interface ScaffoldContext {
  providers: string[];
  typescript: boolean;
  framework: Framework;
}

export function resolveProviders(csv: string): string[] {
  return [
    ...new Set(
      csv
        .split(",")
        .map((p) => p.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

export function getProviderMeta(providerId: string): ProviderMeta | null {
  return PROVIDER_META[providerId] ?? null;
}

function providerImports(providers: string[]): string {
  const known = providers
    .map((id) => getProviderMeta(id))
    .filter((meta): meta is ProviderMeta => meta !== null);

  const providerImports = known
    .map((meta) => `import { ${meta.factory} } from "${meta.packageName}";`)
    .join("\n");

  return `import {
  createSocialSDK,
  createMemoryTokenStorage,
  createMemorySessionStore,
} from "@social-sdk/core";
${providerImports}`;
}

function providerFactories(providers: string[]): string {
  const known = providers
    .map((id) => getProviderMeta(id))
    .filter((meta): meta is ProviderMeta => meta !== null);

  return known.map((meta) => `    ${meta.factory}(),`).join("\n");
}

function credentialsBlock(providers: string[]): string {
  const known = providers
    .map((id) => getProviderMeta(id))
    .filter((meta): meta is ProviderMeta => meta !== null);

  const entries = known.map((meta) => {
    const scopes = meta.defaultScopes.map((s) => `"${s}"`).join(", ");
    return `    ${meta.id}: {
      clientId: process.env.${meta.clientIdEnv}!,
      clientSecret: process.env.${meta.clientSecretEnv}!,
      redirectUri: process.env.${meta.redirectUriEnv}!,
      scopes: [${scopes}],
    },`;
  });

  return entries.join("\n");
}

function dependencyPackages(providers: string[]): string[] {
  const deps = new Set(["@social-sdk/core"]);
  for (const id of providers) {
    const meta = getProviderMeta(id);
    if (meta) deps.add(meta.packageName);
  }
  return [...deps];
}

export function socialSdkLibFile(ctx: ScaffoldContext): string {
  return `${providerImports(ctx.providers)}

export const social = createSocialSDK({
  providers: [
${providerFactories(ctx.providers)}
  ],
  storage: createMemoryTokenStorage(),
  sessionStore: createMemorySessionStore(),
  credentials: {
${credentialsBlock(ctx.providers)}
  },
});
`;
}

export function storageLibFile(): string {
  return `import {
  createMemoryTokenStorage,
  createFilesystemTokenStorage,
} from "@social-sdk/core";

/**
 * Default in-memory storage — great for local development.
 * Swap to filesystem storage for persistence across restarts:
 *
 * export const storage = createFilesystemTokenStorage({
 *   directory: ".social-sdk/tokens",
 * });
 */
export const storage = createMemoryTokenStorage();

export { createFilesystemTokenStorage };
`;
}

export function envExample(ctx: ScaffoldContext): string {
  const known = ctx.providers
    .map((id) => getProviderMeta(id))
    .filter((meta): meta is ProviderMeta => meta !== null);

  const lines = [
    "# social-sdk integration",
    "# Copy to .env and fill in your OAuth app credentials.",
    "",
    "NODE_ENV=development",
    "",
  ];

  for (const meta of known) {
    lines.push(`# ${meta.id.toUpperCase()} OAuth`);
    lines.push(`${meta.clientIdEnv}=your-${meta.id}-client-id`);
    lines.push(`${meta.clientSecretEnv}=your-${meta.id}-client-secret`);
    lines.push(`${meta.redirectUriEnv}=http://localhost:3000/api/social/callback/${meta.id}`);
    lines.push("");
  }

  lines.push("# Optional webhook verification secrets");
  for (const meta of known) {
    lines.push(`${meta.id.toUpperCase()}_WEBHOOK_SECRET=your-${meta.id}-webhook-secret`);
  }
  lines.push("");

  return lines.join("\n");
}

export function schemaSql(): string {
  return `-- social-sdk token & account storage schema stub
-- Adapt for your database (Postgres, SQLite, MySQL, etc.)

CREATE TABLE IF NOT EXISTS social_accounts (
  id            TEXT PRIMARY KEY,
  platform      TEXT NOT NULL,
  organization_id TEXT,
  account_type  TEXT,
  external_id   TEXT,
  display_name  TEXT,
  username      TEXT,
  avatar_url    TEXT,
  metadata      JSONB DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_tokens (
  account_id     TEXT PRIMARY KEY REFERENCES social_accounts(id) ON DELETE CASCADE,
  access_token   TEXT NOT NULL,
  refresh_token  TEXT,
  token_type     TEXT NOT NULL DEFAULT 'bearer',
  expires_at     BIGINT,
  scope          TEXT,
  raw            JSONB DEFAULT '{}',
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_accounts_platform
  ON social_accounts (platform);

CREATE INDEX IF NOT EXISTS idx_social_accounts_org
  ON social_accounts (organization_id);
`;
}

export function readme(ctx: ScaffoldContext): string {
  const providerList = ctx.providers.join(", ");
  const frameworkName =
    ctx.framework === "nextjs"
      ? "Next.js (App Router)"
      : ctx.framework.charAt(0).toUpperCase() + ctx.framework.slice(1);

  return `# social-sdk integration

Production-ready ${frameworkName} starter with OAuth, webhooks, and publishing for **${providerList}**.

Generated by [\`@social-sdk/cli\`](https://github.com/social-sdk/social-sdk).

## Quick start

\`\`\`bash
cp .env.example .env
# Edit .env with your OAuth credentials
pnpm install   # or npm install
pnpm dev
\`\`\`

## Routes

| Route | Description |
|-------|-------------|
| \`GET /api/social/connect/:platform\` | Start OAuth connect flow |
| \`GET /api/social/callback/:platform\` | OAuth callback handler |
| \`POST /api/social/publish\` | Publish a post to a connected account |
| \`POST /api/social/webhooks/:platform\` | Webhook receiver (stub) |

## Connect an account

1. Start the dev server.
2. Visit \`/api/social/connect/mock\` (or another configured platform).
3. Complete OAuth — tokens are stored via \`createMemoryTokenStorage()\`.

## Publish a post

\`\`\`bash
curl -X POST http://localhost:3000/api/social/publish \\
  -H "Content-Type: application/json" \\
  -d '{"platform":"mock","text":"Hello from social-sdk!"}'
\`\`\`

## Storage

The scaffold uses in-memory token storage by default. See \`src/lib/storage.ts\` (or \`lib/storage.ts\` for Next.js) to switch to filesystem or database-backed storage.

## Database

A SQL schema stub lives at \`db/schema.sql\`. Wire it up when you outgrow in-memory storage.

## Tests

\`\`\`bash
pnpm test
\`\`\`

## Docs

- [social-sdk core](https://github.com/social-sdk/social-sdk/tree/main/packages/core)
- [Providers](https://github.com/social-sdk/social-sdk/tree/main/providers)
`;
}

export function basicTestFile(ctx: ScaffoldContext): string {
  const firstProvider = ctx.providers[0] ?? "mock";
  return `import { describe, expect, it } from "vitest";
import { social } from "../${ctx.framework === "nextjs" ? "lib" : "src/lib"}/social-sdk.js";

describe("social-sdk integration", () => {
  it("initializes with configured providers", () => {
    const ids = social.providers.ids();
    expect(ids).toContain("${firstProvider}");
  });

  it("exposes auth and posts APIs", () => {
    expect(typeof social.auth.connect).toBe("function");
    expect(typeof social.posts.create).toBe("function");
  });
});
`;
}

export function scaffoldPackageJson(ctx: ScaffoldContext): string {
  const deps: Record<string, string> = {};
  for (const pkg of dependencyPackages(ctx.providers)) {
    deps[pkg] = "^0.1.0";
  }

  const devDeps: Record<string, string> = {
    typescript: "^5.7.3",
    vitest: "^2.1.8",
    "@types/node": "^22.10.5",
  };

  let scripts: Record<string, string>;
  let extraDeps: Record<string, string> = {};

  switch (ctx.framework) {
    case "nextjs":
      extraDeps = {
        next: "^15.1.0",
        react: "^19.0.0",
        "react-dom": "^19.0.0",
      };
      devDeps["@types/react"] = "^19.0.0";
      scripts = {
        dev: "next dev",
        build: "next build",
        start: "next start",
        test: "vitest run",
      };
      break;
    case "express":
      extraDeps = { express: "^4.21.0" };
      devDeps["@types/express"] = "^5.0.0";
      devDeps.tsx = "^4.19.0";
      scripts = {
        dev: "tsx src/server.ts",
        start: "node dist/server.js",
        build: "tsc",
        test: "vitest run",
      };
      break;
    case "hono":
      extraDeps = {
        hono: "^4.6.0",
        "@hono/node-server": "^1.13.0",
      };
      devDeps.tsx = "^4.19.0";
      scripts = {
        dev: "tsx src/index.ts",
        start: "node dist/index.js",
        build: "tsc",
        test: "vitest run",
      };
      break;
    case "fastify":
      extraDeps = { fastify: "^5.2.0" };
      devDeps.tsx = "^4.19.0";
      scripts = {
        dev: "tsx src/server.ts",
        start: "node dist/server.js",
        build: "tsc",
        test: "vitest run",
      };
      break;
  }

  const pkg = {
    name: "social-sdk-app",
    version: "0.1.0",
    private: true,
    type: "module",
    scripts,
    dependencies: { ...deps, ...extraDeps },
    devDependencies: devDeps,
  };

  return `${JSON.stringify(pkg, null, 2)}\n`;
}

export function scaffoldTsConfig(ctx: ScaffoldContext): string {
  if (ctx.framework === "nextjs") {
    return JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          lib: ["dom", "dom.iterable", "ES2022"],
          allowJs: true,
          skipLibCheck: true,
          strict: true,
          noEmit: true,
          esModuleInterop: true,
          module: "esnext",
          moduleResolution: "bundler",
          resolveJsonModule: true,
          isolatedModules: true,
          jsx: "preserve",
          incremental: true,
          plugins: [{ name: "next" }],
          paths: { "@/*": ["./*"] },
        },
        include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
        exclude: ["node_modules"],
      },
      null,
      2,
    );
  }

  return JSON.stringify(
    {
      compilerOptions: {
        target: "ES2022",
        module: "NodeNext",
        moduleResolution: "NodeNext",
        strict: true,
        skipLibCheck: true,
        outDir: "dist",
        rootDir: "src",
        esModuleInterop: true,
      },
      include: ["src", "tests"],
    },
    null,
    2,
  );
}

export function vitestConfig(): string {
  return `import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
`;
}

export function oauthConnectHandler(): string {
  return `import type { PlatformId } from "@social-sdk/core";
import { social } from "../social-sdk.js";

export async function handleConnect(platform: PlatformId) {
  const result = await social.auth.connect(platform);
  return result;
}
`;
}

export function oauthCallbackHandler(): string {
  return `import type { PlatformId } from "@social-sdk/core";
import { social } from "../social-sdk.js";

/** Public account fields only — never return raw tokens to HTTP clients. */
export function toPublicAccount(account: {
  id: string;
  platform: PlatformId;
  displayName: string;
  username?: string;
  accountType?: string;
  organizationId?: string;
}) {
  return {
    id: account.id,
    platform: account.platform,
    displayName: account.displayName,
    username: account.username,
    accountType: account.accountType,
    organizationId: account.organizationId,
  };
}

export async function handleCallback(
  platform: PlatformId,
  code: string,
  state: string,
) {
  const account = await social.auth.handleCallback({ platform, code, state });
  return toPublicAccount(account);
}
`;
}

export function publishHandler(): string {
  return `import type { PlatformId } from "@social-sdk/core";
import { social } from "../social-sdk.js";

export interface PublishBody {
  platform: PlatformId;
  text: string;
  accountId?: string;
}

export async function handlePublish(body: PublishBody) {
  const result = await social.posts.create({
    platform: body.platform,
    accountId: body.accountId,
    content: { text: body.text },
  });
  return result;
}
`;
}

export function webhookHandler(): string {
  return `import type { PlatformId } from "@social-sdk/core";

export interface WebhookPayload {
  platform: PlatformId;
  body: unknown;
  headers: Record<string, string | string[] | undefined>;
}

/**
 * Stub webhook handler — verify signatures and dispatch events here.
 * See your provider docs for verification requirements.
 * Do not log raw headers/bodies (may contain secrets / PII).
 */
export async function handleWebhook({ platform }: WebhookPayload) {
  console.log(\`[webhook:\${platform}] received\`);
  return { received: true, platform };
}
`;
}
