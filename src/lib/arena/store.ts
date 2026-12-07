/**
 * Hot-path state store for Rupooza Arena.
 * Uses Upstash Redis REST API when UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN
 * are set; falls back automatically to an in-process Map for local dev / zero-config demos.
 */

export interface ArenaHotStore {
  getJson<T>(key: string): Promise<T | null>;
  setJson<T>(key: string, value: T, ttlSec?: number): Promise<void>;
  del(key: string): Promise<void>;
  acquireLock(key: string, ttlMs?: number): Promise<string | null>;
  releaseLock(key: string, token: string): Promise<void>;
  incrWithExpiry(key: string, windowSec: number): Promise<number>;
  pushRingBuffer<T>(key: string, item: T, maxLen: number): Promise<void>;
  getRingBuffer<T>(key: string, maxLen: number): Promise<T[]>;
  enqueueBatch<T>(key: string, item: T): Promise<number>;
  drainBatch<T>(key: string, maxCount: number): Promise<T[]>;
}

interface MemEntry {
  val: string;
  expiresAt: number | null;
}

declare global {
  var __rupoozaArenaMemStore: Map<string, MemEntry> | undefined;
  var __rupoozaArenaMemLists: Map<string, string[]> | undefined;
}

class InMemoryStore implements ArenaHotStore {
  private kv: Map<string, MemEntry>;
  private lists: Map<string, string[]>;

  constructor() {
    if (!globalThis.__rupoozaArenaMemStore) {
      globalThis.__rupoozaArenaMemStore = new Map();
    }
    if (!globalThis.__rupoozaArenaMemLists) {
      globalThis.__rupoozaArenaMemLists = new Map();
    }
    this.kv = globalThis.__rupoozaArenaMemStore;
    this.lists = globalThis.__rupoozaArenaMemLists;
  }

  private getRaw(key: string): string | null {
    const entry = this.kv.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
      this.kv.delete(key);
      return null;
    }
    return entry.val;
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = this.getRaw(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson<T>(key: string, value: T, ttlSec?: number): Promise<void> {
    this.kv.set(key, {
      val: JSON.stringify(value),
      expiresAt: ttlSec ? Date.now() + ttlSec * 1000 : null,
    });
  }

  async del(key: string): Promise<void> {
    this.kv.delete(key);
    this.lists.delete(key);
  }

  async acquireLock(key: string, ttlMs = 3000): Promise<string | null> {
    const existing = this.getRaw(key);
    if (existing) return null;
    const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    this.kv.set(key, { val: token, expiresAt: Date.now() + ttlMs });
    return token;
  }

  async releaseLock(key: string, token: string): Promise<void> {
    if (this.getRaw(key) === token) {
      this.kv.delete(key);
    }
  }

  async incrWithExpiry(key: string, windowSec: number): Promise<number> {
    const cur = this.getRaw(key);
    const next = (cur ? Number(cur) || 0 : 0) + 1;
    const existing = this.kv.get(key);
    this.kv.set(key, {
      val: String(next),
      expiresAt: existing?.expiresAt && existing.expiresAt > Date.now()
        ? existing.expiresAt
        : Date.now() + windowSec * 1000,
    });
    return next;
  }

  async pushRingBuffer<T>(key: string, item: T, maxLen: number): Promise<void> {
    const list = this.lists.get(key) || [];
    list.push(JSON.stringify(item));
    while (list.length > maxLen) list.shift();
    this.lists.set(key, list);
  }

  async getRingBuffer<T>(key: string, maxLen: number): Promise<T[]> {
    const list = this.lists.get(key) || [];
    return list.slice(-maxLen).map((s) => JSON.parse(s) as T);
  }

  async enqueueBatch<T>(key: string, item: T): Promise<number> {
    const list = this.lists.get(key) || [];
    list.push(JSON.stringify(item));
    this.lists.set(key, list);
    return list.length;
  }

  async drainBatch<T>(key: string, maxCount: number): Promise<T[]> {
    const list = this.lists.get(key) || [];
    if (list.length === 0) return [];
    const slice = list.splice(0, maxCount);
    this.lists.set(key, list);
    return slice.map((s) => JSON.parse(s) as T);
  }
}

class UpstashRedisStore implements ArenaHotStore {
  constructor(
    private readonly url: string,
    private readonly token: string
  ) {}

  private async cmd<R = unknown>(args: (string | number)[]): Promise<R> {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`Upstash REST error ${res.status}`);
    }
    const json = (await res.json()) as { result: R; error?: string };
    if (json.error) throw new Error(json.error);
    return json.result;
  }

  private async pipeline(cmds: (string | number)[][]): Promise<unknown[]> {
    const res = await fetch(`${this.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cmds),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Upstash pipeline error ${res.status}`);
    const data = (await res.json()) as { result: unknown }[];
    return data.map((d) => d.result);
  }

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.cmd<string | null>(['GET', key]);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson<T>(key: string, value: T, ttlSec?: number): Promise<void> {
    const encoded = JSON.stringify(value);
    if (ttlSec && ttlSec > 0) {
      await this.cmd(['SET', key, encoded, 'EX', Math.ceil(ttlSec)]);
    } else {
      await this.cmd(['SET', key, encoded]);
    }
  }

  async del(key: string): Promise<void> {
    await this.cmd(['DEL', key]);
  }

  async acquireLock(key: string, ttlMs = 3000): Promise<string | null> {
    const lockVal = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const result = await this.cmd<string | null>(['SET', key, lockVal, 'NX', 'PX', ttlMs]);
    return result === 'OK' ? lockVal : null;
  }

  async releaseLock(key: string, token: string): Promise<void> {
    const current = await this.cmd<string | null>(['GET', key]);
    if (current === token) {
      await this.cmd(['DEL', key]);
    }
  }

  async incrWithExpiry(key: string, windowSec: number): Promise<number> {
    const [count] = (await this.pipeline([
      ['INCR', key],
      ['EXPIRE', key, Math.max(1, Math.ceil(windowSec)), 'NX'],
    ])) as [number, number];
    return Number(count) || 1;
  }

  async pushRingBuffer<T>(key: string, item: T, maxLen: number): Promise<void> {
    await this.pipeline([
      ['RPUSH', key, JSON.stringify(item)],
      ['LTRIM', key, -maxLen, -1],
      ['EXPIRE', key, 86400],
    ]);
  }

  async getRingBuffer<T>(key: string, maxLen: number): Promise<T[]> {
    const list = (await this.cmd<string[]>(['LRANGE', key, -maxLen, -1])) || [];
    return list.map((s) => JSON.parse(s) as T);
  }

  async enqueueBatch<T>(key: string, item: T): Promise<number> {
    return await this.cmd<number>(['RPUSH', key, JSON.stringify(item)]);
  }

  async drainBatch<T>(key: string, maxCount: number): Promise<T[]> {
    const items = (await this.cmd<string[]>(['LRANGE', key, 0, maxCount - 1])) || [];
    if (items.length === 0) return [];
    await this.cmd(['LTRIM', key, items.length, -1]);
    return items.map((s) => JSON.parse(s) as T);
  }
}

let storeSingleton: ArenaHotStore | null = null;

export function getArenaStore(): ArenaHotStore {
  if (!storeSingleton) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (url && token) {
      storeSingleton = new UpstashRedisStore(url.replace(/\/$/, ''), token);
    } else {
      storeSingleton = new InMemoryStore();
    }
  }
  return storeSingleton;
}

export async function isRateLimited(
  key: string,
  maxRequests: number,
  windowSec: number
): Promise<boolean> {
  const count = await getArenaStore().incrWithExpiry(`rl:${key}`, windowSec);
  return count > maxRequests;
}

export async function withDuelLock<T>(
  matchId: string,
  fn: () => Promise<T>
): Promise<T> {
  const store = getArenaStore();
  const lockKey = `arena:duel:lock:${matchId}`;
  let token: string | null = null;

  for (let i = 0; i < 8; i++) {
    token = await store.acquireLock(lockKey, 3500);
    if (token) break;
    await new Promise((r) => setTimeout(r, 45));
  }

  try {
    return await fn();
  } finally {
    if (token) {
      await store.releaseLock(lockKey, token);
    }
  }
}
