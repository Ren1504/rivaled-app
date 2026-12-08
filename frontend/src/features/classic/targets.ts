import { heroes } from "../../data/marvelRivalsData"
import { getDailySeed, mixSeed, pickIndex } from "../../lib/daily"

/** Today's hero name (same for every player on a given local date). */
export function getDailyClassicTarget(date?: Date): string {
  return heroes[pickIndex(mixSeed(getDailySeed(0, date)), heroes.length)].name;
}
