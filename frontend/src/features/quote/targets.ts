import { heroQuotes } from "../../data/marvelRivalsQuotes"
import type { HeroQuote } from "../../data/marvelRivalsQuotes"
import { getDailySeed, mixSeed, pickIndex } from "../../lib/daily"

/** Today's quote (same for every player on a given local date). */
export function getDailyQuoteTarget(date?: Date): HeroQuote {
  return heroQuotes[pickIndex(mixSeed(getDailySeed(0x7b8c9d0e, date)), heroQuotes.length)];
}

export const knownQuotes = new Set(heroQuotes.map(q => q.quote));
