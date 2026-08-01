import type { ReactElement, SVGProps } from "react";
import {
  BlueskyIcon,
  FacebookIcon,
  InstagramIcon,
  XIcon,
} from "@/lib/icons";

export type ProviderBrandId = "x" | "bluesky" | "instagram" | "facebook";

type IconComponent = (
  props: SVGProps<SVGSVGElement> & { title?: string },
) => ReactElement;

const ICONS: Record<ProviderBrandId, IconComponent> = {
  x: XIcon,
  bluesky: BlueskyIcon,
  instagram: InstagramIcon,
  facebook: FacebookIcon,
};

/** Brand colors for logos in docs / marketing. */
export const PROVIDER_BRAND_COLOR: Record<ProviderBrandId, string> = {
  x: "currentColor",
  bluesky: "#0085FF",
  instagram: "#E4405F",
  facebook: "#1877F2",
};

export const PROVIDER_BRAND_LABEL: Record<ProviderBrandId, string> = {
  x: "X",
  bluesky: "Bluesky",
  instagram: "Instagram",
  facebook: "Facebook",
};

export function isProviderBrandId(id: string): id is ProviderBrandId {
  return Object.hasOwn(ICONS, id);
}

export function ProviderLogo({
  id,
  className,
  colored = true,
}: {
  id: ProviderBrandId;
  className?: string;
  colored?: boolean;
}) {
  const Icon = ICONS[id];
  return (
    <Icon
      className={className}
      style={colored ? { color: PROVIDER_BRAND_COLOR[id] } : undefined}
      aria-hidden
    />
  );
}
