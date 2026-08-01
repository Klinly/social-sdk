import type { AccountType, PlatformCapabilities } from "@social-sdk/types";

export const MOCK_PLATFORM_ID = "mock" as const;

export function createMockCapabilities(): PlatformCapabilities {
  return {
    platform: MOCK_PLATFORM_ID,
    posts: {
      text: true,
      images: true,
      video: true,
      stories: false,
      threads: true,
      polls: false,
      linkPreview: true,
      altText: true,
      maxCharacters: 5000,
      maxImages: 10,
      maxVideoDurationSec: 600,
      maxMediaBytes: 50 * 1024 * 1024,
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
      business: true,
      personal: true,
      pages: true,
      organizations: true,
      pkce: true,
      refreshTokens: true,
    },
    permissions: [
      "read",
      "write",
      "publish",
      "delete",
      "analytics",
      "webhooks",
      "comments",
    ],
    features: {
      delete: true,
      edit: false,
      comments: true,
      analytics: true,
      webhooks: true,
      scheduling: false,
    },
    accountTypes: ["personal", "business", "page", "organization"] satisfies AccountType[],
    raw: { provider: "mock", version: "0.1.0" },
  };
}
