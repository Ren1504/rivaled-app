import { heroes } from "../data/marvelRivalsData"
import type { Hero } from "../data/marvelRivalsData"

export const heroByName: ReadonlyMap<string, Hero> = new Map(heroes.map(h => [h.name, h]));
const heroByLowerName: ReadonlyMap<string, Hero> = new Map(heroes.map(h => [h.name.toLowerCase(), h]));

export const heroNames: readonly string[] = heroes.map(h => h.name);

/** Case-insensitive lookup. */
export function findHero(name: string): Hero | undefined {
  return heroByLowerName.get(name.toLowerCase());
}

/**
 * Turns saved hero names back into heroes. Names that no longer exist
 * (renamed or removed heroes) are skipped instead of crashing the page.
 */
export function heroesFromNames(names: readonly string[]): Hero[] {
  const result: Hero[] = [];
  for (const name of names) {
    const hero = heroByName.get(name);
    if (hero) result.push(hero);
  }
  return result;
}

/** "Cloak & Dagger" -> "cloak-and-dagger", "Dr. Strange" -> "dr-strange" */
export function heroSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s*&\s*/g, "-and-")
    .replace(/\s+/g, "-")
    .replace(/[.']/g, "");
}

export function getHeroImage(name: string): string {
  return `/hero-icons/${heroSlug(name)}_avatar.webp`;
}

/** Local fallback avatar: the hero's initial on a dark tile (no network request). */
export function fallbackAvatar(name: string): string {
  const initial = (name[0] ?? "?").toUpperCase().replace(/[<>&"']/g, "");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">` +
    `<rect width="100" height="100" fill="#171b35"/>` +
    `<text x="50" y="50" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="48" font-weight="700" fill="#ffffff">${initial}</text>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
