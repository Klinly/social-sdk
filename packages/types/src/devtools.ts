import type { PlatformId } from "./platform.js";
import type { LogEvent } from "./logging.js";

/** Runtime environment — SDK API stays identical across all three. */
export type SdkEnvironment = "sandbox" | "shadow" | "production";

/** Failure / edge-case scenarios that can be forced per provider. */
export type ScenarioId =
  | "oauth_expired"
  | "invalid_token"
  | "rate_limited"
  | "server_error"
  | "bad_gateway"
  | "timeout"
  | "network_offline"
  | "permission_missing"
  | "invalid_scope"
  | "media_too_large"
  | "upload_failed"
  | "webhook_failure"
  | "malformed_json"
  | "slow_network"
  | "partial_failure"
  | "provider_outage";

export type TimelineSeverity = "info" | "success" | "warn" | "error";

export type TimelineEventType =
  | "oauth_started"
  | "oauth_completed"
  | "token_refreshed"
  | "post_created"
  | "post_deleted"
  | "media_uploaded"
  | "webhook_received"
  | "retry"
  | "rate_limited"
  | "error"
  | "request"
  | "scenario"
  | "environment_changed"
  | "sdk_init"
  | "validate"
  | "disconnect";

/** Rich inspected request for local diagnostics. */
export interface InspectedRequest {
  id: string;
  type: "request";
  /** Defaults to Date.now() when omitted at record time. */
  timestamp?: number;
  /** High-level SDK call, e.g. social.posts.create */
  sdkFunction: string;
  platform?: PlatformId | string;
  environment?: SdkEnvironment;
  correlationId?: string;
  requestId?: string;
  durationMs?: number;
  retries?: number;
  status?: number | "error" | "ok";
  severity?: TimelineSeverity;
  method?: string;
  url?: string;
  /** Normalized SDK input before provider mapping */
  sdkPayload?: unknown;
  /** Outbound provider HTTP request */
  providerRequest?: {
    method?: string;
    url?: string;
    headers?: Record<string, string>;
    body?: unknown;
  };
  /** Raw provider response */
  providerResponse?: {
    status?: number;
    headers?: Record<string, string>;
    body?: unknown;
  };
  /** Normalized SDK result */
  normalizedResponse?: unknown;
  error?: {
    code?: string;
    message?: string;
    retryable?: boolean;
    raw?: unknown;
  };
  message?: string;
  level?: string;
}

export interface TimelineEvent {
  id: string;
  type: "timeline";
  event: TimelineEventType;
  /** Defaults to Date.now() when omitted at record time. */
  timestamp?: number;
  platform?: PlatformId | string;
  environment?: SdkEnvironment;
  correlationId?: string;
  latencyMs?: number;
  status?: string | number;
  severity: TimelineSeverity;
  message: string;
  data?: Record<string, unknown>;
}

export interface DevtoolsOptions {
  /** Directory for .social-sdk (default: process.cwd()) */
  cwd?: string;
  /** Also mirror to console (default: true when debug) */
  console?: boolean;
  /** Active environment label written on every event */
  environment?: SdkEnvironment;
  /** Capture HTTP request/response bodies (default: true) */
  captureBodies?: boolean;
}

export interface DevtoolsRecorder {
  recordRequest(request: Omit<InspectedRequest, "type" | "id"> & { id?: string }): void | Promise<void>;
  recordTimeline(event: Omit<TimelineEvent, "type" | "id"> & { id?: string }): void | Promise<void>;
  recordLog(event: LogEvent): void | Promise<void>;
}