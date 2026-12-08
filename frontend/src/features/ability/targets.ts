import { heroes } from "../../data/marvelRivalsData"
import { heroAbilitiesData } from "../../data/marvelRivalsAbilities"
import { getDailySeed, mixSeed, mixSeedSecondary, pickIndex, randomItem } from "../../lib/daily"

export interface AbilityTarget {
  heroName: string
  abilityName: string
  abilitySlug: string
  button: string
}

const FALLBACK_TARGET: AbilityTarget = {
  heroName: "Hulk",
  abilityName: "Radioactive Lockdown",
  abilitySlug: "radioactive-lockdown",
  button: "E",
};

export const abilitiesOf = (heroName: string) => heroAbilitiesData[heroName.toUpperCase()] ?? [];

/** Today's hero and ability (same for every player on a given local date). */
export function getDailyAbilityTarget(date?: Date): AbilityTarget {
  const seed = getDailySeed(0x5a6b7c8d, date);
  const hero = heroes[pickIndex(mixSeed(seed), heroes.length)];
  const abilities = abilitiesOf(hero.name);
  if (abilities.length === 0) return FALLBACK_TARGET;

  const ability = abilities[pickIndex(mixSeedSecondary(seed), abilities.length)];
  return { heroName: hero.name, abilityName: ability.name, abilitySlug: ability.slug, button: ability.button };
}

const heroesWithAbilities = heroes.filter(h => abilitiesOf(h.name).length > 0);

export function getUnlimitedAbilityTarget(): AbilityTarget {
  if (heroesWithAbilities.length === 0) return FALLBACK_TARGET;
  const hero = randomItem(heroesWithAbilities);
  const ability = randomItem(abilitiesOf(hero.name));
  return { heroName: hero.name, abilityName: ability.name, abilitySlug: ability.slug, button: ability.button };
}
