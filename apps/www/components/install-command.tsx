"use client";

import { useState } from "react";

const COMMANDS = [
  { id: "npm", label: "npm", command: "npm install social-sdk" },
  { id: "pnpm", label: "pnpm", command: "pnpm add social-sdk" },
  { id: "bun", label: "bun", command: "bun add social-sdk" },
  { id: "yarn", label: "yarn", command: "yarn add social-sdk" },
] as const;

export function InstallCommand() {
  const [active, setActive] = useState<(typeof COMMANDS)[number]["id"]>("npm");
  const [copied, setCopied] = useState(false);
  const current = COMMANDS.find((c) => c.id === active) ?? COMMANDS[0];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(current.command);
    } catch {
      /* ignore */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="w-full overflow-hidden border border-border bg-card">
      <div className="flex items-center gap-1 border-b border-border bg-muted px-2 py-1.5">
        {COMMANDS.map((cmd) => (
          <button
            key={cmd.id}
            type="button"
            onClick={() => setActive(cmd.id)}
            className={`px-2.5 py-1 font-mono text-[11px] transition ${
              cmd.id === active
                ? "bg-background text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {cmd.label}
          </button>
        ))}
        <div className="flex-1" />
        <button
          type="button"
          onClick={copy}
          className="px-2.5 py-1 font-mono text-[11px] text-muted-foreground transition hover:bg-background hover:text-foreground"
        >
          {copied ? "copied" : "copy"}
        </button>
      </div>
      <button
        type="button"
        onClick={copy}
        className="flex w-full items-center gap-3 px-5 py-4 text-left font-mono text-sm"
      >
        <span className="text-muted-foreground">$</span>
        <span className="text-foreground">{current.command}</span>
      </button>
    </div>
  );
}
