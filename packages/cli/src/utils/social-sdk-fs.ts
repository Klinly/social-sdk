import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export interface SocialSdkPaths {
  root: string;
  tokens: string;
  sessions: string;
  logs: string;
  capabilities: string;
}

export interface ConnectedAccountFile {
  id: string;
  platform: string;
  displayName: string;
  username?: string;
  accountType?: string;
  organizationId?: string;
  tokens?: {
    accessToken?: string;
    refreshToken?: string;
    tokenType?: string;
    expiresAt?: number;
    scopes?: string[];
  };
}

export interface OAuthSessionFile {
  platform?: string;
  state?: string;
  redirectUri?: string;
  scopes?: string[];
  expiresAt?: number;
  codeVerifier?: string;
}

export interface RequestLogRecord {
  type?: string;
  id?: string;
  requestId?: string;
  correlationId?: string;
  timestamp?: number;
  method?: string;
  url?: string;
  status?: number | string;
  severity?: string;
  platform?: string;
  provider?: string;
  message?: string;
  error?: unknown;
  durationMs?: number;
  providerRequest?: {
    method?: string;
    url?: string;
    headers?: Record<string, string>;
    body?: unknown;
  };
  [key: string]: unknown;
}

export function resolveSocialSdkPaths(cwd: string = process.cwd()): SocialSdkPaths {
  const root = join(cwd, ".social-sdk");
  return {
    root,
    tokens: join(root, "tokens"),
    sessions: join(root, "sessions"),
    logs: join(root, "logs.jsonl"),
    capabilities: join(root, "capabilities.json"),
  };
}

async function readJsonFiles<T>(directory: string): Promise<T[]> {
  try {
    const files = await readdir(directory);
    const items: T[] = [];
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      try {
        const raw = await readFile(join(directory, file), "utf8");
        items.push(JSON.parse(raw) as T);
      } catch {
        // skip corrupt files
      }
    }
    return items;
  } catch {
    return [];
  }
}

export async function readAccounts(
  cwd: string = process.cwd(),
): Promise<ConnectedAccountFile[]> {
  return readJsonFiles<ConnectedAccountFile>(resolveSocialSdkPaths(cwd).tokens);
}

export async function readSessions(
  cwd: string = process.cwd(),
): Promise<OAuthSessionFile[]> {
  return readJsonFiles<OAuthSessionFile>(resolveSocialSdkPaths(cwd).sessions);
}

export async function readJsonl(
  path: string,
): Promise<Record<string, unknown>[]> {
  try {
    const raw = await readFile(path, "utf8");
    const records: Record<string, unknown>[] = [];
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        records.push(JSON.parse(trimmed) as Record<string, unknown>);
      } catch {
        // skip invalid lines
      }
    }
    return records;
  } catch {
    return [];
  }
}

export async function readRequestLogs(
  cwd: string = process.cwd(),
  limit = 50,
): Promise<RequestLogRecord[]> {
  const paths = resolveSocialSdkPaths(cwd);
  const records = await readJsonl(paths.logs);
  return records
    .filter((r) => r.type === "request")
    .slice(-limit)
    .reverse() as RequestLogRecord[];
}

export async function findRequestLog(
  id: string,
  cwd: string = process.cwd(),
): Promise<RequestLogRecord | null> {
  const requests = await readRequestLogs(cwd, 500);
  return (
    requests.find(
      (r) => r.id === id || r.requestId === id || r.correlationId === id,
    ) ?? null
  );
}

export async function readCapabilitiesFile(
  cwd: string = process.cwd(),
): Promise<unknown | null> {
  try {
    const raw = await readFile(resolveSocialSdkPaths(cwd).capabilities, "utf8");
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function pathExists(path: string): boolean {
  return existsSync(path);
}
