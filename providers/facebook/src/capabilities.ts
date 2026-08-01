import type { PlatformCapabilities } from "@social-sdk/types";
import { DEFAULT_SCOPES } from "./oauth.js";

export function getFacebookCapabilities(): PlatformCapabilities {
  return {
    platform: "facebook",
    posts: {
      text: true,
      images: true,
      video: false,
      stories: false,
      threads: false,
      polls: false,
      linkPreview: true,
      altText: false,
      maxCharacters: 63206,
      maxImages: 10,
      supportedMimeTypes: ["image/jpeg", "image/png", "image/gif", "image/webp"],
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
      comments: true,
      analytics: true,
      webhooks: true,
      scheduling: false,
    },
    accountTypes: ["page"],
  };
}
