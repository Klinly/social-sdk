import { existsSync } from "node:fs";
import { intro, outro, spinner } from "@clack/prompts";
import {
  bold,
  cyan,
  dim,
  green,
  printBlank,
  printLine,
  red,
  symbols,
  yellow,
} from "../utils/format.js";
import {
  pathExists,
  readAccounts,
  readCapabilitiesFile,
  readRequestLogs,
  readSessions,
  resolveSocialSdkPaths,
} from "../utils/social-sdk-fs.js";

interface HealthCheck {
  id: string;
  label: string;
  status: "pass" | "fail" | "warn" | "skip";
  detail: string;
}

interface HealthReport {
  score: number;
  label: string;
  checks: HealthCheck[];
  environment?: string;
  generatedAt?: number;
}

function statusMark(status: HealthCheck["status"]): string {
  switch (status) {
    case "pass":
      return green(symbols.ok);
    case "fail":
      return red(symbols.fail);
    case "warn":
      return yellow(symbols.warn);
    default:
      return dim(symbols.bullet);
  }
}

function scoreColor(score: number): string {
  if (score >= 90) return green(String(score));
  if (score >= 70) return yellow(String(score));
  return red(String(score));
}

async function computeLocalHealth(): Promise<HealthReport> {
  const paths = resolveSocialSdkPaths();
  const [accounts, sessions, requests, capabilities] = await Promise.all([
    readAccounts(),
    readSessions(),
    readRequestLogs(process.cwd(), 200),
    readCapabilitiesFile(),
  ]);

  const checks: HealthCheck[] = [];
  const accountCount = accounts.length;

  checks.push({
    id: "oauth",
    label: "OAuth",
    status: accountCount > 0 ? "pass" : "fail",
    detail:
      accountCount > 0
        ? `${accountCount} connected account${accountCount === 1 ? "" : "s"}`
        : "No connected accounts — run social.auth.connect()",
  });

  const scoped = accounts.filter((a) => (a.tokens?.scopes?.length ?? 0) > 0);
  checks.push({
    id: "scopes",
    label: "Scopes",
    status: accountCount === 0 ? "skip" : scoped.length > 0 ? "pass" : "warn",
    detail:
      accountCount === 0
        ? "Connect an account first"
        : scoped.length > 0
          ? "Scopes present on stored tokens"
          : "Scopes missing on tokens — reconnect with explicit scopes",
  });

  const refreshable = accounts.filter((a) => Boolean(a.tokens?.refreshToken));
  checks.push({
    id: "token_refresh",
    label: "Token Refresh",
    status: accountCount === 0 ? "skip" : refreshable.length > 0 ? "pass" : "warn",
    detail:
      accountCount === 0
        ? "Connect an account first"
        : refreshable.length > 0
          ? "Refresh tokens available"
          : "No refresh tokens — long-lived sessions may fail",
  });

  const env =
    process.env.SOCIAL_SDK_ENV ??
    process.env.NODE_ENV ??
    (pathExists(paths.root) ? "development" : "unknown");

  checks.push({
    id: "environment",
    label: "Environment",
    status: env === "production" && accountCount === 0 ? "fail" : "pass",
    detail: `Active environment: ${env}`,
  });

  checks.push({
    id: "capabilities",
    label: "Capabilities",
    status: capabilities != null ? "pass" : "warn",
    detail: capabilities
      ? "Capability snapshots available"
      : "No capability snapshot yet — call social.capabilities()",
  });

  checks.push({
    id: "webhooks",
    label: "Webhooks",
    status: "warn",
    detail: "Webhook handlers are app-owned — verify your webhook route",
  });

  const recentErrors = requests.filter((r) => {
    const status = typeof r.status === "number" ? r.status : Number(r.status);
    return r.severity === "error" || status >= 400 || r.status === "error";
  });
  checks.push({
    id: "provider_status",
    label: "Provider Status",
    status: recentErrors.length > 5 ? "fail" : recentErrors.length > 0 ? "warn" : "pass",
    detail:
      recentErrors.length === 0
        ? "No recent request errors"
        : `${recentErrors.length} recent erroring request(s)`,
  });

  checks.push({
    id: "permissions",
    label: "Required Permissions",
    status: accountCount > 0 ? "pass" : "fail",
    detail:
      accountCount > 0
        ? "Connected accounts present"
        : "Connect at least one account with publish scopes",
  });

  checks.push({
    id: "configuration",
    label: "Configuration",
    status: existsSync(paths.root) ? "pass" : "warn",
    detail: existsSync(paths.root)
      ? ".social-sdk directory present"
      : "No .social-sdk directory — run your app once with devtools: true",
  });

  checks.push({
    id: "sessions",
    label: "Pending OAuth Sessions",
    status: sessions.length > 3 ? "warn" : "pass",
    detail: `${sessions.length} pending session(s)`,
  });

  const weights = { pass: 1, warn: 0.5, fail: 0, skip: null as null };
  let earned = 0;
  let total = 0;
  for (const check of checks) {
    const w = weights[check.status];
    if (w === null) continue;
    earned += w;
    total += 1;
  }
  const score = total === 0 ? 100 : Math.round((earned / total) * 100);
  const label =
    score >= 90
      ? "Production Ready"
      : score >= 70
        ? "Almost Ready"
        : score >= 40
          ? "Needs Work"
          : "Not Ready";

  return {
    score,
    label,
    checks,
    environment: String(env),
    generatedAt: Date.now(),
  };
}

function printReport(report: HealthReport, source: string): void {
  printLine(`${dim("Source")}  ${source}`);
  printBlank();
  printLine(
    `${bold("Score")}  ${scoreColor(report.score)}/100  ${cyan(report.label)}`,
  );
  if (report.environment) {
    printLine(`${dim("Env")}    ${report.environment}`);
  }
  printBlank();
  printLine(bold("Checks"));
  for (const check of report.checks) {
    printLine(
      `${statusMark(check.status)} ${check.label} ${dim("—")} ${check.detail}`,
    );
  }
}

export async function runHealth(): Promise<void> {
  intro("social-sdk health");

  const s = spinner();
  s.start("Computing production readiness…");

  const report = await computeLocalHealth();

  s.stop("Readiness computed");
  printReport(report, "local heuristic · .social-sdk");

  if (report.score < 40) {
    outro("Not ready for production.");
    process.exitCode = 1;
  } else {
    outro("Done.");
  }
}
