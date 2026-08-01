/**
 * In-memory idempotency cache to prevent duplicate publishes
 * within a process. For distributed systems, implement your own
 * store backed by Redis/Postgres.
 */
export interface IdempotencyRecord<T = unknown> {
  key: string;
  result: T;
  createdAt: number;
  expiresAt: number;
}

export interface IdempotencyStore<T = unknown> {
  get(key: string): Promise<IdempotencyRecord<T> | null>;
  set(key: string, result: T, ttlMs?: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export function createMemoryIdempotencyStore<T = unknown>(
  defaultTtlMs = 24 * 60 * 60 * 1000,
): IdempotencyStore<T> {
  const store = new Map<string, IdempotencyRecord<T>>();

  return {
    async get(key) {
      const record = store.get(key);
      if (!record) return null;
      if (record.expiresAt < Date.now()) {
        store.delete(key);
        return null;
      }
      return structuredClone(record);
    },
    async set(key, result, ttlMs = defaultTtlMs) {
      const now = Date.now();
      store.set(key, {
        key,
        result: structuredClone(result),
        createdAt: now,
        expiresAt: now + ttlMs,
      });
    },
    async delete(key) {
      store.delete(key);
    },
  };
}
