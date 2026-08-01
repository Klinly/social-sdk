import Link from "next/link";
import { PROVIDERS } from "@/lib/icons";

const SHIPPING = new Set(["x", "bluesky", "instagram", "facebook"]);

export function ProviderStrip() {
  return (
    <div>
      <div className="square-grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {PROVIDERS.map((provider) => {
          const live = SHIPPING.has(provider.id);
          return (
            <div
              key={provider.id}
              title={live ? provider.name : `${provider.name} — coming soon`}
              className="square-cell flex aspect-square flex-col items-center justify-center gap-3 p-4"
            >
              <provider.Icon
                className={`size-6 ${live ? "text-foreground" : "text-muted-foreground/60"}`}
              />
              <div className="text-center">
                <p
                  className={`text-sm font-medium tracking-tight ${
                    live ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {provider.name}
                </p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {live ? "Live" : "Soon"}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Four providers shipping now —{" "}
        <Link
          href="/docs/providers"
          className="text-foreground underline-offset-4 hover:underline"
        >
          see the roadmap →
        </Link>
      </p>
    </div>
  );
}
