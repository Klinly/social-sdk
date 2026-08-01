import type {
  HttpRequestOptions,
  HttpResponse,
  Logger,
  RetryConfig,
} from "@social-sdk/types";
import { createId } from "./crypto.js";
import { maskDeep, maskHeaders } from "./devtools.js";
import { createError, mapHttpStatusToCode } from "./errors.js";
import { log } from "./logger.js";
import { mergeRetry, withRetry } from "./retry.js";

export interface HttpClientOptions {
  baseUrl?: string;
  defaultHeaders?: Record<string, string>;
  timeoutMs?: number;
  retry?: Partial<RetryConfig>;
  logger?: Logger;
  platform?: string;
  /** When true, attach full request/response payloads onto log `data` for local request inspection. */
  captureBodies?: boolean;
}

function buildUrl(
  baseUrl: string | undefined,
  path: string,
  query?: HttpRequestOptions["query"],
): string {
  const url = path.startsWith("http")
    ? new URL(path)
    : new URL(path, baseUrl ?? "http://localhost");

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function headersToRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function extractRequestId(headers: Record<string, string>): string | undefined {
  return (
    headers["x-request-id"] ??
    headers["x-response-id"] ??
    headers["x-amzn-requestid"] ??
    headers["cf-ray"]
  );
}

function tryParseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export function createHttpClient(clientOptions: HttpClientOptions = {}) {
  const defaultTimeout = clientOptions.timeoutMs ?? 30_000;
  const defaultRetry = mergeRetry(clientOptions.retry);

  async function request<T = unknown>(
    path: string,
    options: HttpRequestOptions = {},
  ): Promise<HttpResponse<T>> {
    const correlationId = options.correlationId ?? createId("corr");
    const method = options.method ?? "GET";
    const url = buildUrl(clientOptions.baseUrl, path, options.query);
    const retryConfig = mergeRetry({ ...defaultRetry, ...options.retry });
    const timeoutMs = options.timeoutMs ?? defaultTimeout;

    return withRetry(
      async (attempt) => {
        const started = Date.now();
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
          const headers: Record<string, string> = {
            Accept: "application/json",
            ...clientOptions.defaultHeaders,
            ...options.headers,
            "x-correlation-id": correlationId,
          };
          if (options.idempotencyKey) {
            headers["Idempotency-Key"] = options.idempotencyKey;
          }

          let body: string | Uint8Array | ArrayBuffer | FormData | URLSearchParams | undefined;
          if (options.body !== undefined && options.body !== null) {
            if (
              typeof options.body === "string" ||
              options.body instanceof Uint8Array ||
              options.body instanceof ArrayBuffer ||
              (typeof FormData !== "undefined" && options.body instanceof FormData) ||
              (typeof URLSearchParams !== "undefined" &&
                options.body instanceof URLSearchParams)
            ) {
              body = options.body as
                | string
                | Uint8Array
                | ArrayBuffer
                | FormData
                | URLSearchParams;
            } else {
              headers["Content-Type"] ??= "application/json";
              body = JSON.stringify(options.body);
            }
          }

          const capture = clientOptions.captureBodies !== false;
          const requestBodyForLog =
            capture && body !== undefined
              ? typeof body === "string"
                ? tryParseJson(body)
                : body instanceof URLSearchParams
                  ? body.toString()
                  : "[binary]"
              : undefined;

          log(clientOptions.logger, "debug", `${method} ${url}`, {
            correlationId,
            platform: clientOptions.platform,
            operation: "http",
            retries: attempt,
            data: {
              method,
              url,
              headers: maskHeaders(headers),
              requestBody: maskDeep(requestBodyForLog),
            },
          });

          const res = await fetch(url, {
            method,
            headers,
            body: body as never,
            signal: controller.signal,
          });

          const responseHeaders = headersToRecord(res.headers);
          const requestId = extractRequestId(responseHeaders);
          const durationMs = Date.now() - started;
          const contentType = responseHeaders["content-type"] ?? "";
          let data: unknown;
          let rawText: string | undefined;

          if (contentType.includes("application/json")) {
            rawText = await res.text();
            data = rawText ? JSON.parse(rawText) : null;
          } else {
            rawText = await res.text();
            data = rawText;
          }

          if (!res.ok) {
            const retryAfterHeader = responseHeaders["retry-after"];
            const retryAfterMs = retryAfterHeader
              ? Number(retryAfterHeader) * 1000
              : undefined;

            log(clientOptions.logger, "error", `HTTP ${res.status} ${method} ${url}`, {
              correlationId,
              platform: clientOptions.platform,
              operation: "http",
              requestId,
              durationMs,
              retries: attempt,
              data: {
                method,
                url,
                status: res.status,
                headers: maskHeaders(headers),
                requestBody: maskDeep(requestBodyForLog),
                responseHeaders: maskHeaders(responseHeaders),
                responseBody: capture ? maskDeep(data) : undefined,
              },
            });

            const err = createError({
              platform: clientOptions.platform ?? "unknown",
              operation: "http",
              code: mapHttpStatusToCode(res.status),
              message: `HTTP ${res.status} for ${method} ${url}`,
              status: res.status,
              correlationId,
              requestId,
              retryAfterMs,
              retryable: retryConfig.retryableStatuses.includes(res.status),
              raw: data,
              providerMessage:
                typeof data === "object" &&
                data !== null &&
                "error" in data &&
                typeof (data as { error?: unknown }).error === "object"
                  ? JSON.stringify((data as { error: unknown }).error)
                  : typeof data === "string"
                    ? data.slice(0, 500)
                    : undefined,
            });

            if (retryConfig.retryableStatuses.includes(res.status) && attempt < retryConfig.maxRetries) {
              throw err;
            }

            // Non-retryable HTTP errors still surface as thrown SocialError
            // so callers can catch and normalize.
            throw err;
          }

          log(clientOptions.logger, "debug", `OK ${method} ${url}`, {
            correlationId,
            platform: clientOptions.platform,
            operation: "http",
            requestId,
            durationMs,
            retries: attempt,
            data: {
              method,
              url,
              status: res.status,
              headers: maskHeaders(headers),
              requestBody: maskDeep(requestBodyForLog),
              responseHeaders: maskHeaders(responseHeaders),
              responseBody: capture ? maskDeep(data) : undefined,
            },
          });

          return {
            data: data as T,
            status: res.status,
            headers: responseHeaders,
            requestId,
            durationMs,
            retries: attempt,
            raw: data,
          };
        } catch (error) {
          if (
            error &&
            typeof error === "object" &&
            "code" in error &&
            "platform" in error
          ) {
            throw error;
          }

          const isAbort =
            error instanceof Error &&
            (error.name === "AbortError" || error.message.includes("aborted"));

          throw createError({
            platform: clientOptions.platform ?? "unknown",
            operation: "http",
            code: isAbort ? "timeout" : "network_error",
            message: isAbort
              ? `Request timed out after ${timeoutMs}ms`
              : error instanceof Error
                ? error.message
                : "Network request failed",
            correlationId,
            retryable: true,
            raw: error,
          });
        } finally {
          clearTimeout(timer);
        }
      },
      {
        config: retryConfig,
        shouldRetry: (error) => {
          if (
            error &&
            typeof error === "object" &&
            "retryable" in error &&
            typeof (error as { retryable: unknown }).retryable === "boolean"
          ) {
            return (error as { retryable: boolean }).retryable;
          }
          return true;
        },
        getRetryAfterMs: (error) => {
          if (
            error &&
            typeof error === "object" &&
            "retryAfterMs" in error &&
            typeof (error as { retryAfterMs?: unknown }).retryAfterMs === "number"
          ) {
            return (error as { retryAfterMs: number }).retryAfterMs;
          }
          return undefined;
        },
        onRetry: (error, attempt, delayMs) => {
          log(clientOptions.logger, "warn", `Retrying after ${delayMs}ms`, {
            correlationId,
            platform: clientOptions.platform,
            operation: "http",
            retries: attempt + 1,
            data: {
              error:
                error && typeof error === "object" && "message" in error
                  ? String((error as { message: unknown }).message)
                  : String(error),
            },
          });
        },
      },
    );
  }

  return { request };
}

export type HttpClient = ReturnType<typeof createHttpClient>;
