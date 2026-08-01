export type LogLevel = "debug" | "info" | "warn" | "error" | "silent";

export interface LogEvent {
  level: LogLevel;
  message: string;
  timestamp: number;
  correlationId?: string;
  platform?: string;
  operation?: string;
  requestId?: string;
  durationMs?: number;
  retries?: number;
  data?: Record<string, unknown>;
}

export type Logger = (event: LogEvent) => void;

export interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  jitter: boolean;
  retryableStatuses: number[];
}

export interface HttpRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
  correlationId?: string;
  idempotencyKey?: string;
  retry?: Partial<RetryConfig>;
}

export interface HttpResponse<T = unknown> {
  data: T;
  status: number;
  headers: Record<string, string>;
  requestId?: string;
  durationMs: number;
  retries: number;
  raw: unknown;
}
