import { spawn } from "node:child_process";
import { cancel, intro, isCancel, outro, select, spinner } from "@clack/prompts";
import { expressScaffold } from "../templates/express.js";
import { fastifyScaffold } from "../templates/fastify.js";
import { honoScaffold } from "../templates/hono.js";
import { nextjsScaffold } from "../templates/nextjs.js";
import {
  getProviderMeta,
  resolveProviders,
  type Framework,
  type ScaffoldContext,
} from "../templates/shared.js";
import { resolveTargetDir, writeScaffoldFiles, type ScaffoldFile } from "../utils/fs.js";

export interface InitOptions {
  framework?: Framework;
  dir?: string;
  providers?: string;
  typescript?: boolean;
  skipInstall?: boolean;
}

const FRAMEWORKS: Framework[] = ["nextjs", "express", "hono", "fastify"];

function scaffoldForFramework(ctx: ScaffoldContext): ScaffoldFile[] {
  switch (ctx.framework) {
    case "nextjs":
      return nextjsScaffold(ctx);
    case "express":
      return expressScaffold(ctx);
    case "hono":
      return honoScaffold(ctx);
    case "fastify":
      return fastifyScaffold(ctx);
  }
}

async function promptFramework(): Promise<Framework> {
  const choice = await select({
    message: "Which framework should we scaffold?",
    options: [
      {
        value: "nextjs" as const,
        label: "Next.js",
        hint: "App Router route handlers",
      },
      {
        value: "express" as const,
        label: "Express",
        hint: "Minimal Node.js server",
      },
      {
        value: "hono" as const,
        label: "Hono",
        hint: "Lightweight edge-ready framework",
      },
      {
        value: "fastify" as const,
        label: "Fastify",
        hint: "High-performance Node.js server",
      },
    ],
  });

  if (isCancel(choice)) {
    cancel("Init cancelled.");
    process.exit(0);
  }

  return choice;
}

function runInstall(targetDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
    const child = spawn(npmCmd, ["install"], {
      cwd: targetDir,
      stdio: "inherit",
      env: process.env,
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`npm install exited with code ${code ?? "unknown"}`));
    });
  });
}

function printNextSteps(
  targetDir: string,
  framework: Framework,
  providers: string[],
): void {
  const relDir = targetDir === process.cwd() ? "." : targetDir;
  const cdStep = relDir === "." ? "" : `\n  cd ${relDir}`;

  console.log("");
  console.log("  Next steps:");
  console.log(`  1. Copy environment variables:${cdStep}`);
  console.log("     cp .env.example .env");
  console.log("  2. Add OAuth credentials for:", providers.join(", "));
  console.log("  3. Start the dev server:");
  console.log("     npm run dev");
  console.log("");
  console.log("  Try connecting an account:");
  console.log(`     http://localhost:3000/api/social/connect/${providers[0] ?? "mock"}`);
  console.log("");
  console.log(`  Framework: ${framework} · Providers: ${providers.join(", ")}`);
}

export async function runInit(options: InitOptions = {}): Promise<string> {
  intro("social-sdk init");

  const framework = options.framework ?? (await promptFramework());
  if (!FRAMEWORKS.includes(framework)) {
    throw new Error(
      `Invalid framework "${framework}". Choose one of: ${FRAMEWORKS.join(", ")}`,
    );
  }

  const providers = resolveProviders(options.providers ?? "mock,x");
  const unknown = providers.filter((id) => !getProviderMeta(id));
  if (unknown.length > 0) {
    console.warn(`  Warning: unknown providers skipped: ${unknown.join(", ")}`);
  }

  const knownProviders = providers.filter((id) => getProviderMeta(id));
  if (knownProviders.length === 0) {
    throw new Error("No valid providers selected. Try --providers mock,x");
  }

  const targetDir = resolveTargetDir(options.dir ?? ".");
  const ctx: ScaffoldContext = {
    framework,
    providers: knownProviders,
    typescript: options.typescript !== false,
  };

  const s = spinner();
  s.start(`Scaffolding ${framework} integration in ${targetDir}`);

  const files = scaffoldForFramework(ctx);
  await writeScaffoldFiles(targetDir, files);

  s.stop(`Scaffolded ${files.length} files`);

  if (!options.skipInstall) {
    const installSpinner = spinner();
    installSpinner.start("Installing dependencies (npm install)…");
    try {
      await runInstall(targetDir);
      installSpinner.stop("Dependencies installed");
    } catch (error) {
      installSpinner.stop("Install skipped — run npm install manually");
      console.warn(
        `  Could not run npm install: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  printNextSteps(targetDir, framework, knownProviders);
  outro("Done! Your social-sdk integration is ready.");

  return targetDir;
}
