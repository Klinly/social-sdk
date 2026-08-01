import type { PlatformId } from "./platform.js";

export interface MediaItem {
  /** Local file path, URL, or binary bytes. */
  data: string | Uint8Array;
  mimeType: string;
  altText?: string;
  filename?: string;
}

export interface LinkMetadata {
  url: string;
  title?: string;
  description?: string;
  imageUrl?: string;
}

export interface PlatformPostOverride {
  text?: string;
  media?: MediaItem[];
  link?: LinkMetadata;
  /** Provider-specific payload merged into the request. */
  extra?: Record<string, unknown>;
}

export interface CreatePostInput {
  platforms: PlatformId[];
  text?: string;
  media?: MediaItem[];
  link?: LinkMetadata;
  /** Per-platform overrides. */
  overrides?: Partial<Record<PlatformId, PlatformPostOverride>>;
  /** Idempotency key — identical keys prevent duplicate publishes. */
  idempotencyKey?: string;
  /** Correlation ID for tracing across logs and retries. */
  correlationId?: string;
  timeoutMs?: number;
}

export interface PublishResultItem {
  platform: PlatformId;
  success: boolean;
  postId?: string;
  url?: string;
  error?: import("./errors.js").SocialError;
  requestId?: string;
  durationMs: number;
  /** Raw provider response for escape hatch. */
  raw?: unknown;
  retries?: number;
}

export interface CreatePostResult {
  success: boolean;
  results: PublishResultItem[];
  correlationId: string;
  idempotencyKey?: string;
}

export interface DeletePostInput {
  platform: PlatformId;
  postId: string;
  accountId?: string;
}

export interface DeletePostResult {
  success: boolean;
  platform: PlatformId;
  postId: string;
  error?: import("./errors.js").SocialError;
  raw?: unknown;
}
