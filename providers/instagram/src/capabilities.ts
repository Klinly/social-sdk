import type { PlatformCapabilities } from "@social-sdk/types";
import { DEFAULT_SCOPES } from "./oauth.js";

export function getInstagramCapabilities(): PlatformCapabilities {
  return {
    platform: "instagram",
    posts: {
      text: true,
      images: true,
      video: true,
      stories: false,
      threads: false,
      polls: false,
      linkPreview: false,
      altText: false,
      maxCharacters: 2200,
      maxImages: 10,
      maxVideoDurationSec: 900,
      supportedMimeTypes: [
        "image/jpeg",
        "image/png",
        "image/webp",
        "video/mp4",
        "video/quicktime",
      ],
    },
    authentication: {
      business: true,
      personal: false,
      pages: true,
      organizations: false,
      pkce: false,
      refreshTokens: true,
    },
    permissions: [...DEFAULT_SCOPES],
    features: {
      delete: true,
      edit: false,
      comments: false,
      analytics: true,
      webhooks: true,
      scheduling: false,
    },
    accountTypes: ["business"],
  };
}
