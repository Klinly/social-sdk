"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type AskQuestion = {
  id: string;
  name: string;
  title: string;
  body: string;
  provider?: string;
  createdAt: string;
};

const PROVIDERS = ["", "mock", "x", "bluesky", "instagram", "facebook", "multi", "other"];

function formatWhen(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function githubIssueUrl(q: Pick<AskQuestion, "title" | "body" | "provider">): string {
  const lines = [
    q.body,
    "",
    "---",
    `Provider: ${q.provider ?? "n/a"}`,
    "Source: social-sdk docs Ask board",
  ];
  const params = new URLSearchParams({
    title: q.title,
    body: lines.join("\n"),
  });
  return `https://github.com/klinly/social-sdk/issues/new?${params.toString()}`;
}

export function AskBoard() {
  const [questions, setQuestions] = useState<AskQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [provider, setProvider] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ask", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load questions.");
      const data = (await res.json()) as { questions: AskQuestion[] };
      setQuestions(data.questions ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load questions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Anonymous",
          title: title.trim(),
          body: body.trim(),
          provider: provider || undefined,
        }),
      });
      const data = (await res.json()) as { question?: AskQuestion; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Could not submit question.");
      }
      if (data.question) {
        setQuestions((prev) => [data.question!, ...prev]);
      }
      setTitle("");
      setBody("");
      setOk("Posted. Thanks — others can see your question below.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit question.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mt-10 space-y-10 border-t border-border pt-10">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-foreground">Ask a question</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Public board — no accounts. Do not paste access tokens or secrets (posts that look like
          credentials are rejected). Rate limited. For bugs, also open a GitHub issue.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1.5 block text-muted-foreground">Name (optional)</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder="Anonymous"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground/30"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-muted-foreground">Provider</span>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground/30"
            >
              {PROVIDERS.map((p) => (
                <option key={p || "any"} value={p}>
                  {p || "Any / not sure"}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1.5 block text-muted-foreground">Title</span>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            placeholder="e.g. Instagram create fails with MEDIA_URL_REQUIRED"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground/30"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1.5 block text-muted-foreground">Details</span>
          <textarea
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={4000}
            rows={6}
            placeholder="What did you try? Node version, environment (sandbox/shadow/production), SocialError code, and a short repro."
            className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 font-mono text-[13px] leading-relaxed outline-none focus:border-foreground/30"
          />
        </label>

        {error ? (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        ) : null}
        {ok ? (
          <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-300">
            {ok}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-9 items-center rounded-lg bg-foreground px-4 text-sm font-medium text-background transition hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? "Posting…" : "Post question"}
          </button>
          <a
            href={githubIssueUrl({
              title: title.trim() || "social-sdk question",
              body: body.trim() || "Describe the issue…",
              provider: provider || undefined,
            })}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center rounded-lg border border-border px-4 text-sm text-muted-foreground transition hover:border-foreground/20 hover:text-foreground"
          >
            Open GitHub issue
          </a>
        </div>
      </form>

      <div>
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Recent questions</h2>
          <button
            type="button"
            onClick={() => void load()}
            className="font-mono text-[11px] text-muted-foreground uppercase hover:text-foreground"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : questions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No questions yet. Be the first.
          </p>
        ) : (
          <ul className="space-y-3">
            {questions.map((q) => (
              <li
                key={q.id}
                className="rounded-xl border border-border bg-card px-4 py-4"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="text-sm font-medium text-foreground">{q.title}</h3>
                  {q.provider ? (
                    <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                      {q.provider}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {q.body}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-[11px] text-muted-foreground">
                  <span>{q.name}</span>
                  <span aria-hidden>·</span>
                  <time dateTime={q.createdAt}>{formatWhen(q.createdAt)}</time>
                  <a
                    href={githubIssueUrl(q)}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-foreground hover:underline"
                  >
                    GitHub issue
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
