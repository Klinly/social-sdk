import { intro, outro, spinner } from "@clack/prompts";
import {
  bold,
  cyan,
  dim,
  formatExpiry,
  green,
  printBlank,
  printLine,
  red,
  symbols,
  yellow,
} from "../utils/format.js";
import {
  readAccounts,
  readSessions,
  type ConnectedAccountFile,
  type OAuthSessionFile,
} from "../utils/social-sdk-fs.js";

type Severity = "info" | "success" | "warn" | "error";

interface Finding {
  severity: Severity;
  title: string;
  detail: string;
}

interface DoctorAccount {
  accountId: string;
  platform: string;
  displayName: string;
  scopes: string[];
  hasRefreshToken: boolean;
  expiresAt?: number;
  tokenStatus: "valid" | "expiring_soon" | "expired" | "unknown";
  validation: "pass" | "warn" | "fail";
  findings: Finding[];
}

interface DoctorReport {
  accounts: DoctorAccount[];
  pendingSessions: Array<{
    platform?: string;
    state?: string;
    scopes?: string[];
    expiresAt?: number;
    hasPkce?: boolean;
  }>;
  recommendations: Finding[];
  generatedAt: number;
}

const SOON_MS = 1000 * 60 * 60 * 24;

function tokenStatus(expiresAt?: number): DoctorAccount["tokenStatus"] {
  if (!expiresAt) return "unknown";
  const now = Date.now();
  if (expiresAt <= now) return "expired";
  if (expiresAt - now < SOON_MS) return "expiring_soon";
  return "valid";
}

function analyzeLocal(
  accounts: ConnectedAccountFile[],
  sessions: OAuthSessionFile[],
): DoctorReport {
  const doctorAccounts: DoctorAccount[] = accounts.map((account) => {
    const scopes = account.tokens?.scopes ?? [];
    const expiresAt = account.tokens?.expiresAt;
    const hasRefreshToken = Boolean(account.tokens?.refreshToken);
    const status = tokenStatus(expiresAt);
    const findings: Finding[] = [];

    if (scopes.length === 0) {
      findings.push({
        severity: "warn",
        title: "Missing scopes",
        detail: "No scopes stored — reconnect to capture granted scopes.",
      });
    }
    if (!hasRefreshToken) {
      findings.push({
        severity: "warn",
        title: "No refresh token",
        detail: "Long-lived sessions may require reconnect.",
      });
    }
    if (status === "expired") {
      findings.push({
        severity: "error",
        title: "Token expired",
        detail: "Call social.auth.refresh() or reconnect.",
      });
    } else if (status === "expiring_soon") {
      findings.push({
        severity: "warn",
        title: "Expiring soon",
        detail: "Token expires within 24h. Ensure refresh is wired.",
      });
    } else if (status === "valid") {
      findings.push({
        severity: "success",
        title: "Token OK",
        detail: "Access token looks valid.",
      });
    }

    let validation: DoctorAccount["validation"] = "pass";
    if (findings.some((f) => f.severity === "error")) validation = "fail";
    else if (findings.some((f) => f.severity === "warn")) validation = "warn";

    return {
      accountId: account.id,
      platform: account.platform,
      displayName: account.displayName,
      scopes,
      hasRefreshToken,
      expiresAt,
      tokenStatus: status,
      validation,
      findings,
    };
  });

  const pendingSessions = sessions.map((s) => ({
    platform: s.platform,
    state: s.state ? `${String(s.state).slice(0, 12)}…` : undefined,
    scopes: s.scopes,
    expiresAt: s.expiresAt,
    hasPkce: Boolean(s.codeVerifier),
  }));

  const recommendations: Finding[] = [];
  if (doctorAccounts.length === 0) {
    recommendations.push({
      severity: "error",
      title: "No connected accounts",
      detail: "Start with social.auth.connect(platform).",
    });
  }
  if (pendingSessions.length > 0) {
    recommendations.push({
      severity: "info",
      title: "Pending OAuth sessions",
      detail: `${pendingSessions.length} incomplete flow(s).`,
    });
  }
  for (const account of doctorAccounts) {
    recommendations.push(...account.findings.filter((f) => f.severity !== "success"));
  }

  return {
    accounts: doctorAccounts,
    pendingSessions,
    recommendations,
    generatedAt: Date.now(),
  };
}

function mark(severity: Severity): string {
  switch (severity) {
    case "success":
      return green(symbols.ok);
    case "error":
      return red(symbols.fail);
    case "warn":
      return yellow(symbols.warn);
    default:
      return dim(symbols.bullet);
  }
}

function validationMark(v: DoctorAccount["validation"]): string {
  if (v === "pass") return green(symbols.ok);
  if (v === "warn") return yellow(symbols.warn);
  return red(symbols.fail);
}

function printReport(report: DoctorReport, source: string): void {
  printLine(`${dim("Source")}  ${source}`);
  printBlank();

  if (report.accounts.length === 0) {
    printLine(`${red(symbols.fail)} No connected accounts in .social-sdk/tokens`);
  } else {
    printLine(bold("Accounts"));
    for (const account of report.accounts) {
      const scopeText =
        account.scopes.length > 0
          ? account.scopes.slice(0, 4).join(", ") +
            (account.scopes.length > 4 ? ` +${account.scopes.length - 4}` : "")
          : dim("none");
      printLine(
        `${validationMark(account.validation)} ${cyan(account.platform)} ${account.displayName} ${dim(`(${account.accountId})`)}`,
      );
      printLine(
        `  ${dim("token")} ${account.tokenStatus} ${dim("•")} ${formatExpiry(account.expiresAt)} ${dim("•")} refresh ${account.hasRefreshToken ? green(symbols.ok) : red(symbols.fail)}`,
      );
      printLine(`  ${dim("scopes")} ${scopeText}`);
      for (const finding of account.findings.filter((f) => f.severity !== "success")) {
        printLine(`  ${mark(finding.severity)} ${finding.title} — ${dim(finding.detail)}`);
      }
    }
  }

  if (report.pendingSessions.length > 0) {
    printBlank();
    printLine(bold("Pending sessions"));
    for (const session of report.pendingSessions) {
      printLine(
        `${dim(symbols.bullet)} ${session.platform ?? "unknown"} ${dim(session.state ?? "")} pkce ${session.hasPkce ? green(symbols.ok) : dim(symbols.fail)}`,
      );
    }
  }

  const critical = report.recommendations.filter((r) => r.severity === "error");
  const warnings = report.recommendations.filter((r) => r.severity === "warn");

  printBlank();
  printLine(bold("Summary"));
  printLine(
    `${report.accounts.length} account(s) ${dim("•")} ${report.pendingSessions.length} pending session(s) ${dim("•")} ${critical.length} critical ${dim("•")} ${warnings.length} warning(s)`,
  );

  if (critical.length > 0) {
    printBlank();
    for (const finding of critical) {
      printLine(`${mark(finding.severity)} ${finding.title} — ${finding.detail}`);
    }
  }
}

export async function runDoctor(): Promise<void> {
  intro("social-sdk doctor");

  const s = spinner();
  s.start("Checking OAuth configuration…");

  const [accounts, sessions] = await Promise.all([readAccounts(), readSessions()]);
  const report = analyzeLocal(accounts, sessions);

  s.stop("OAuth doctor complete");
  printReport(report, "local filesystem · .social-sdk");

  const critical = report.recommendations.some((r) => r.severity === "error") ||
    report.accounts.some((a) => a.validation === "fail");

  if (critical) {
    outro("Critical issues found — fix before shipping.");
    process.exitCode = 1;
  } else {
    outro("Looking good.");
  }
}
