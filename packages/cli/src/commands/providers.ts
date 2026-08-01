import { intro, outro } from "@clack/prompts";
import { PROVIDER_HIGHLIGHTS } from "../data/catalog.js";
import {
  bold,
  cyan,
  dim,
  green,
  pad,
  printBlank,
  printLine,
  symbols,
  yellow,
} from "../utils/format.js";

function statusLabel(status: string): string {
  if (status === "mock") return yellow("mock");
  if (status === "beta") return yellow("beta");
  return green("stable");
}

export async function runProviders(): Promise<void> {
  intro("social-sdk providers");

  printLine(dim("Known providers and capability highlights"));
  printBlank();
  printLine(
    `${dim(pad("ID", 12))} ${dim(pad("STATUS", 8))} ${dim(pad("AUTH", 24))} ${dim("HIGHLIGHTS")}`,
  );

  for (const provider of PROVIDER_HIGHLIGHTS) {
    printLine(
      `${cyan(pad(provider.id, 12))} ${statusLabel(provider.status)}   ${pad(provider.auth, 24)} ${provider.highlights.join(` ${dim(symbols.bullet)} `)}`,
    );
    printLine(`            ${dim(provider.packageName)}`);
  }

  printBlank();
  printLine(bold("Tip"));
  printLine(
    `${dim(symbols.bullet)} Scaffold with ${cyan("social-sdk init --providers mock,x")}`,
  );
  printLine(
    `${dim(symbols.bullet)} See matrix with ${cyan("social-sdk capabilities")}`,
  );

  outro(`${PROVIDER_HIGHLIGHTS.length} providers`);
}
