import type { PlatformCapabilities } from "@social-sdk/types";
import { X_DEFAULT_SCOPES } from "./config.js";

export function getXCapabilities(): PlatformCapabilities {
  return {
    platform: "x",
    posts: {
      text: true,
      images: true,
      video: true,
      stories: false,
      threads: true,
      polls: false,
      linkPreview: true,
      altText: true,
      maxCharacters: 280,
      maxImages: 4,
      maxVideoDurationSec: 140,
      maxMediaBytes: 512 * 1024 * 1024,
      supportedMimeTypes: [
        "image/jpeg",
        "image/png",
        "image/gif",
        "image/webp",
        "video/mp4",
        "video/quicktime",
      ],
    },
    authentication: {
      business: false,
      personal: true,
      pages: false,
      organizations: false,
      pkce: true,
      refreshTokens: true,
    },
    permissions: [...X_DEFAULT_SCOPES],
    features: {
      delete: true,
      edit: false,
      comments: false,
      analytics: false,
      webhooks: false,
      scheduling: false,
    },
    accountTypes: ["personal"],
  };
}
