export interface ProviderHighlight {
  id: string;
  label: string;
  packageName: string;
  auth: string;
  highlights: string[];
  status: "stable" | "beta" | "mock";
}

export interface CapabilityRow {
  platform: string;
  label: string;
  posts: {
    text: boolean;
    images: boolean;
    video: boolean;
    stories: boolean;
    threads: boolean;
    polls: boolean;
    linkPreview: boolean;
    altText: boolean;
    maxCharacters?: number;
    maxImages?: number;
    maxVideoDurationSec?: number;
  };
  features: {
    delete: boolean;
    edit: boolean;
    comments: boolean;
    analytics: boolean;
    webhooks: boolean;
    scheduling: boolean;
  };
  auth: {
    personal: boolean;
    business: boolean;
    pages: boolean;
    pkce: boolean;
    refreshTokens: boolean;
  };
  notes?: string;
}

export const PROVIDER_HIGHLIGHTS: ProviderHighlight[] = [
  {
    id: "mock",
    label: "Mock",
    packageName: "@social-sdk/mock-provider",
    auth: "Local OAuth + mock",
    highlights: ["Deterministic mock", "Scenarios", "No credentials"],
    status: "mock",
  },
  {
    id: "x",
    label: "X",
    packageName: "@social-sdk/x",
    auth: "OAuth 2.0 + PKCE",
    highlights: ["Tweets", "Media upload", "Refresh tokens"],
    status: "stable",
  },
  {
    id: "bluesky",
    label: "Bluesky",
    packageName: "@social-sdk/bluesky",
    auth: "App password / session",
    highlights: ["AT Proto", "Images", "Threads"],
    status: "stable",
  },
  {
    id: "instagram",
    label: "Instagram",
    packageName: "@social-sdk/instagram",
    auth: "Meta OAuth (business)",
    highlights: ["Image/video publish", "Containers", "Insights"],
    status: "stable",
  },
  {
    id: "facebook",
    label: "Facebook",
    packageName: "@social-sdk/facebook",
    auth: "Meta Page tokens",
    highlights: ["Page posts", "Photos", "Engagement"],
    status: "stable",
  },
];

/** Static capability matrix for the CLI. */
export const CAPABILITY_CATALOG: CapabilityRow[] = [
  {
    platform: "mock",
    label: "Mock",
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
    },
    features: {
      delete: true,
      edit: false,
      comments: true,
      analytics: true,
      webhooks: true,
      scheduling: false,
    },
    auth: {
      personal: true,
      business: true,
      pages: true,
      pkce: true,
      refreshTokens: true,
    },
    notes: "Local mock — no credentials required",
  },
  {
    platform: "x",
    label: "X",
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
    },
    features: {
      delete: true,
      edit: false,
      comments: false,
      analytics: false,
      webhooks: false,
      scheduling: false,
    },
    auth: {
      personal: true,
      business: false,
      pages: false,
      pkce: true,
      refreshTokens: true,
    },
  },
  {
    platform: "bluesky",
    label: "Bluesky",
    posts: {
      text: true,
      images: true,
      video: false,
      stories: false,
      threads: true,
      polls: false,
      linkPreview: true,
      altText: true,
      maxCharacters: 300,
      maxImages: 4,
    },
    features: {
      delete: true,
      edit: false,
      comments: true,
      analytics: false,
      webhooks: false,
      scheduling: false,
    },
    auth: {
      personal: true,
      business: false,
      pages: false,
      pkce: false,
      refreshTokens: true,
    },
    notes: "App-password / session JWT auth",
  },
  {
    platform: "instagram",
    label: "Instagram",
    posts: {
      text: false,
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
    },
    features: {
      delete: true,
      edit: false,
      comments: false,
      analytics: true,
      webhooks: true,
      scheduling: false,
    },
    auth: {
      personal: false,
      business: true,
      pages: true,
      pkce: false,
      refreshTokens: true,
    },
    notes: "Public HTTPS media URLs required · text-only not supported",
  },
  {
    platform: "facebook",
    label: "Facebook",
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
    },
    features: {
      delete: true,
      edit: false,
      comments: true,
      analytics: true,
      webhooks: true,
      scheduling: false,
    },
    auth: {
      personal: false,
      business: false,
      pages: true,
      pkce: false,
      refreshTokens: true,
    },
    notes: "Page tokens · photo URLs must be public HTTPS",
  },
];
