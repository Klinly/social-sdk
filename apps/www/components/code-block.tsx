"use client";

import { useMemo, useState, type ReactNode } from "react";

type TokKind =
  | "kw"
  | "str"
  | "fn"
  | "cm"
  | "const"
  | "prop"
  | "op"
  | "punc"
  | "type"
  | "bool"
  | "text";

type Tok = { type: TokKind; value: string };

type Tab = {
  id: string;
  title: string;
  code: string;
  highlightLines?: number[];
  language?: string;
};

const LANG_LABELS: Record<string, string> = {
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  javascript: "JavaScript",
  jsx: "JSX",
  bash: "Bash",
  sh: "Shell",
  shell: "Shell",
  zsh: "Shell",
  json: "JSON",
  env: "Env",
  dotenv: "Env",
  md: "Markdown",
  markdown: "Markdown",
  text: "Text",
  txt: "Text",
};

function langLabel(lang?: string): string {
  if (!lang) return "Code";
  return LANG_LABELS[lang.toLowerCase()] ?? lang;
}

function isShell(lang?: string): boolean {
  return ["bash", "sh", "shell", "zsh"].includes((lang ?? "").toLowerCase());
}

function isJson(lang?: string): boolean {
  return (lang ?? "").toLowerCase() === "json";
}

function tokenizeShellLine(line: string): Tok[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith("#")) return [{ type: "cm", value: line }];

  const tokens: Tok[] = [];
  const re =
    /(#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\$\{?[A-Za-z_][\w]*\}?)|(\b(?:npm|pnpm|yarn|npx|cd|cp|export|echo|curl|node|git)\b)|(\b(?:true|false)\b)|(\b\d+\b)|([|><&;]+)|(\s+|[{}()[\].,:=/*+\-?!]+|[^\s]+)/g;

  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const [raw, cm, str, env, cmd, bool, num, op, rest] = m;
    if (cm) tokens.push({ type: "cm", value: cm });
    else if (str) tokens.push({ type: "str", value: str });
    else if (env) tokens.push({ type: "const", value: env });
    else if (cmd) tokens.push({ type: "fn", value: cmd });
    else if (bool) tokens.push({ type: "bool", value: bool });
    else if (num) tokens.push({ type: "const", value: num });
    else if (op) tokens.push({ type: "op", value: op });
    else tokens.push({ type: "text", value: rest ?? raw });
  }
  return tokens;
}

function tokenizeJsonLine(line: string): Tok[] {
  const tokens: Tok[] = [];
  const re =
    /("(?:\\.|[^"\\])*")(\s*:)?|(\b(?:true|false|null)\b)|(-?\b\d+(?:\.\d+)?\b)|([{}[\]:,])|(\s+)|([^\s]+)/g;

  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const [, str, colon, bool, num, punc, space, rest] = m;
    if (str) {
      tokens.push({ type: colon ? "prop" : "str", value: str });
      if (colon) tokens.push({ type: "punc", value: colon });
    } else if (bool) tokens.push({ type: "bool", value: bool });
    else if (num) tokens.push({ type: "const", value: num });
    else if (punc) tokens.push({ type: "punc", value: punc });
    else if (space) tokens.push({ type: "text", value: space });
    else tokens.push({ type: "text", value: rest ?? "" });
  }
  return tokens;
}

function tokenizeTsLine(line: string): Tok[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) {
    return [{ type: "cm", value: line }];
  }

  const tokens: Tok[] = [];
  const re =
    /(\/\/.*$|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b(?:import|from|const|let|var|await|async|function|return|export|default|new|if|else|for|while|of|in|typeof|instanceof|as|satisfies|extends|implements|class|interface|type|enum|public|private|protected|readonly|static|throws|try|catch|finally|throw|yield|void|never|unknown|any|keyof|infer|declare|module|namespace|package)\b)|(\b(?:true|false|null|undefined)\b)|(\b[A-Z][A-Za-z0-9_]*\b)|(\.[a-zA-Z_$][\w$]*)|(\b[a-zA-Z_$][\w$]*(?=\s*[<(]))|(\b\d+(?:\.\d+)?\b)|([=!<>]=?=?|[+\-*/%&|^~?:]+|\.\.\.)|([{}()[\];,.])|(\s+)|([^\s]+)/g;

  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const [raw, cm, str, kw, bool, typeName, prop, fn, num, op, punc, space, rest] = m;
    if (cm) tokens.push({ type: "cm", value: cm });
    else if (str) tokens.push({ type: "str", value: str });
    else if (kw) tokens.push({ type: "kw", value: kw });
    else if (bool) tokens.push({ type: "bool", value: bool });
    else if (typeName) tokens.push({ type: "type", value: typeName });
    else if (prop) {
      tokens.push({ type: "punc", value: "." });
      tokens.push({ type: "prop", value: prop.slice(1) });
    } else if (fn) tokens.push({ type: "fn", value: fn });
    else if (num) tokens.push({ type: "const", value: num });
    else if (op) tokens.push({ type: "op", value: op });
    else if (punc) tokens.push({ type: "punc", value: punc });
    else if (space) tokens.push({ type: "text", value: space });
    else tokens.push({ type: "text", value: rest ?? raw });
  }
  return tokens;
}

function isPlain(lang?: string): boolean {
  return ["text", "txt", "plain", "ascii", ""].includes((lang ?? "").toLowerCase());
}

function tokenizeLine(line: string, lang?: string): Tok[] {
  if (isPlain(lang)) return [{ type: "text", value: line }];
  if (isShell(lang) || (lang ?? "").toLowerCase() === "env") return tokenizeShellLine(line);
  if (isJson(lang)) return tokenizeJsonLine(line);
  return tokenizeTsLine(line);
}

function highlight(code: string, lang?: string): Tok[][] {
  return code.replace(/\n$/, "").split("\n").map((line) => tokenizeLine(line, lang));
}

function TokSpan({ tok }: { tok: Tok }) {
  if (tok.type === "text") return <>{tok.value}</>;
  return <span className={`token-${tok.type}`}>{tok.value}</span>;
}

function CopyIcon({ copied }: { copied: boolean }) {
  if (copied) {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M5 13l4 4L19 7"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 15V5a2 2 0 0 1 2-2h10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="sdk-code__copy"
      aria-label={copied ? "Copied" : "Copy code"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          /* ignore */
        }
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      }}
    >
      <CopyIcon copied={copied} />
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

function CodeBody({
  code,
  language,
  showLineNumbers = true,
  highlightLines = [],
  minLines,
}: {
  code: string;
  language?: string;
  showLineNumbers?: boolean;
  highlightLines?: number[];
  minLines?: number;
}) {
  const lines = useMemo(() => {
    const parsed = highlight(code, language);
    if (!minLines || parsed.length >= minLines) return parsed;
    return [...parsed, ...Array.from({ length: minLines - parsed.length }, () => [] as Tok[])];
  }, [code, language, minLines]);
  const marks = new Set(highlightLines);

  return (
    <div className="sdk-code__body">
      <pre className="sdk-code__pre">
        <code>
          {lines.map((line, i) => (
            <div
              key={i}
              className="sdk-code__line"
              data-highlight={marks.has(i + 1) ? "true" : undefined}
            >
              {showLineNumbers ? <span className="sdk-code__n">{i + 1}</span> : null}
              <span className="sdk-code__content">
                {line.length ? line.map((tok, ti) => <TokSpan key={ti} tok={tok} />) : "\n"}
              </span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}

function CodeChrome({
  language,
  filename,
  right,
}: {
  language?: string;
  filename?: string;
  right?: ReactNode;
}) {
  return (
    <div className="sdk-code__chrome">
      <div className="sdk-code__dots" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <div className="sdk-code__meta">
        {filename ? (
          <span className="sdk-code__filename">{filename}</span>
        ) : (
          <span className="sdk-code__lang">{langLabel(language)}</span>
        )}
      </div>
      {right}
    </div>
  );
}

export function CodeBlock({
  code,
  filename,
  language,
  showLineNumbers = true,
  highlightLines,
  className = "",
}: {
  code: string;
  filename?: string;
  language?: string;
  showLineNumbers?: boolean;
  highlightLines?: number[];
  className?: string;
}) {
  const lang = language || guessLang(filename);
  return (
    <div className={`sdk-code ${className}`} data-lang={lang || undefined}>
      <CodeChrome language={lang} filename={filename} right={<CopyButton text={code} />} />
      <CodeBody
        code={code}
        language={lang}
        showLineNumbers={showLineNumbers}
        highlightLines={highlightLines}
      />
    </div>
  );
}

function guessLang(filename?: string): string | undefined {
  if (!filename) return undefined;
  if (filename.endsWith(".ts") || filename.endsWith(".tsx")) return "ts";
  if (filename.endsWith(".js") || filename.endsWith(".jsx")) return "js";
  if (filename.endsWith(".json")) return "json";
  if (filename.endsWith(".env") || filename.includes(".env")) return "env";
  if (filename.endsWith(".sh")) return "bash";
  return undefined;
}

export function CodeTabs({
  tabs,
  showLineNumbers = true,
  className = "",
}: {
  tabs: Tab[];
  showLineNumbers?: boolean;
  className?: string;
}) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  const current = tabs.find((t) => t.id === active) ?? tabs[0];

  const minLines = useMemo(
    () =>
      Math.max(
        ...tabs.map((tab) => tab.code.replace(/\n$/, "").split("\n").length),
        1,
      ),
    [tabs],
  );

  return (
    <div className={`sdk-code ${className}`} data-lang={current?.language}>
      <div className="sdk-code__chrome sdk-code__chrome--tabs">
        <div className="sdk-code__dots" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <div className="sdk-code__tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className="sdk-code__tab"
              data-active={tab.id === active}
              onClick={() => setActive(tab.id)}
            >
              {tab.title}
            </button>
          ))}
        </div>
        {current ? <CopyButton text={current.code} /> : null}
      </div>
      {current ? (
        <CodeBody
          code={current.code}
          language={current.language}
          showLineNumbers={showLineNumbers}
          highlightLines={current.highlightLines}
          minLines={minLines}
        />
      ) : null}
    </div>
  );
}
