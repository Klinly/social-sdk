import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

export type AskQuestion = {
  id: string;
  name: string;
  title: string;
  body: string;
  provider?: string;
  createdAt: string;
};

const MAX_TITLE = 160;
const MAX_BODY = 4000;
const MAX_NAME = 80;
const MAX_PROVIDER = 40;
const MAX_QUESTIONS = 500;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_PER_WINDOW = 5;

const ALLOWED_PROVIDERS = new Set([
  "mock",
  "x",
  "bluesky",
  "instagram",
  "facebook",
  "multi",
  "other",
]);

const rateBuckets = new Map<string, number[]>();

type AskGlobal = typeof globalThis & {
  __klinlyAskQuestions?: AskQuestion[];
};

function memoryStore(): AskQuestion[] {
  const g = globalThis as AskGlobal;
  if (!g.__klinlyAskQuestions) g.__klinlyAskQuestions = [];
  return g.__klinlyAskQuestions;
}

function useMemoryStore(): boolean {
  // Vercel / serverless: filesystem is ephemeral or read-only.
  return Boolean(process.env.VERCEL || process.env.ASK_MEMORY_STORE === "1");
}

function dataPath(): string {
  return join(process.cwd(), "data", "questions.json");
}

function ensureStore(): AskQuestion[] {
  if (useMemoryStore()) return memoryStore();

  const path = dataPath();
  try {
    const raw = readFileSync(path, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isAskQuestion);
  } catch {
    return [];
  }
}

function isAskQuestion(value: unknown): value is AskQuestion {
  if (!value || typeof value !== "object") return false;
  const q = value as Record<string, unknown>;
  return (
    typeof q.id === "string" &&
    typeof q.name === "string" &&
    typeof q.title === "string" &&
    typeof q.body === "string" &&
    typeof q.createdAt === "string"
  );
}

function persist(questions: AskQuestion[]): void {
  if (useMemoryStore()) {
    (globalThis as AskGlobal).__klinlyAskQuestions = questions;
    return;
  }

  try {
    const dir = join(process.cwd(), "data");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(dataPath(), `${JSON.stringify(questions, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
  } catch {
    // Fall back to memory if disk is not writable.
    (globalThis as AskGlobal).__klinlyAskQuestions = questions;
  }
}

export function listQuestions(): AskQuestion[] {
  return ensureStore().sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

export type CreateQuestionInput = {
  name?: string;
  title?: string;
  body?: string;
  provider?: string;
};

export type CreateQuestionResult =
  | { ok: true; question: AskQuestion }
  | { ok: false; error: string; status?: number };

function clean(text: string, max: number): string {
  return text.replace(/\0/g, "").trim().slice(0, max);
}

/** Reject posts that look like they contain credentials / tokens. */
export function looksLikeSecret(text: string): boolean {
  if (/Bearer\s+[A-Za-z0-9._\-+/]+=*/i.test(text)) return true;
  if (/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(text)) {
    return true;
  }
  if (/(access[_-]?token|refresh[_-]?token|client[_-]?secret)\s*[:=]/i.test(text)) {
    return true;
  }
  if (/\b(sk|rk|pk)-[A-Za-z0-9]{20,}\b/.test(text)) return true;
  if (/\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b/.test(text)) return true;
  if (/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/.test(text)) return true;
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text)) return true;
  return false;
}

export function checkAskRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(clientKey) ?? []).filter(
    (t) => now - t < RATE_WINDOW_MS,
  );
  if (recent.length >= RATE_MAX_PER_WINDOW) {
    rateBuckets.set(clientKey, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(clientKey, recent);
  return true;
}

export function createQuestion(input: CreateQuestionInput): CreateQuestionResult {
  const name = clean(input.name ?? "Anonymous", MAX_NAME) || "Anonymous";
  const title = clean(input.title ?? "", MAX_TITLE);
  const body = clean(input.body ?? "", MAX_BODY);
  let provider: string | undefined;
  if (input.provider) {
    const cleaned = clean(input.provider, MAX_PROVIDER).toLowerCase();
    if (cleaned && !ALLOWED_PROVIDERS.has(cleaned)) {
      return { ok: false, error: "Invalid provider.", status: 400 };
    }
    provider = cleaned || undefined;
  }

  if (title.length < 8) {
    return { ok: false, error: "Title must be at least 8 characters.", status: 400 };
  }
  if (body.length < 20) {
    return {
      ok: false,
      error: "Question body must be at least 20 characters.",
      status: 400,
    };
  }

  const combined = `${title}\n${body}\n${name}`;
  if (looksLikeSecret(combined)) {
    return {
      ok: false,
      error:
        "Looks like this includes a token or secret. Remove credentials and try again — never paste access tokens.",
      status: 400,
    };
  }

  const all = ensureStore();
  if (all.length >= MAX_QUESTIONS) {
    return {
      ok: false,
      error: "Ask board is full. Please open a GitHub issue instead.",
      status: 503,
    };
  }

  const question: AskQuestion = {
    id: randomUUID(),
    name,
    title,
    body,
    provider,
    createdAt: new Date().toISOString(),
  };

  all.push(question);
  const trimmed = all
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .slice(-MAX_QUESTIONS);
  persist(trimmed);
  return { ok: true, question };
}

export function githubIssueUrl(
  question: Pick<AskQuestion, "title" | "body" | "provider">,
): string {
  const lines = [
    question.body,
    "",
    "---",
    `Provider: ${question.provider ?? "n/a"}`,
    "Source: social-sdk docs Ask board",
  ];
  const params = new URLSearchParams({
    title: question.title,
    body: lines.join("\n"),
  });
  return `https://github.com/klinly/social-sdk/issues/new?${params.toString()}`;
}
