import { intro, outro, spinner } from "@clack/prompts";
import { CAPABILITY_CATALOG, type CapabilityRow } from "../data/catalog.js";
import {
  bold,
  boolMark,
  cyan,
  dim,
  pad,
  printBlank,
  printLine,
  red,
  symbols,
} from "../utils/format.js";

function printMatrix(rows: CapabilityRow[], platform?: string): void {
  const filtered = platform
    ? rows.filter((r) => r.platform === platform.toLowerCase())
    : rows;

  if (filtered.length === 0) {
    printLine(`${red(symbols.fail)} Unknown platform: ${platform}`);
    printLine(dim(`Known: ${rows.map((r) => r.platform).join(", ")}`));
    return;
  }

  if (!platform) {
    printLine(
      `${dim(pad("PLATFORM", 12))} ${dim(pad("CHARS", 7))} ${dim(pad("IMG", 4))} ${dim("TEXT IMG VID THR DEL CMT ANL WHK PKCE REF")}`,
    );
    for (const row of filtered) {
      const flags = [
        boolMark(row.posts.text),
        boolMark(row.posts.images),
        boolMark(row.posts.video),
        boolMark(row.posts.threads),
        boolMark(row.features.delete),
        boolMark(row.features.comments),
        boolMark(row.features.analytics),
        boolMark(row.features.webhooks),
        boolMark(row.auth.pkce),
        boolMark(row.auth.refreshTokens),
      ].join("   ");
      printLine(
        `${cyan(pad(row.platform, 12))} ${pad(String(row.posts.maxCharacters ?? "—"), 7)} ${pad(String(row.posts.maxImages ?? "—"), 4)} ${flags}`,
      );
    }
    printBlank();
    printLine(
      dim(
        "Legend: TEXT IMG VID THR DEL CMT ANL WHK PKCE REF  (post types · features · auth)",
      ),
    );
    return;
  }

  const row = filtered[0]!;
  printLine(`${bold(row.label)} ${dim(`(${row.platform})`)}`);
  if (row.notes) printLine(dim(row.notes));
  printBlank();

  printLine(bold("Posts"));
  printLine(
    `${boolMark(row.posts.text)} text   ${boolMark(row.posts.images)} images   ${boolMark(row.posts.video)} video   ${boolMark(row.posts.threads)} threads`,
  );
  printLine(
    `${boolMark(row.posts.stories)} stories   ${boolMark(row.posts.polls)} polls   ${boolMark(row.posts.linkPreview)} link preview   ${boolMark(row.posts.altText)} alt text`,
  );
  printLine(
    `${dim("limits")} ${row.posts.maxCharacters ?? "—"} chars · ${row.posts.maxImages ?? "—"} images${
      row.posts.maxVideoDurationSec
        ? ` · ${row.posts.maxVideoDurationSec}s video`
        : ""
    }`,
  );

  printBlank();
  printLine(bold("Features"));
  printLine(
    `${boolMark(row.features.delete)} delete   ${boolMark(row.features.edit)} edit   ${boolMark(row.features.comments)} comments`,
  );
  printLine(
    `${boolMark(row.features.analytics)} analytics   ${boolMark(row.features.webhooks)} webhooks   ${boolMark(row.features.scheduling)} scheduling`,
  );

  printBlank();
  printLine(bold("Auth"));
  printLine(
    `${boolMark(row.auth.personal)} personal   ${boolMark(row.auth.business)} business   ${boolMark(row.auth.pages)} pages`,
  );
  printLine(
    `${boolMark(row.auth.pkce)} pkce   ${boolMark(row.auth.refreshTokens)} refresh tokens`,
  );
}

export async function runCapabilities(platform?: string): Promise<void> {
  intro(
    platform
      ? `social-sdk capabilities ${platform}`
      : "social-sdk capabilities",
  );

  const s = spinner();
  s.start("Loading capability matrix…");

  const rows = CAPABILITY_CATALOG;

  s.stop("Capabilities loaded");
  printLine(`${dim("Source")}  static catalog`);
  printBlank();
  printMatrix(rows, platform);

  if (platform && !rows.some((r) => r.platform === platform.toLowerCase())) {
    outro("Unknown platform.");
    process.exitCode = 1;
    return;
  }

  outro("Done.");
}
