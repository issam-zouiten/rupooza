/**
 * Fisher-Yates shuffle + anti-repeat session drawer backed by localStorage.
 * Ensures every player receives a fresh shuffled ordering without repeating
 * items until the entire 100-item pool has been exhausted.
 */

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function readSeenIds(storageKey: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeSeenIds(storageKey: string, ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export function drawFreshBatch<T extends { id: string }>(
  storageKey: string,
  pool: readonly T[],
  count: number
): T[] {
  const seen = new Set(readSeenIds(storageKey));
  let unseen = pool.filter((item) => !seen.has(item.id));

  if (unseen.length < count) {
    // Keep remaining unseen items first, then reset & refill from the rest
    const picked = shuffle(unseen);
    const pickedIds = new Set(picked.map((p) => p.id));
    const remainder = shuffle(pool.filter((item) => !pickedIds.has(item.id))).slice(
      0,
      Math.max(0, count - picked.length)
    );
    const batch = [...picked, ...remainder];
    writeSeenIds(
      storageKey,
      remainder.map((r) => r.id)
    );
    return batch;
  }

  const batch = shuffle(unseen).slice(0, count);
  batch.forEach((b) => seen.add(b.id));
  writeSeenIds(storageKey, Array.from(seen));
  return batch;
}

export function drawEscalatingBatch<T extends { id: string; tier: string }>(
  storageKey: string,
  pool: readonly T[],
  recipe: ReadonlyArray<{ tier: string; count: number }>
): T[] {
  const seen = new Set(readSeenIds(storageKey));
  const result: T[] = [];
  let resetNeeded = false;

  for (const step of recipe) {
    const tierItems = pool.filter((item) => item.tier === step.tier);
    const unseen = tierItems.filter((item) => !seen.has(item.id));
    if (unseen.length >= step.count) {
      const chosen = shuffle(unseen).slice(0, step.count);
      chosen.forEach((c) => seen.add(c.id));
      result.push(...chosen);
    } else {
      resetNeeded = true;
      const firstPart = shuffle(unseen);
      const usedIds = new Set(firstPart.map((f) => f.id));
      const refill = shuffle(tierItems.filter((item) => !usedIds.has(item.id))).slice(
        0,
        Math.max(0, step.count - firstPart.length)
      );
      result.push(...firstPart, ...refill);
    }
  }

  if (resetNeeded) {
    writeSeenIds(
      storageKey,
      result.map((r) => r.id)
    );
  } else {
    writeSeenIds(storageKey, Array.from(seen));
  }

  return result;
}
