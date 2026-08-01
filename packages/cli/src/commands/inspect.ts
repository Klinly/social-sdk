import { intro, outro, spinner } from "@clack/prompts";
import { toCurl } from "../utils/curl.js";
import {
  bold,
  cyan,
  dim,
  formatRelativeTime,
  green,
  pad,
  printBlank,
  printLine,
  red,
  symbols,
  yellow,
} from "../utils/format.js";
import {
  findRequestLog,
  readRequestLogs,
  type RequestLogRecord,
} from "../utils/social-sdk-fs.js";

function statusColor(status: number | string | undefined): string {
  const n = typeof status === "number" ? status : Number(status);
  if (!Number.isFinite(n)) return dim(String(status ?? "—"));
  if (n >= 500) return red(String(n));
  if (n >= 400) return yellow(String(n));
  return green(String(n));
}

function requestId(r: RequestLogRecord): string {
  return String(r.id ?? r.requestId ?? r.correlationId ?? "—");
}

function printList(requests: RequestLogRecord[]): void {
  if (requests.length === 0) {
    printLine(`${dim(symbols.bullet)} No request logs yet.`);
    printLine(dim("Make an SDK call with devtools: true to capture logs."));
    return;
  }

  printLine(
    `${dim(pad("ID", 14))} ${dim(pad("WHEN", 10))} ${dim(pad("STATUS", 7))} ${dim(pad("PLATFORM", 10))} ${dim("METHOD / URL")}`,
  );

  for (const req of requests.slice(0, 25)) {
    const id = requestId(req).slice(0, 12);
    const when = formatRelativeTime(req.timestamp);
    const platform = String(req.platform ?? req.provider ?? "—");
    const method = req.providerRequest?.method ?? req.method ?? "—";
    const url = req.providerRequest?.url ?? req.url ?? req.message ?? "";
    printLine(
      `${cyan(pad(id, 14))} ${pad(when, 10)} ${statusColor(req.status).padEnd(16)} ${pad(platform, 10)} ${method} ${dim(String(url).slice(0, 48))}`,
    );
  }

  if (requests.length > 25) {
    printLine(dim(`… ${requests.length - 25} more (pass an id for details)`));
  }
}

function printDetail(req: RequestLogRecord): void {
  printLine(bold("Request"));
  printLine(`${dim("id")}       ${requestId(req)}`);
  printLine(`${dim("when")}     ${formatRelativeTime(req.timestamp)}`);
  printLine(`${dim("status")}   ${statusColor(req.status)}`);
  printLine(`${dim("platform")} ${String(req.platform ?? req.provider ?? "—")}`);
  if (req.durationMs != null) {
    printLine(`${dim("duration")} ${req.durationMs}ms`);
  }
  if (req.message) {
    printLine(`${dim("message")}  ${req.message}`);
  }

  printBlank();
  printLine(bold("curl"));
  for (const line of toCurl(req).split("\n")) {
    printLine(line);
  }

  printBlank();
  printLine(bold("raw"));
  const pretty = JSON.stringify(req, null, 2);
  for (const line of pretty.split("\n")) {
    printLine(dim(line));
  }
}

export async function runInspect(id?: string): Promise<void> {
  intro(id ? `social-sdk inspect ${id}` : "social-sdk inspect");

  const s = spinner();
  s.start(id ? "Fetching request…" : "Loading recent requests…");

  let requests: RequestLogRecord[] = [];
  let detail: RequestLogRecord | null = null;
  const source = "local · .social-sdk/logs.jsonl";

  if (id) {
    detail = await findRequestLog(id);
  } else {
    requests = await readRequestLogs(process.cwd(), 50);
  }

  s.stop(id ? "Request loaded" : "Requests loaded");
  printLine(`${dim("Source")}  ${source}`);
  printBlank();

  if (id) {
    if (!detail) {
      printLine(`${red(symbols.fail)} Request not found: ${id}`);
      outro("Nothing to show.");
      process.exitCode = 1;
      return;
    }
    printDetail(detail);
  } else {
    printList(requests);
  }

  outro("Done.");
}
