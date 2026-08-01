import Link from "next/link";
import { PROVIDERS } from "@/lib/icons";

const BRAND_COLOR: Record<string, string> = {
  x: "#0f1419",
  bluesky: "#0085FF",
  instagram: "#E4405F",
  facebook: "#1877F2",
  threads: "#0f1419",
  linkedin: "#0A66C2",
  tiktok: "#0f1419",
  youtube: "#FF0000",
  discord: "#5865F2",
  reddit: "#FF4500",
  mastodon: "#6364FF",
  pinterest: "#E60023",
};

function LogoRow({ suffix = "" }: { suffix?: string }) {
  return (
    <ul className="marquee__track" aria-hidden={suffix ? true : undefined}>
      {PROVIDERS.map((provider) => (
        <li key={`${provider.id}${suffix}`} className="marquee__item">
          <provider.Icon
            className="size-8 shrink-0"
            data-brand={provider.id}
            style={{ color: BRAND_COLOR[provider.id] ?? "currentColor" }}
          />
          <span className="text-foreground">{provider.name}</span>
        </li>
      ))}
    </ul>
  );
}

export function ProviderMarquee() {
  return (
    <div className="w-full">
      <div className="marquee" aria-label="Supported social platforms">
        <LogoRow />
        <LogoRow suffix="-dup" />
      </div>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        Four live now, more on the way —{" "}
        <Link
          href="/docs/providers"
          className="text-foreground underline-offset-4 hover:underline"
        >
          see every provider →
        </Link>
      </p>
    </div>
  );
}
