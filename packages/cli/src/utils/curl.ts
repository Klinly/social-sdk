import type { RequestLogRecord } from "./social-sdk-fs.js";

export function toCurl(request: RequestLogRecord): string {
  const provider = request.providerRequest;
  const method = provider?.method ?? request.method ?? "GET";
  const url = provider?.url ?? request.url ?? "https://example.com";
  const headers = provider?.headers ?? {};
  const lines = [`curl -X ${method} '${url}'`];
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === "authorization") {
      lines.push(`  -H '${key}: Bearer ****'`);
    } else {
      lines.push(`  -H '${key}: ${String(value).replace(/'/g, "'\\''")}'`);
    }
  }
  if (provider?.body !== undefined) {
    const body =
      typeof provider.body === "string"
        ? provider.body
        : JSON.stringify(provider.body);
    lines.push(`  -d '${body.replace(/'/g, "'\\''")}'`);
  }
  return lines.join(" \\\n");
}
