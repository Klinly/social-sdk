import Link from "next/link";
import {
  PROVIDER_BRAND_LABEL,
  ProviderLogo,
  type ProviderBrandId,
} from "@/components/provider-logo";

const LIVE: { id: ProviderBrandId; blurb: string }[] = [
  { id: "x", blurb: "OAuth 2.0 PKCE · tweets & media" },
  { id: "bluesky", blurb: "App password · AT Proto posts" },
  { id: "instagram", blurb: "Meta Graph · business publish" },
  { id: "facebook", blurb: "Page posts & photos" },
];

export function DocsProviderGrid() {
  return (
    <div className="not-prose mb-10 grid gap-3 sm:grid-cols-2">
      {LIVE.map((p) => (
        <Link
          key={p.id}
          href={`/docs/${p.id}`}
          className="group flex items-center gap-3.5 rounded-xl border border-border bg-card px-4 py-3.5 transition hover:border-foreground/25 hover:bg-muted/50"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
            <ProviderLogo id={p.id} className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground group-hover:underline">
              {PROVIDER_BRAND_LABEL[p.id]}
            </span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
              {p.blurb}
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}
