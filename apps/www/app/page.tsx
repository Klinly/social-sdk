import Link from "next/link";
import { CodeBlock, CodeTabs } from "@/components/code-block";
import { InstallCommand } from "@/components/install-command";
import { ProviderMarquee } from "@/components/provider-marquee";
import { ProviderStrip } from "@/components/provider-strip";

const HERO_TABS = [
  {
    id: "publish",
    title: "publish.ts",
    highlightLines: [12, 13, 14, 15],
    code: `import { createSocialSDK, createXProvider } from "social-sdk";

const social = createSocialSDK({
  providers: [createXProvider()],
  storage,
  credentials: { x: { clientId, clientSecret, redirectUri } },
});

await social.auth.connect("x");

const result = await social.posts.create({
  platforms: ["x", "bluesky"],
  text: "Ship once. Reach everywhere.",
  idempotencyKey: "launch-1",
});`,
  },
  {
    id: "oauth",
    title: "oauth.ts",
    highlightLines: [1, 2, 3],
    code: `const { authorizationUrl } = await social.auth.connect("instagram");

// …user redirects back …
const account = await social.auth.handleCallback({
  platform: "instagram",
  code,
  state,
});`,
  },
  {
    id: "caps",
    title: "capabilities.ts",
    highlightLines: [2, 3, 4],
    code: `const caps = await social.capabilities("x");

caps.posts.maxCharacters; // 280
caps.posts.maxImages;     // 4
caps.authentication.pkce; // true`,
  },
];

const FEATURE_TILES = [
  {
    label: "01",
    title: "Unified OAuth",
    body: "PKCE, state validation, refresh, and reconnect — one flow across every network.",
  },
  {
    label: "02",
    title: "Partial success",
    body: "Publish to many platforms. A single failure never collapses the whole request.",
  },
  {
    label: "03",
    title: "BYO credentials",
    body: "Official APIs only. No hosted proxy. Tokens live in storage you control.",
  },
  {
    label: "04",
    title: "Capability map",
    body: "Query limits, media rules, and auth modes before you build UI or agent tools.",
  },
  {
    label: "05",
    title: "Idempotent publish",
    body: "Correlation IDs, retries with backoff, and keys that keep double-posts out.",
  },
  {
    label: "06",
    title: "Mock provider",
    body: "Deterministic local provider for CI — same SDK path as production.",
  },
];

const FLOW = [
  {
    step: "01",
    title: "Connect",
    body: "Start OAuth with PKCE. Handle the callback. Persist tokens your way.",
  },
  {
    step: "02",
    title: "Inspect",
    body: "Read capabilities so payloads match each platform’s real constraints.",
  },
  {
    step: "03",
    title: "Publish",
    body: "One call, many networks — with per-platform results and escape hatches.",
  },
];

const RELIABILITY = [
  {
    num: "01",
    title: "Structured errors",
    body: "Typed codes, retryable flags, and provider messages — never vague strings.",
  },
  {
    num: "02",
    title: "Token refresh",
    body: "Expiry skew handling is built into the client so reconnects stay quiet.",
  },
  {
    num: "03",
    title: "Raw escape hatch",
    body: "Every result still exposes provider-native data when you need the edge.",
  },
  {
    num: "04",
    title: "CLI tooling",
    body: "Scaffold apps and diagnose OAuth tokens without leaving the terminal.",
  },
];

const COMPARE_ROWS = [
  {
    without: "Four OAuth implementations",
    with: "One connect + callback API",
  },
  {
    without: "Custom retry / rate-limit logic",
    with: "Retries and idempotency included",
  },
  {
    without: "Guessing platform limits",
    with: "capabilities() as source of truth",
  },
  {
    without: "Fragile multi-post fanout",
    with: "Partial success by design",
  },
];

const AGENT_LINKS = [
  {
    href: "/docs/capabilities",
    title: "Capabilities",
    body: "Inspect limits before you generate a payload.",
  },
  {
    href: "/docs/errors",
    title: "Errors",
    body: "Structured codes agents can branch on.",
  },
  {
    href: "/docs/mock-provider",
    title: "Mock provider",
    body: "Same SDK path in CI — no live keys required.",
  },
];

export default function HomePage() {
  return (
    <main>
      {/* Hero */}
      <section className="border-b border-border">
        <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-6xl flex-col justify-center px-4 pb-16 pt-16 md:px-6 md:pb-24 md:pt-20">
          <div className="mx-auto max-w-4xl text-center">
            <p className="animate-rise section-label">social-sdk</p>
            <h1 className="animate-rise animate-rise-delay-1 mt-5 whitespace-nowrap text-[clamp(1.75rem,5vw,3.75rem)] leading-[1.05] tracking-[-0.05em] text-foreground">
              The SDK for social APIs
            </h1>
            <p className="animate-rise animate-rise-delay-2 mx-auto mt-6 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              One TypeScript client for OAuth and publishing across X, Bluesky, Instagram,
              Facebook, and more.
            </p>
            <div className="animate-rise animate-rise-delay-3 mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/docs/quickstart"
                className="inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              >
                Get started
              </Link>
              <Link
                href="/docs/introduction"
                className="inline-flex h-11 items-center rounded-lg border border-border bg-card px-5 text-sm font-medium text-foreground transition hover:bg-muted"
              >
                Read the docs
              </Link>
            </div>
          </div>

          <div className="animate-rise animate-rise-delay-4 mx-auto mt-14 w-full max-w-3xl">
            <CodeTabs tabs={HERO_TABS} />
          </div>

          <div className="animate-rise animate-rise-delay-4 mx-auto mt-14 w-full max-w-5xl">
            <ProviderMarquee />
          </div>
        </div>
      </section>

      {/* Install */}
      <section className="border-b border-border py-20 md:py-28">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:items-end lg:gap-16">
            <div>
              <p className="section-label">Install</p>
              <h2 className="mt-4 text-3xl tracking-tight sm:text-4xl">
                One package.
                <br />
                Every network.
              </h2>
              <p className="mt-4 max-w-md text-muted-foreground">
                Drop it into Next.js, Express, Hono, or Fastify. Wire your credentials. Ship.
              </p>
            </div>
            <InstallCommand />
          </div>
        </div>
      </section>

      {/* Square feature grid */}
      <section className="border-b border-border py-20 md:py-28">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="mb-12 max-w-2xl">
            <p className="section-label">Platform</p>
            <h2 className="mt-4 text-3xl tracking-tight sm:text-4xl">
              Built like infrastructure
            </h2>
            <p className="mt-4 text-muted-foreground">
              Everything you fight for on each social API — auth, fanout, limits, failures —
              normalized into one sharp surface.
            </p>
          </div>

          <div className="square-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURE_TILES.map((tile) => (
              <div key={tile.label} className="square-cell flex min-h-[220px] flex-col p-7 md:p-8">
                <span className="font-mono text-[11px] text-muted-foreground">{tile.label}</span>
                <h3 className="mt-8 text-xl tracking-tight text-foreground">{tile.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{tile.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Flow */}
      <section className="border-b border-border py-20 md:py-28">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="mb-12 text-center">
            <p className="section-label">Workflow</p>
            <h2 className="mt-4 text-3xl tracking-tight sm:text-4xl">Three steps. Done.</h2>
            <p className="mx-auto mt-4 max-w-lg text-muted-foreground">
              Connect accounts, inspect what each platform allows, then publish with confidence.
            </p>
          </div>

          <div className="square-grid grid-cols-1 md:grid-cols-3">
            {FLOW.map((item, i) => (
              <div key={item.step} className="square-cell relative min-h-[240px] p-8">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-muted-foreground">{item.step}</span>
                  {i < FLOW.length - 1 ? (
                    <span
                      className="pulse-line hidden font-mono text-xs text-muted-foreground md:inline"
                      aria-hidden="true"
                    >
                      →
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-10 text-2xl tracking-tight">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Providers square grid */}
      <section className="border-b border-border py-20 md:py-28">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="mb-12 max-w-2xl">
            <p className="section-label">Providers</p>
            <h2 className="mt-4 text-3xl tracking-tight sm:text-4xl">
              A growing square of networks
            </h2>
            <p className="mt-4 text-muted-foreground">
              Same provider contract everywhere. Add a folder when you need the next platform —
              core stays untouched.
            </p>
          </div>
          <ProviderStrip />
        </div>
      </section>

      {/* Compare */}
      <section className="border-b border-border py-20 md:py-28">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <p className="section-label">Why it exists</p>
            <h2 className="mt-4 text-3xl tracking-tight sm:text-4xl">
              Stop rewriting OAuth forever
            </h2>
            <p className="mt-4 text-muted-foreground">
              The same pain on every project — until you normalize it once.
            </p>
          </div>

          <div className="overflow-hidden border border-border bg-card">
            <div className="grid grid-cols-1 border-b border-border md:grid-cols-[1fr_auto_1fr]">
              <div className="border-b border-border px-6 py-4 md:border-b-0 md:border-r md:px-8">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Without
                </p>
                <p className="mt-1 text-sm font-medium text-muted-foreground">Hand-rolled glue</p>
              </div>
              <div className="hidden items-center justify-center px-4 md:flex" aria-hidden="true">
                <span className="font-mono text-xs text-muted-foreground">→</span>
              </div>
              <div className="px-6 py-4 md:border-l md:border-border md:px-8">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  With
                </p>
                <p className="mt-1 text-sm font-medium text-foreground">social-sdk</p>
              </div>
            </div>

            {COMPARE_ROWS.map((row, i) => (
              <div
                key={row.with}
                className={`grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] ${
                  i < COMPARE_ROWS.length - 1 ? "border-b border-border" : ""
                }`}
              >
                <div className="flex items-start gap-3 border-b border-border px-6 py-5 md:border-b-0 md:border-r md:px-8">
                  <span
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-border text-[10px] text-muted-foreground"
                    aria-hidden="true"
                  >
                    ×
                  </span>
                  <p className="text-sm leading-relaxed text-muted-foreground line-through decoration-border">
                    {row.without}
                  </p>
                </div>
                <div className="hidden items-center justify-center px-4 md:flex" aria-hidden="true">
                  <span className="size-1 rounded-full bg-border" />
                </div>
                <div className="flex items-start gap-3 px-6 py-5 md:border-l md:border-border md:px-8">
                  <span
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-foreground text-[10px] text-background"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <p className="text-sm font-medium leading-relaxed text-foreground">{row.with}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Reliability */}
      <section className="border-b border-border py-20 md:py-28">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="grid items-end gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            <div>
              <p className="section-label">Reliability</p>
              <h2 className="mt-4 text-3xl tracking-tight sm:text-4xl">
                Production details,
                <br />
                not demos
              </h2>
              <p className="mt-4 max-w-md text-muted-foreground">
                The hard parts of social integrations are already modeled — so you ship product,
                not adapter glue.
              </p>
            </div>
            <CodeBlock
              filename="result.ts"
              highlightLines={[1, 2, 3, 4, 5]}
              code={`const result = await social.posts.create({
  platforms: ["x", "instagram"],
  text: "Launch day.",
  idempotencyKey: "launch-day",
});

// result.results[0].ok === true
// result.results[1].error?.retryable`}
            />
          </div>

          <div className="mt-12 square-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {RELIABILITY.map((item) => (
              <div key={item.num} className="square-cell flex min-h-[200px] flex-col p-6 md:p-7">
                <span className="font-mono text-[11px] text-muted-foreground">{item.num}</span>
                <h3 className="mt-auto pt-10 text-base font-medium tracking-tight text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Agents */}
      <section className="border-b border-border py-20 md:py-28">
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="mb-12 max-w-2xl">
            <p className="section-label">Agents & apps</p>
            <h2 className="mt-4 text-3xl tracking-tight sm:text-4xl">
              The same publish path for humans and coding agents
            </h2>
            <p className="mt-4 text-muted-foreground">
              Capability discovery and structured errors make social-sdk readable for LLMs — and
              reliable for the apps they build.
            </p>
          </div>

          <div className="square-grid grid-cols-1 lg:grid-cols-3">
            {AGENT_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="square-cell group flex min-h-[200px] flex-col p-7 transition-colors hover:bg-muted/40 md:p-8"
              >
                <span className="font-mono text-[11px] text-muted-foreground">Docs</span>
                <h3 className="mt-auto pt-12 text-xl tracking-tight text-foreground group-hover:underline group-hover:underline-offset-4">
                  {link.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{link.body}</p>
                <span className="mt-6 font-mono text-xs text-muted-foreground transition group-hover:text-foreground">
                  Open →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-b border-border py-24 md:py-32">
        <div className="mx-auto max-w-3xl px-4 text-center md:px-6">
          <p className="section-label">Start building</p>
          <h2 className="mt-5 text-3xl tracking-tight sm:text-5xl">
            Ship social in an afternoon
          </h2>
          <p className="mx-auto mt-5 max-w-md text-muted-foreground">
            Scaffold with the CLI, connect a mock account, then swap in live providers when you’re
            ready.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/docs/quickstart"
              className="inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              Quickstart
            </Link>
            <a
              href="https://github.com/klinly/social-sdk"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center rounded-lg border border-border bg-card px-5 text-sm font-medium transition hover:bg-muted"
            >
              GitHub
            </a>
          </div>
        </div>
      </section>

      <footer className="py-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 md:flex-row md:items-start md:justify-between md:px-6">
          <div>
            <p className="font-semibold tracking-tight text-foreground">social-sdk</p>
            <p className="mt-2 max-w-xs text-sm text-muted-foreground">
              BYO credentials. Official APIs only. Open source.
            </p>
          </div>
          <div className="flex gap-16 text-sm">
            <div className="space-y-3">
              <p className="section-label">Product</p>
              <Link href="/docs/introduction" className="block text-muted-foreground hover:text-foreground">
                Docs
              </Link>
              <Link href="/docs/providers" className="block text-muted-foreground hover:text-foreground">
                Providers
              </Link>
              <Link href="/docs/cli" className="block text-muted-foreground hover:text-foreground">
                CLI
              </Link>
            </div>
            <div className="space-y-3">
              <p className="section-label">Source</p>
              <a
                href="https://github.com/klinly/social-sdk"
                target="_blank"
                rel="noreferrer"
                className="block text-muted-foreground hover:text-foreground"
              >
                GitHub
              </a>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
