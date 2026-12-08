export type GameMode = "classic" | "splash" | "ability" | "quote";

export const MAX_GUESSES: Record<GameMode, number> = {
  classic: 8,
  splash: 15,
  ability: 10,
  quote: 6,
};

export interface ModeStats {
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  maxStreak: number;
  guessDistribution: Record<number, number>;
}

export type GameStats = Record<GameMode, ModeStats>;

export type UpdateStats = (mode: GameMode, won: boolean, guesses: number) => void;

export function emptyModeStats(mode: GameMode): ModeStats {
  const guessDistribution: Record<number, number> = {};
  for (let i = 1; i <= MAX_GUESSES[mode]; i++) guessDistribution[i] = 0;
  return { gamesPlayed: 0, gamesWon: 0, currentStreak: 0, maxStreak: 0, guessDistribution };
}

export function initialStats(): GameStats {
  return {
    classic: emptyModeStats("classic"),
    splash: emptyModeStats("splash"),
    ability: emptyModeStats("ability"),
    quote: emptyModeStats("quote"),
  };
}

/** Returns new stats with one finished game recorded. Never mutates `prev`. */
export function recordGame(prev: GameStats, mode: GameMode, won: boolean, guesses: number): GameStats {
  const old = prev[mode] ?? emptyModeStats(mode);
  const currentStreak = won ? old.currentStreak + 1 : 0;
  const next: ModeStats = {
    gamesPlayed: old.gamesPlayed + 1,
    gamesWon: old.gamesWon + (won ? 1 : 0),
    currentStreak,
    maxStreak: Math.max(old.maxStreak, currentStreak),
    guessDistribution: won
      ? { ...old.guessDistribution, [guesses]: (old.guessDistribution[guesses] ?? 0) + 1 }
      : old.guessDistribution,
  };
  return { ...prev, [mode]: next };
}

/** Every localStorage key holding in-progress games (cleared by "Reset All"). */
export const GAME_STATE_KEYS = [
  "rivaled_daily_state",
  "rivaled_unlimited_state",
  "rivaled_splash_daily_state",
  "rivaled_splash_unlimited_state",
  "rivaled_ability_daily_state",
  "rivaled_ability_unlimited_state",
  "rivaled_quote_daily_state",
  "rivaled_quote_unlimited_state",
] as const;
