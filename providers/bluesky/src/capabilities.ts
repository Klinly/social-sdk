import type { PlatformCapabilities } from "@social-sdk/types";

export const BLUESKY_MAX_CHARACTERS = 300;
export const BLUESKY_MAX_IMAGES = 4;
export const BLUESKY_MAX_IMAGE_BYTES = 1_000_000;

export function getBlueskyCapabilities(): PlatformCapabilities {
  return {
    platform: "bluesky",
    posts: {
      text: true,
      images: true,
      video: false,
      stories: false,
      threads: true,
      polls: false,
      linkPreview: true,
      altText: true,
      maxCharacters: BLUESKY_MAX_CHARACTERS,
      maxImages: BLUESKY_MAX_IMAGES,
      maxMediaBytes: BLUESKY_MAX_IMAGE_BYTES,
      supportedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    },
    authentication: {
      business: false,
      personal: true,
      pages: false,
      organizations: false,
      pkce: false,
      refreshTokens: true,
    },
    permissions: [],
    features: {
      delete: true,
      edit: false,
      comments: true,
      analytics: false,
      webhooks: false,
      scheduling: false,
    },
    accountTypes: ["personal"],
  };
}
