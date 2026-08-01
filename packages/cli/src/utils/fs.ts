import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export interface ScaffoldFile {
  path: string;
  content: string;
}

export async function writeScaffoldFiles(
  rootDir: string,
  files: ScaffoldFile[],
): Promise<void> {
  for (const file of files) {
    const fullPath = join(rootDir, file.path);
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, file.content, "utf8");
  }
}

export function resolveTargetDir(dir: string): string {
  return dir.startsWith("/") ? dir : join(process.cwd(), dir);
}
