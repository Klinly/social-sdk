import type { PlatformId } from "./platform.js";

export type ErrorCode =
  | "missing_permission"
  | "invalid_token"
  | "token_expired"
  | "rate_limited"
  | "validation_error"
  | "media_upload_failed"
  | "publish_failed"
  | "not_found"
  | "network_error"
  | "timeout"
  | "oauth_error"
  | "unsupported_capability"
  | "duplicate_request"
  | "provider_error"
  | "configuration_error"
  | "cancelled"
  | "unknown";

export interface SocialError {
  platform: PlatformId;
  operation: string;
  code: ErrorCode;
  retryable: boolean;
  message: string;
  providerMessage?: string;
  providerCode?: string;
  status?: number;
  correlationId?: string;
  requestId?: string;
  retryAfterMs?: number;
  details?: Record<string, unknown>;
  raw?: unknown;
}

export function isSocialError(value: unknown): value is SocialError {
  return (
    typeof value === "object" &&
    value !== null &&
    "platform" in value &&
    "operation" in value &&
    "code" in value &&
    "retryable" in value &&
    "message" in value
  );
}
