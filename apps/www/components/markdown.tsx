import Link from "next/link";
import type { ReactNode } from "react";
import { CodeBlock } from "@/components/code-block";

/** Allow only relative site paths and http(s)/mailto links. */
function isSafeHref(href: string): boolean {
  const value = href.trim();
  if (!value || value.startsWith("//")) return false;
  if (value.startsWith("/") || value.startsWith("#")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" || url.protocol === "mailto:";
  } catch {
    return false;
  }
}

function inline(text: string): ReactNode {
  const parts: ReactNode[] = [];
  const re = /(\[([^\]]+)\]\(([^)]+)\))|(`[^`]+`)|(\*\*[^*]+\*\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1] && m[2] && m[3]) {
      const href = m[3];
      if (!isSafeHref(href)) {
        parts.push(<span key={k++}>{m[2]}</span>);
      } else if (href.startsWith("/") || href.startsWith("#")) {
        parts.push(
          <Link key={k++} href={href}>
            {m[2]}
          </Link>,
        );
      } else {
        parts.push(
          <a key={k++} href={href} target="_blank" rel="noreferrer">
            {m[2]}
          </a>,
        );
      }
    } else if (m[4]) {
      parts.push(
        <code key={k++} className="sdk-inline-code">
          {m[4].slice(1, -1)}
        </code>,
      );
    } else if (m[5]) {
      parts.push(<strong key={k++}>{m[5].slice(2, -2)}</strong>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Parse ```lang or ```ts title="app.ts" style fences. */
function parseFenceMeta(meta: string): { language?: string; filename?: string } {
  const trimmed = meta.trim();
  if (!trimmed) return {};

  const titleMatch = trimmed.match(/title=(?:"([^"]+)"|'([^']+)'|(\S+))/);
  const filename = titleMatch?.[1] ?? titleMatch?.[2] ?? titleMatch?.[3];

  const lang = trimmed.split(/\s+/)[0]?.replace(/^language-/, "") || undefined;
  // Ignore non-language first tokens like title=
  if (lang?.startsWith("title=")) {
    return { filename };
  }

  return { language: lang, filename };
}

export function Markdown({ md }: { md: string }) {
  const lines = md.trim().split("\n");
  const nodes: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";

    if (line.startsWith("```")) {
      const meta = line.slice(3);
      const { language, filename } = parseFenceMeta(meta);
      const buf: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? "").startsWith("```")) {
        buf.push(lines[i] ?? "");
        i++;
      }
      i++;
      nodes.push(
        <div key={key++} className="sdk-code-wrap">
          <CodeBlock
            code={buf.join("\n")}
            language={language}
            filename={filename}
            showLineNumbers={(buf.length > 1 || (language ?? "") !== "bash") && buf.length > 0}
          />
        </div>,
      );
      continue;
    }

    if (line.startsWith("| ")) {
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").startsWith("|")) {
        const raw = lines[i] ?? "";
        if (!/^\|\s*-+/.test(raw)) {
          rows.push(
            raw
              .split("|")
              .slice(1, -1)
              .map((c) => c.trim()),
          );
        }
        i++;
      }
      nodes.push(
        <div key={key++} className="my-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                {(rows[0] ?? []).map((c) => (
                  <th key={c} className="px-3 py-2 font-medium text-foreground">
                    {inline(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(1).map((row, ri) => (
                <tr key={ri} className="border-b border-border/70">
                  {row.map((c, ci) => (
                    <td key={ci} className="px-3 py-2 text-muted-foreground">
                      {inline(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (line.startsWith("# ")) {
      nodes.push(<h1 key={key++}>{line.slice(2)}</h1>);
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      nodes.push(<h2 key={key++}>{line.slice(3)}</h2>);
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      nodes.push(<h3 key={key++}>{line.slice(4)}</h3>);
      i++;
      continue;
    }
    if (line.startsWith("- ") || line.startsWith("* ")) {
      const items: string[] = [];
      while (
        i < lines.length &&
        ((lines[i] ?? "").startsWith("- ") || (lines[i] ?? "").startsWith("* "))
      ) {
        items.push((lines[i] ?? "").slice(2));
        i++;
      }
      nodes.push(
        <ul key={key++}>
          {items.map((item, ii) => (
            <li key={ii}>{inline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i] ?? "")) {
        items.push((lines[i] ?? "").replace(/^\d+\.\s/, ""));
        i++;
      }
      nodes.push(
        <ol key={key++}>
          {items.map((item, ii) => (
            <li key={ii}>{inline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }
    if (line.trim() === "---") {
      nodes.push(<hr key={key++} className="my-8 border-border" />);
      i++;
      continue;
    }
    if (line.trim() === "") {
      i++;
      continue;
    }

    // ASCII diagrams / plain indented blocks without fences
    if (line.startsWith("   ") || line.startsWith("\t")) {
      const buf: string[] = [line];
      i++;
      while (
        i < lines.length &&
        ((lines[i] ?? "").startsWith("   ") ||
          (lines[i] ?? "").startsWith("\t") ||
          (lines[i] ?? "").trim() === "")
      ) {
        // stop if blank followed by non-indented
        if ((lines[i] ?? "").trim() === "") {
          const next = lines[i + 1] ?? "";
          if (!next.startsWith("   ") && !next.startsWith("\t") && next.trim() !== "") break;
        }
        buf.push(lines[i] ?? "");
        i++;
      }
      nodes.push(
        <div key={key++} className="sdk-code-wrap">
          <CodeBlock code={buf.join("\n").replace(/\n+$/, "")} language="text" showLineNumbers={false} />
        </div>,
      );
      continue;
    }

    const para: string[] = [line];
    i++;
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() !== "" &&
      !(lines[i] ?? "").startsWith("#") &&
      !(lines[i] ?? "").startsWith("- ") &&
      !(lines[i] ?? "").startsWith("* ") &&
      !(lines[i] ?? "").startsWith("| ") &&
      !(lines[i] ?? "").startsWith("```") &&
      (lines[i] ?? "").trim() !== "---" &&
      !/^\d+\.\s/.test(lines[i] ?? "")
    ) {
      para.push(lines[i] ?? "");
      i++;
    }
    nodes.push(<p key={key++}>{inline(para.join(" "))}</p>);
  }

  return <div className="prose-docs">{nodes}</div>;
}
