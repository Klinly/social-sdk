import { intro, outro } from "@clack/prompts";
import {
  bold,
  cyan,
  dim,
  printBlank,
  printLine,
  symbols,
} from "../utils/format.js";

export async function runMock(): Promise<void> {
  intro("social-sdk mock");

  printLine("The mock provider lets you build OAuth + publish flows without real credentials.");
  printBlank();

  printLine(bold("Quick start"));
  printLine(
    `${dim(symbols.bullet)} Install ${cyan("@social-sdk/mock-provider")} and pass ${cyan("createMockProvider()")} to createSocialSDK`,
  );
  printLine(
    `${dim(symbols.bullet)} Or use ${cyan("createMockSocialSDK({ devtools: true })")} to write .social-sdk/logs.jsonl`,
  );

  printBlank();
  printLine(bold("Scenarios"));
  printLine(
    `${dim(symbols.bullet)} Force failures via ${cyan(".social-sdk/scenarios.json")} or provider options`,
  );
  printLine(
    `${dim(symbols.bullet)} Examples: rate_limited, timeout, invalid_token, provider_outage`,
  );

  printBlank();
  printLine(bold("Related"));
  printLine(`${dim(symbols.bullet)} ${cyan("social-sdk providers")}   — provider overview`);
  printLine(`${dim(symbols.bullet)} ${cyan("social-sdk capabilities mock")} — capability matrix`);
  printLine(`${dim(symbols.bullet)} ${cyan("social-sdk doctor")}      — validate connected tokens`);
  printLine(`${dim(symbols.bullet)} ${cyan("social-sdk inspect")}     — browse captured requests`);

  outro("Mock provider ready.");
}
