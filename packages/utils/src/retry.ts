import type { RetryConfig } from "@social-sdk/types";
import { sleep } from "./crypto.js";

export const DEFAULT_RETRY: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 250,
  maxDelayMs: 8_000,
  jitter: true,
  retryableStatuses: [408, 429, 500, 502, 503, 504],
};

export function mergeRetry(partial?: Partial<RetryConfig>): RetryConfig {
  return { ...DEFAULT_RETRY, ...partial };
}

export function computeBackoff(
  attempt: number,
  config: RetryConfig,
  retryAfterMs?: number,
): number {
  if (retryAfterMs !== undefined && retryAfterMs > 0) {
    return Math.min(retryAfterMs, config.maxDelayMs);
  }
  const exp = Math.min(config.maxDelayMs, config.baseDelayMs * 2 ** attempt);
  if (!config.jitter) return exp;
  const jitter = Math.random() * 0.4 * exp;
  return Math.floor(exp - 0.2 * exp + jitter);
}

export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: {
    config?: Partial<RetryConfig>;
    shouldRetry?: (error: unknown, attempt: number) => boolean | Promise<boolean>;
    onRetry?: (error: unknown, attempt: number, delayMs: number) => void;
    getRetryAfterMs?: (error: unknown) => number | undefined;
  } = {},
): Promise<T> {
  const config = mergeRetry(options.config);
  let lastError: unknown;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      if (attempt >= config.maxRetries) break;

      const should =
        options.shouldRetry !== undefined
          ? await options.shouldRetry(error, attempt)
          : true;
      if (!should) break;

      const delay = computeBackoff(
        attempt,
        config,
        options.getRetryAfterMs?.(error),
      );
      options.onRetry?.(error, attempt, delay);
      await sleep(delay);
    }
  }

  throw lastError;
}
