import { mkdir, readFile, writeFile, rename, unlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import type {
  ConnectedAccount,
  PlatformId,
  TokenStorage,
} from "@social-sdk/types";

export function createMemoryTokenStorage(): TokenStorage {
  const store = new Map<string, ConnectedAccount>();

  return {
    async save(account) {
      store.set(account.id, structuredClone(account));
    },
    async get(accountId) {
      const account = store.get(accountId);
      return account ? structuredClone(account) : null;
    },
    async getByPlatform(platform) {
      return [...store.values()]
        .filter((a) => a.platform === platform)
        .map((a) => structuredClone(a));
    },
    async list(organizationId) {
      return [...store.values()]
        .filter((a) =>
          organizationId === undefined ? true : a.organizationId === organizationId,
        )
        .map((a) => structuredClone(a));
    },
    async update(accountId, patch) {
      const existing = store.get(accountId);
      if (!existing) {
        throw new Error(`Account not found: ${accountId}`);
      }
      const updated: ConnectedAccount = {
        ...existing,
        ...patch,
        id: existing.id,
        updatedAt: Date.now(),
      };
      store.set(accountId, updated);
      return structuredClone(updated);
    },
    async delete(accountId) {
      store.delete(accountId);
    },
  };
}

export interface FilesystemTokenStorageOptions {
  /**
   * Directory to store token files. Default: `.social-sdk/tokens`
   *
   * Tokens are written as **plaintext JSON**. Use only for local development.
   * For production, implement `TokenStorage` against an encrypted store / secrets manager.
   * Keep `.social-sdk/` out of version control (already in the repo `.gitignore`).
   */
  directory?: string;
}

export function createFilesystemTokenStorage(
  options: FilesystemTokenStorageOptions = {},
): TokenStorage {
  const directory = options.directory ?? join(process.cwd(), ".social-sdk", "tokens");

  if (process.env.NODE_ENV === "production") {
    console.warn(
      "[social-sdk] createFilesystemTokenStorage stores tokens in plaintext under " +
        `${directory}. Prefer a custom TokenStorage for production.`,
    );
  }

  async function ensureDir() {
    await mkdir(directory, { recursive: true, mode: 0o700 });
  }

  function pathFor(accountId: string): string {
    const safe = accountId.replace(/[^a-zA-Z0-9._-]/g, "_");
    return join(directory, `${safe}.json`);
  }

  async function readAll(): Promise<ConnectedAccount[]> {
    await ensureDir();
    const { readdir } = await import("node:fs/promises");
    const files = await readdir(directory);
    const accounts: ConnectedAccount[] = [];
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      try {
        const raw = await readFile(join(directory, file), "utf8");
        accounts.push(JSON.parse(raw) as ConnectedAccount);
      } catch {
        // skip corrupt files
      }
    }
    return accounts;
  }

  async function writeAtomic(account: ConnectedAccount) {
    await ensureDir();
    const target = pathFor(account.id);
    const tmp = `${target}.${process.pid}.tmp`;
    await mkdir(dirname(target), { recursive: true, mode: 0o700 });
    await writeFile(tmp, JSON.stringify(account, null, 2), {
      encoding: "utf8",
      mode: 0o600,
    });
    await rename(tmp, target);
  }

  return {
    async save(account) {
      await writeAtomic(account);
    },
    async get(accountId) {
      try {
        const raw = await readFile(pathFor(accountId), "utf8");
        return JSON.parse(raw) as ConnectedAccount;
      } catch {
        return null;
      }
    },
    async getByPlatform(platform: PlatformId) {
      const all = await readAll();
      return all.filter((a) => a.platform === platform);
    },
    async list(organizationId) {
      const all = await readAll();
      return organizationId === undefined
        ? all
        : all.filter((a) => a.organizationId === organizationId);
    },
    async update(accountId, patch) {
      const existing = await this.get(accountId);
      if (!existing) throw new Error(`Account not found: ${accountId}`);
      const updated: ConnectedAccount = {
        ...existing,
        ...patch,
        id: existing.id,
        updatedAt: Date.now(),
      };
      await writeAtomic(updated);
      return updated;
    },
    async delete(accountId) {
      try {
        await unlink(pathFor(accountId));
      } catch {
        // already gone
      }
    },
  };
}
