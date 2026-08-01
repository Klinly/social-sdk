export const symbols = {
  ok: "✓",
  fail: "✗",
  bullet: "•",
  warn: "!",
} as const;

export function dim(text: string): string {
  return `\x1b[2m${text}\x1b[0m`;
}

export function bold(text: string): string {
  return `\x1b[1m${text}\x1b[0m`;
}

export function green(text: string): string {
  return `\x1b[32m${text}\x1b[0m`;
}

export function red(text: string): string {
  return `\x1b[31m${text}\x1b[0m`;
}

export function yellow(text: string): string {
  return `\x1b[33m${text}\x1b[0m`;
}

export function cyan(text: string): string {
  return `\x1b[36m${text}\x1b[0m`;
}

export function pad(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  return text + " ".repeat(width - text.length);
}

export function formatRelativeTime(ts?: number): string {
  if (!ts) return "—";
  const delta = Date.now() - ts;
  if (delta < 0) {
    const ahead = -delta;
    if (ahead < 60_000) return "in <1m";
    if (ahead < 3_600_000) return `in ${Math.round(ahead / 60_000)}m`;
    if (ahead < 86_400_000) return `in ${Math.round(ahead / 3_600_000)}h`;
    return `in ${Math.round(ahead / 86_400_000)}d`;
  }
  if (delta < 60_000) return "<1m ago";
  if (delta < 3_600_000) return `${Math.round(delta / 60_000)}m ago`;
  if (delta < 86_400_000) return `${Math.round(delta / 3_600_000)}h ago`;
  return `${Math.round(delta / 86_400_000)}d ago`;
}

export function formatExpiry(expiresAt?: number): string {
  if (!expiresAt) return "unknown";
  const now = Date.now();
  if (expiresAt <= now) return "expired";
  return formatRelativeTime(expiresAt).replace("in ", "expires ");
}

export function boolMark(value: boolean): string {
  return value ? green(symbols.ok) : dim(symbols.fail);
}

export function printBlank(): void {
  console.log("");
}

export function printLine(text = ""): void {
  console.log(text ? `  ${text}` : "");
}

export function printSection(title: string): void {
  console.log("");
  console.log(`  ${bold(title)}`);
}
