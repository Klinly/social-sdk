import { intro, outro, spinner } from "@clack/prompts";
import { toCurl } from "../utils/curl.js";
import {
  bold,
  cyan,
  dim,
  formatRelativeTime,
  green,
  printBlank,
  printLine,
  red,
  symbols,
} from "../utils/format.js";
import {
  findRequestLog,
  type RequestLogRecord,
} from "../utils/social-sdk-fs.js";

function printRequest(req: RequestLogRecord, curl: string, note?: string): void {
  printLine(bold("Request"));
  printLine(
    `${dim("id")}       ${String(req.id ?? req.requestId ?? req.correlationId ?? "—")}`,
  );
  printLine(`${dim("when")}     ${formatRelativeTime(req.timestamp)}`);
  printLine(`${dim("status")}   ${String(req.status ?? "—")}`);
  printLine(`${dim("platform")} ${String(req.platform ?? req.provider ?? "—")}`);
  if (req.message) printLine(`${dim("message")}  ${req.message}`);

  printBlank();
  printLine(bold("curl"));
  for (const line of curl.split("\n")) {
    printLine(cyan(line));
  }

  if (note) {
    printBlank();
    printLine(`${dim(symbols.bullet)} ${note}`);
  }
}

export async function runReplay(id: string): Promise<void> {
  if (!id) {
    throw new Error("Missing request id. Usage: social-sdk replay <id>");
  }

  intro(`social-sdk replay ${id}`);
  const s = spinner();
  s.start("Preparing replay…");

  let request: RequestLogRecord | null = null;
  let curl = "";
  let note: string | undefined;
  const source = "local · .social-sdk/logs.jsonl";

  request = await findRequestLog(id);
  if (request) {
    curl = toCurl(request);
    note = "Replay prepared locally. Re-run the same SDK call in your app to reproduce.";
  }

  if (!request) {
    s.stop("Request not found");
    printLine(`${red(symbols.fail)} No request with id ${cyan(id)}`);
    printLine(dim("List recent ids with: social-sdk inspect"));
    outro("Nothing to replay.");
    process.exitCode = 1;
    return;
  }

  s.stop("Replay ready");
  printLine(`${dim("Source")}  ${source}`);
  printBlank();
  printRequest(request, curl, note);
  printBlank();
  printLine(`${green(symbols.ok)} Curl + details printed above`);
  outro("Done.");
}
