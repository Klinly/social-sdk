import type { ErrorCode, PlatformId, SocialError } from "@social-sdk/types";

export interface CreateErrorOptions {
  platform: PlatformId;
  operation: string;
  code: ErrorCode;
  message: string;
  retryable?: boolean;
  providerMessage?: string;
  providerCode?: string;
  status?: number;
  correlationId?: string;
  requestId?: string;
  retryAfterMs?: number;
  details?: Record<string, unknown>;
  raw?: unknown;
}

const RETRYABLE_BY_DEFAULT: ReadonlySet<ErrorCode> = new Set([
  "rate_limited",
  "network_error",
  "timeout",
  "provider_error",
]);

export function createError(options: CreateErrorOptions): SocialError {
  return {
    platform: options.platform,
    operation: options.operation,
    code: options.code,
    retryable: options.retryable ?? RETRYABLE_BY_DEFAULT.has(options.code),
    message: options.message,
    providerMessage: options.providerMessage,
    providerCode: options.providerCode,
    status: options.status,
    correlationId: options.correlationId,
    requestId: options.requestId,
    retryAfterMs: options.retryAfterMs,
    details: options.details,
    raw: options.raw,
  };
}

export function mapHttpStatusToCode(status: number): ErrorCode {
  if (status === 401) return "invalid_token";
  if (status === 403) return "missing_permission";
  if (status === 404) return "not_found";
  if (status === 408) return "timeout";
  if (status === 409) return "duplicate_request";
  if (status === 422) return "validation_error";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "provider_error";
  return "unknown";
}
