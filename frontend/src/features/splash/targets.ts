import { heroSplashData } from "../../data/splashData"
import { getDailySeed, mixSeed, mixSeedSecondary, pickIndex, randomItem } from "../../lib/daily"

interface FocalPoint {
  x: number
  y: number
}

export interface SplashTarget {
  heroName: string
  skinFilename: string // e.g. "Queen In Black.png"
  focalPoint: FocalPoint
}

const splashHeroNames = Object.keys(heroSplashData);
/*
 * Splash entries are either a file name inside the hero's folder ("King Thor.png", uploaded through the
 * ImageKit dashboard) or, for skins uploaded by scripts/update_skins.js, a path relative to
 * mvp_last_frames ("Black_Cat/Fatal_Weaver.png"), because the ImageKit upload API does not allow spaces.
 */
const SPLASH_CDN = "https://ik.imagekit.io/veiuag1gp/mvp_last_frames";

/** "Black_Cat/Fatal_Weaver.png" -> "Fatal Weaver", "King Thor.png" -> "King Thor" */
export function skinDisplayName(entry: string): string {
  const file = entry.slice(entry.lastIndexOf("/") + 1);
  return file.replace(/\.(png|webp)$/i, "").replace(/_/g, " ");
}

export function splashImageUrl(heroName: string, entry: string): string {
  const path = entry.includes("/") ? entry : `${heroName.replace(/&/g, "and")}/${entry}`;
  return `${SPLASH_CDN}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** Today's hero, skin and zoom point (same for every player on a given local date). */
export function getDailySplashTarget(date?: Date): SplashTarget {
  const seed = getDailySeed(0x1f2e3d4c, date);

  const heroName = splashHeroNames[pickIndex(mixSeed(seed), splashHeroNames.length)];
  const skins = heroSplashData[heroName];
  const skinFilename = skins[pickIndex(mixSeedSecondary(seed), skins.length)];

  // Focal point between 20% and 80% so the zoom never sits on an edge.
  let seed3 = seed ^ 0xaaaaaaaa;
  seed3 = seed3 ^ (seed3 >> 16);
  seed3 = Math.imul(seed3, 0x7febca6b);

  let seed4 = seed ^ 0xf0f0f0f0;
  seed4 = seed4 ^ (seed4 >> 16);
  seed4 = Math.imul(seed4, 0x4fbc2a35);

  return {
    heroName,
    skinFilename,
    focalPoint: { x: 20 + pickIndex(seed3, 61), y: 20 + pickIndex(seed4, 61) },
  };
}

export function getUnlimitedSplashTarget(): SplashTarget {
  const heroName = randomItem(splashHeroNames);
  return {
    heroName,
    skinFilename: randomItem(heroSplashData[heroName]),
    focalPoint: { x: 20 + Math.floor(Math.random() * 61), y: 20 + Math.floor(Math.random() * 61) },
  };
}
