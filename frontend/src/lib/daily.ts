// Deterministic daily selection helpers.
// The mixing constants must stay exactly as they are: changing them changes every player's daily puzzle.

/** Date-based seed for today (local time), XOR-ed with a per-mode salt. */
export function getDailySeed(salt = 0, date = new Date()): number {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  // Before 2027 the formula gave Dec 27-31 the same seed as Jan 1-5 of the next year. It is kept for
  // those dates so earlier puzzles don't change; from 2027 every date gets its own seed (m * 32 + d < 416).
  if (y < 2027) return (y * 367 + m * 31 + d) ^ salt;
  return (y * 416 + m * 32 + d) ^ salt;
}

/** Primary 32-bit integer hash (MurmurHash3 finalizer). */
export function mixSeed(seed: number): number {
  let s = seed ^ (seed >> 16);
  s = Math.imul(s, 0x85ebca6b);
  s = s ^ (s >> 13);
  s = Math.imul(s, 0xc2b2ae35);
  return s ^ (s >> 16);
}

/** Secondary hash used for a second independent pick from the same seed (skin / ability). */
export function mixSeedSecondary(seed: number): number {
  let s = seed ^ 0x55555555;
  s = s ^ (s >> 16);
  s = Math.imul(s, 0x3d4da5a3);
  s = s ^ (s >> 13);
  s = Math.imul(s, 0x1a8b9d6f);
  return s ^ (s >> 16);
}

/** Maps a (possibly negative) hash onto an index in [0, length). */
export function pickIndex(hash: number, length: number): number {
  return Math.abs(hash) % length;
}

export function randomItem<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** Key used to tell whether saved daily progress belongs to today. */
export function todayKey(): string {
  return new Date().toDateString();
}

/** "HH:MM:SS" until the next local midnight. */
export function formatTimeUntilMidnight(now = new Date()): string {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const ms = nextMidnight.getTime() - now.getTime();
  const hours = Math.floor((ms / 3_600_000) % 24);
  const minutes = Math.floor((ms / 60_000) % 60);
  const seconds = Math.floor((ms / 1000) % 60);
  return [hours, minutes, seconds].map(n => String(n).padStart(2, "0")).join(":");
}
