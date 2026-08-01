import type { OAuthSessionStore, PendingOAuthSession } from "@social-sdk/types";
import { mkdir, readFile, writeFile, unlink, rename } from "node:fs/promises";
import { join } from "node:path";

export function createMemorySessionStore(): OAuthSessionStore {
  const store = new Map<string, PendingOAuthSession>();

  return {
    async save(session) {
      store.set(session.state, structuredClone(session));
    },
    async get(state) {
      const session = store.get(state);
      if (!session) return null;
      if (session.expiresAt < Date.now()) {
        store.delete(state);
        return null;
      }
      return structuredClone(session);
    },
    async delete(state) {
      store.delete(state);
    },
  };
}

export function createFilesystemSessionStore(
  directory = join(process.cwd(), ".social-sdk", "sessions"),
): OAuthSessionStore {
  async function ensureDir() {
    await mkdir(directory, { recursive: true, mode: 0o700 });
  }

  function pathFor(state: string): string {
    const safe = state.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    return join(directory, `${safe}.json`);
  }

  return {
    async save(session) {
      await ensureDir();
      const target = pathFor(session.state);
      const tmp = `${target}.tmp`;
      await writeFile(tmp, JSON.stringify(session, null, 2), {
        encoding: "utf8",
        mode: 0o600,
      });
      await rename(tmp, target);
    },
    async get(state) {
      try {
        const raw = await readFile(pathFor(state), "utf8");
        const session = JSON.parse(raw) as PendingOAuthSession;
        if (session.expiresAt < Date.now()) {
          await unlink(pathFor(state)).catch(() => undefined);
          return null;
        }
        return session;
      } catch {
        return null;
      }
    },
    async delete(state) {
      await unlink(pathFor(state)).catch(() => undefined);
    },
  };
}
