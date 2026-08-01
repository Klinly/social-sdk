import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AskBoard } from "@/components/ask-board";
import { DocsProviderGrid } from "@/components/docs-provider-grid";
import { Markdown } from "@/components/markdown";
import {
  isProviderBrandId,
  PROVIDER_BRAND_LABEL,
  ProviderLogo,
} from "@/components/provider-logo";
import {
  DOC_NAV,
  getAllDocSlugs,
  getDoc,
  getDocNeighbors,
  getSubTabs,
  getTabGroupSlug,
} from "@/lib/docs";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllDocSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getDoc(slug);
  if (!page) return {};
  return {
    title: page.title,
    description: page.description,
  };
}

function isNavActive(itemSlug: string, current: string, children?: { slug: string }[]) {
  if (itemSlug === current) return true;
  return Boolean(children?.some((c) => c.slug === current));
}

export default async function DocsSlugPage({ params }: Props) {
  const { slug } = await params;
  const page = getDoc(slug);
  if (!page) notFound();

  const { prev, next } = getDocNeighbors(slug);
  const brand = isProviderBrandId(slug) ? slug : null;
  const subTabs = getSubTabs(slug);
  const tabGroup = getTabGroupSlug(slug);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-6xl">
      <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-64 shrink-0 overflow-y-auto border-r border-border px-3 py-8 lg:block">
        <p className="mb-4 px-2.5 font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
          Documentation
        </p>
        <nav className="space-y-7">
          {DOC_NAV.map((group) => (
            <div key={group.section}>
              <p className="mb-2 px-2.5 font-mono text-[11px] text-muted-foreground">
                {group.section}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isNavActive(item.slug, slug, item.children);
                  const expanded = active && (item.children?.length ?? 0) > 0;
                  return (
                    <li key={item.slug}>
                      <Link
                        href={`/docs/${item.slug}`}
                        className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition ${
                          item.slug === slug
                            ? "bg-muted font-medium text-foreground"
                            : active
                              ? "font-medium text-foreground"
                              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                        }`}
                      >
                        {item.logo ? (
                          <ProviderLogo
                            id={item.logo}
                            className="size-3.5 shrink-0"
                            colored={item.slug !== slug}
                          />
                        ) : null}
                        <span className="min-w-0 flex-1">{item.title}</span>
                        {item.children && item.children.length > 0 ? (
                          <span
                            className={`font-mono text-[10px] ${
                              expanded ? "text-foreground" : "text-muted-foreground"
                            }`}
                            aria-hidden
                          >
                            {expanded ? "▾" : "▸"}
                          </span>
                        ) : null}
                      </Link>
                      {expanded ? (
                        <ul className="mt-0.5 ml-2 space-y-0.5 border-l border-border pl-2">
                          {item.children!.map((child) => {
                            const childActive = child.slug === slug;
                            return (
                              <li key={child.slug}>
                                <Link
                                  href={`/docs/${child.slug}`}
                                  className={`block rounded-md px-2 py-1 text-[13px] transition ${
                                    childActive
                                      ? "bg-muted font-medium text-foreground"
                                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                                  }`}
                                >
                                  {child.tab}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="border-b border-border px-6 py-3 lg:hidden">
          <label className="sr-only" htmlFor="docs-nav-mobile">
            Docs navigation
          </label>
          <select
            id="docs-nav-mobile"
            defaultValue={slug}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {DOC_NAV.map((g) => (
              <optgroup key={g.section} label={g.section}>
                {g.items.flatMap((item) => [
                  <option key={item.slug} value={item.slug}>
                    {item.title}
                  </option>,
                  ...(item.children ?? []).map((child) => (
                    <option key={child.slug} value={child.slug}>
                      {item.title} · {child.tab}
                    </option>
                  )),
                ])}
              </optgroup>
            ))}
          </select>
          <script
            dangerouslySetInnerHTML={{
              __html: `document.getElementById('docs-nav-mobile')?.addEventListener('change',function(e){window.location.href='/docs/'+e.target.value});`,
            }}
          />
        </div>

        <article className="px-6 py-10 sm:px-10 lg:px-14">
          <p className="mb-6 font-mono text-[12px] tracking-wide text-muted-foreground uppercase">
            {page.section}
            {page.parent ? (
              <>
                {" · "}
                <Link
                  href={`/docs/${page.parent}`}
                  className="hover:text-foreground hover:underline"
                >
                  {getDoc(page.parent)?.title ?? page.parent}
                </Link>
              </>
            ) : null}
          </p>

          {brand ? (
            <div className="mb-8 flex items-center gap-3.5">
              <span className="flex size-12 items-center justify-center rounded-xl border border-border bg-card shadow-sm">
                <ProviderLogo id={brand} className="size-6" />
              </span>
              <div>
                <p className="text-sm text-muted-foreground">Provider guide</p>
                <p className="text-lg font-medium tracking-tight text-foreground">
                  {PROVIDER_BRAND_LABEL[brand]}
                </p>
              </div>
            </div>
          ) : null}

          {subTabs.length > 0 && tabGroup ? (
            <div className="mb-8 -mx-1 overflow-x-auto">
              <div
                role="tablist"
                aria-label={`${getDoc(tabGroup)?.title ?? "Section"} topics`}
                className="inline-flex min-w-full gap-1 rounded-xl border border-border bg-muted/40 p-1 sm:min-w-0"
              >
                {subTabs.map((tab) => {
                  const active = tab.slug === slug;
                  return (
                    <Link
                      key={tab.slug}
                      role="tab"
                      aria-selected={active}
                      href={`/docs/${tab.slug}`}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-sm transition ${
                        active
                          ? "bg-card font-medium text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {tab.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}

          {slug === "providers" ? <DocsProviderGrid /> : null}

          <Markdown md={page.body} />

          {slug === "ask" ? <AskBoard /> : null}

          <nav className="mt-16 flex items-stretch gap-3 border-t border-border pt-8">
            {prev ? (
              <Link
                href={`/docs/${prev.slug}`}
                className="group flex flex-1 flex-col rounded-xl border border-border px-4 py-3 transition hover:border-foreground/20 hover:bg-muted/40"
              >
                <span className="font-mono text-[11px] text-muted-foreground">Previous</span>
                <span className="mt-1 flex items-center gap-2 text-sm font-medium text-foreground group-hover:underline">
                  {prev.slug && isProviderBrandId(prev.slug) ? (
                    <ProviderLogo id={prev.slug} className="size-3.5" />
                  ) : null}
                  ← {prev.title}
                </span>
              </Link>
            ) : (
              <div className="flex-1" />
            )}
            {next ? (
              <Link
                href={`/docs/${next.slug}`}
                className="group flex flex-1 flex-col items-end rounded-xl border border-border px-4 py-3 text-right transition hover:border-foreground/20 hover:bg-muted/40"
              >
                <span className="font-mono text-[11px] text-muted-foreground">Next</span>
                <span className="mt-1 flex items-center gap-2 text-sm font-medium text-foreground group-hover:underline">
                  {next.title} →
                  {isProviderBrandId(next.slug) ? (
                    <ProviderLogo id={next.slug} className="size-3.5" />
                  ) : null}
                </span>
              </Link>
            ) : null}
          </nav>
        </article>
      </div>
    </div>
  );
}
