import { useState } from "react"
import type { Hero } from "../data/marvelRivalsData"
import { audioSynth } from "../lib/audio"
import { todayKey } from "../lib/daily"
import { findHero, heroesFromNames } from "../lib/heroes"
import { MAX_GUESSES } from "../lib/stats"
import type { GameMode, UpdateStats } from "../lib/stats"
import { useLocalStorage } from "./useLocalStorage"
import { useCountdownToMidnight } from "./useCountdownToMidnight"

/** What is saved to localStorage for one game (daily or practice). */
export interface GameRecord<T> {
  date?: string
  target: T
  guesses: string[]
  gameOver: boolean
  won: boolean
  bonusWon: boolean
  bonusGuesses: string[]
}

interface DailyGameOptions<T> {
  mode: GameMode
  dailyKey: string
  unlimitedKey: string
  pickDaily: () => T
  pickRandom: () => T
  /** Is a saved daily target the same puzzle as today's? */
  isSameTarget: (saved: T, today: T) => boolean
  /** Can a saved practice target still be played (data may have changed)? */
  isPlayable: (saved: T) => boolean
  /** Name of the hero that answers this target. */
  answerOf: (target: T) => string
  updateStats: UpdateStats
}

function freshRecord<T>(target: T, date?: string): GameRecord<T> {
  return { date, target, guesses: [], gameOver: false, won: false, bonusWon: false, bonusGuesses: [] };
}

/** Reads a saved record, accepting older formats (Classic used `targetName`). */
function readRecord<T>(stored: unknown): GameRecord<T> | null {
  if (!stored || typeof stored !== "object") return null;
  const s = stored as Partial<GameRecord<T>> & { targetName?: T };
  const target = s.target ?? s.targetName;
  if (target === undefined || target === null || target === "") return null;
  return {
    date: s.date,
    target,
    guesses: Array.isArray(s.guesses) ? s.guesses : [],
    gameOver: !!s.gameOver,
    won: !!s.won,
    bonusWon: !!s.bonusWon,
    bonusGuesses: Array.isArray(s.bonusGuesses) ? s.bonusGuesses : [],
  };
}

/**
 * Shared state for a guessing mode with a Daily Challenge and Unlimited Practice.
 * Progress for both is saved, and switching between them keeps each one's game.
 */
export function useDailyGame<T>(opts: DailyGameOptions<T>) {
  const { mode, pickDaily, pickRandom, isSameTarget, isPlayable, answerOf, updateStats } = opts;
  const maxGuesses = MAX_GUESSES[mode];

  const loadDaily = (stored: unknown): GameRecord<T> => {
    const today = pickDaily();
    const saved = readRecord<T>(stored);
    return saved && saved.date === todayKey() && isSameTarget(saved.target, today)
      ? saved
      : freshRecord(today, todayKey());
  };

  const [isDaily, setIsDaily] = useState(true);
  const [daily, setDaily] = useLocalStorage<GameRecord<T>>(opts.dailyKey, () => loadDaily(undefined), loadDaily);
  const [unlimited, setUnlimited] = useLocalStorage<GameRecord<T>>(
    opts.unlimitedKey,
    () => freshRecord(pickRandom()),
    stored => {
      const saved = readRecord<T>(stored);
      return saved && isPlayable(saved.target) ? saved : freshRecord(pickRandom());
    },
  );
  // Changing this key remounts the search input, clearing what was typed.
  const [inputKey, setInputKey] = useState(0);
  const resetInput = () => setInputKey(k => k + 1);

  const record = isDaily ? daily : unlimited;
  const setRecord = isDaily ? setDaily : setUnlimited;
  const guesses: Hero[] = heroesFromNames(record.guesses);
  const timeLeft = useCountdownToMidnight(isDaily && record.gameOver);

  const selectMode = (daily: boolean) => {
    audioSynth.playClick();
    // A new day may have started while the page was open.
    if (daily) setDaily(prev => loadDaily(prev));
    setIsDaily(daily);
    resetInput();
  };

  const startUnlimited = () => {
    setUnlimited(freshRecord(pickRandom()));
    resetInput();
  };

  const guessHero = (heroName: string) => {
    if (record.gameOver) return;
    const hero = findHero(heroName);
    if (!hero || record.guesses.includes(hero.name)) return;

    const newGuesses = [...record.guesses, hero.name];
    const won = hero.name.toLowerCase() === answerOf(record.target).toLowerCase();
    const gameOver = won || newGuesses.length >= maxGuesses;

    audioSynth.playClick();
    if (won) audioSynth.playSuccess();
    else if (gameOver) audioSynth.playFailure();
    if (gameOver) updateStats(mode, won, newGuesses.length);

    setRecord({
      ...record,
      ...(isDaily ? { date: todayKey() } : {}),
      guesses: newGuesses,
      gameOver,
      won,
    });
    resetInput();
  };

  /** One-shot bonus round (Splash skin, Ability keybind). */
  const guessBonus = (value: string, correct: boolean) => {
    if (record.bonusGuesses.length > 0) return;
    if (correct) audioSynth.playSuccess();
    else audioSynth.playFailure();
    setRecord({ ...record, bonusWon: correct, bonusGuesses: [value] });
  };

  return {
    isDaily,
    selectMode,
    target: record.target,
    guesses,
    gameOver: record.gameOver,
    won: record.won,
    bonusWon: record.bonusWon,
    bonusGuesses: record.bonusGuesses,
    maxGuesses,
    inputKey,
    timeLeft,
    guessHero,
    guessBonus,
    startUnlimited,
  };
}
