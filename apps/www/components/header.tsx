"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GitHubIcon } from "@/lib/icons";
import { useTheme } from "@/components/theme-provider";

function BrandMark({ dark = false }: { dark?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <rect width="24" height="24" rx="4" fill={dark ? "#f2f2f2" : "#111111"} />
      <path
        d="M7.5 12.2c0-2.7 1.7-4.2 4.5-4.2 1.8 0 3.1.7 3.9 1.9l-1.3 1.1c-.5-.7-1.3-1.1-2.5-1.1-1.6 0-2.5.9-2.5 2.3s.9 2.3 2.5 2.3c1.2 0 2-.4 2.5-1.1l1.3 1.1c-.8 1.2-2.1 1.9-3.9 1.9-2.8 0-4.5-1.5-4.5-4.2Z"
        fill={dark ? "#000000" : "#F7F7F5"}
      />
    </svg>
  );
}

export function Header() {
  const { theme, toggle } = useTheme();
  const pathname = usePathname();
  const inDocs = pathname.startsWith("/docs");

  return (
    <header
      className={`sticky top-0 z-40 border-b ${
        theme === "dark"
          ? "border-white/10 bg-black"
          : "border-black/8 bg-[#F7F7F5]"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 md:px-6">
        <Link
          href="/"
          className={`inline-flex items-center gap-2.5 font-semibold tracking-tight ${
            theme === "dark" ? "text-neutral-100" : "text-neutral-900"
          }`}
        >
          <BrandMark dark={theme === "dark"} />
          <span>social-sdk</span>
        </Link>

        <nav aria-label="Sections" className="hidden items-center gap-1 sm:flex">
          <Link
            href="/docs/introduction"
            className={`rounded-lg px-2.5 py-1.5 text-sm transition ${
              inDocs && !pathname.startsWith("/docs/ask")
                ? theme === "dark"
                  ? "text-neutral-100"
                  : "text-neutral-900"
                : theme === "dark"
                  ? "text-neutral-400 hover:text-neutral-100"
                  : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            Docs
          </Link>
          <Link
            href="/docs/ask"
            className={`rounded-lg px-2.5 py-1.5 text-sm transition ${
              pathname.startsWith("/docs/ask")
                ? theme === "dark"
                  ? "text-neutral-100"
                  : "text-neutral-900"
                : theme === "dark"
                  ? "text-neutral-400 hover:text-neutral-100"
                  : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            Ask
          </Link>
          <a
            href="https://github.com/klinly/social-sdk"
            className={`rounded-lg px-2.5 py-1.5 text-sm transition ${
              theme === "dark"
                ? "text-neutral-400 hover:text-neutral-100"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
        </nav>

        <div className="flex-1" />

        <div className="flex items-center gap-1">
          <a
            aria-label="GitHub repository"
            className={`inline-flex size-8 items-center justify-center rounded-lg transition ${
              theme === "dark"
                ? "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-100"
                : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
            }`}
            href="https://github.com/klinly/social-sdk"
            target="_blank"
            rel="noreferrer"
          >
            <GitHubIcon className="size-4" />
          </a>
          <button
            type="button"
            aria-label="Toggle color theme"
            className={`inline-flex size-8 items-center justify-center rounded-lg transition ${
              theme === "dark"
                ? "text-neutral-400 hover:bg-neutral-900 hover:text-neutral-100"
                : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
            }`}
            onClick={toggle}
          >
            {theme === "dark" ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"
                />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </g>
              </svg>
            )}
          </button>
          <Link
            href="/docs/quickstart"
            className={`ml-1 hidden h-8 items-center rounded-lg px-3 text-sm font-medium transition hover:opacity-90 sm:inline-flex ${
              theme === "dark"
                ? "bg-neutral-100 text-neutral-900"
                : "bg-neutral-900 text-white"
            }`}
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
