import type { LogEvent, Logger, LogLevel } from "@social-sdk/types";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

export function createLogger(options: {
  level?: LogLevel;
  debug?: boolean;
  verbose?: boolean;
  sink?: Logger;
}): Logger {
  const level: LogLevel = options.debug
    ? "debug"
    : options.verbose
      ? "info"
      : (options.level ?? "warn");

  const sink: Logger =
    options.sink ??
    ((event) => {
      if (event.level === "silent") return;
      const line = formatLogEvent(event);
      if (event.level === "error") {
        console.error(line);
      } else if (event.level === "warn") {
        console.warn(line);
      } else {
        // eslint-disable-next-line no-console
        console.log(line);
      }
    });

  return (event: LogEvent) => {
    if (LEVEL_ORDER[event.level] < LEVEL_ORDER[level]) return;
    sink(event);
  };
}

export function formatLogEvent(event: LogEvent): string {
  const parts = [
    `[social-sdk]`,
    event.level.toUpperCase(),
    event.correlationId ? `cid=${event.correlationId}` : null,
    event.platform ? `platform=${event.platform}` : null,
    event.operation ? `op=${event.operation}` : null,
    event.requestId ? `req=${event.requestId}` : null,
    event.durationMs !== undefined ? `${event.durationMs}ms` : null,
    event.retries !== undefined && event.retries > 0 ? `retries=${event.retries}` : null,
    event.message,
  ].filter(Boolean);
  return parts.join(" ");
}

export function log(
  logger: Logger | undefined,
  level: LogLevel,
  message: string,
  data?: Omit<LogEvent, "level" | "message" | "timestamp">,
): void {
  if (!logger || level === "silent") return;
  logger({
    level,
    message,
    timestamp: Date.now(),
    ...data,
  });
}
