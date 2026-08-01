import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { runCapabilities } from "./commands/capabilities.js";
import { runDoctor } from "./commands/doctor.js";
import { runHealth } from "./commands/health.js";
import { runInit } from "./commands/init.js";
import { runInspect } from "./commands/inspect.js";
import { runMock } from "./commands/mock.js";
import { runProviders } from "./commands/providers.js";
import { runReplay } from "./commands/replay.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function readVersion(): string {
  try {
    const pkgPath = join(__dirname, "..", "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { version?: string };
    return pkg.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

async function withErrors(fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

const program = new Command();

program
  .name("social-sdk")
  .description("CLI for scaffolding and developing social-sdk integrations")
  .version(readVersion());

program
  .command("init")
  .description("Scaffold a production-ready social-sdk integration")
  .option(
    "--framework <framework>",
    "Target framework (nextjs, express, hono, fastify)",
  )
  .option("--dir <path>", "Output directory", ".")
  .option("--providers <csv>", "Comma-separated providers", "mock,x")
  .option("--typescript", "Generate TypeScript project", true)
  .option("--no-typescript", "Skip TypeScript (not recommended)")
  .option("--skip-install", "Skip npm install after scaffolding")
  .action(async (options) => {
    await withErrors(async () => {
      await runInit({
        framework: options.framework,
        dir: options.dir,
        providers: options.providers,
        typescript: options.typescript,
        skipInstall: options.skipInstall,
      });
    });
  });

program
  .command("doctor")
  .description("Diagnose OAuth tokens, sessions, scopes, and refresh readiness")
  .action(async () => {
    await withErrors(runDoctor);
  });

program
  .command("inspect")
  .description("List recent SDK requests or inspect one by id")
  .argument("[id]", "Request id")
  .action(async (id?: string) => {
    await withErrors(() => runInspect(id));
  });

program
  .command("providers")
  .description("List known providers and capability highlights")
  .action(async () => {
    await withErrors(runProviders);
  });

program
  .command("replay")
  .description("Show curl + details for a captured request from .social-sdk logs")
  .argument("<id>", "Request id")
  .action(async (id: string) => {
    await withErrors(() => runReplay(id));
  });

program
  .command("mock")
  .description("Mock provider help (OAuth, publish, scenarios)")
  .action(async () => {
    await withErrors(runMock);
  });
program
  .command("capabilities")
  .description("Print the provider capability matrix")
  .argument("[platform]", "Optional platform id (mock, x, bluesky, …)")
  .action(async (platform?: string) => {
    await withErrors(() => runCapabilities(platform));
  });

program
  .command("health")
  .description("Production readiness score for your social-sdk project")
  .action(async () => {
    await withErrors(runHealth);
  });

program.parse();
