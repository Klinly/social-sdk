import type { AccountType, PlatformId } from "./platform.js";

export interface PostCapabilities {
  text: boolean;
  images: boolean;
  video: boolean;
  stories: boolean;
  threads: boolean;
  polls: boolean;
  linkPreview: boolean;
  altText: boolean;
  maxCharacters: number;
  maxImages: number;
  maxVideoDurationSec?: number;
  maxMediaBytes?: number;
  supportedMimeTypes: string[];
}

export interface AuthCapabilities {
  business: boolean;
  personal: boolean;
  pages: boolean;
  organizations: boolean;
  pkce: boolean;
  refreshTokens: boolean;
}

export interface PlatformCapabilities {
  platform: PlatformId;
  posts: PostCapabilities;
  authentication: AuthCapabilities;
  permissions: string[];
  features: {
    delete: boolean;
    edit: boolean;
    comments: boolean;
    analytics: boolean;
    webhooks: boolean;
    scheduling: boolean;
  };
  accountTypes: AccountType[];
  raw?: unknown;
}
