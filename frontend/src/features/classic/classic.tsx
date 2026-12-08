import * as React from "react"
import { heroes } from "../../data/marvelRivalsData"
import type { Hero } from "../../data/marvelRivalsData"
import { useDailyGame } from "../../hooks/useDailyGame"
import { randomItem } from "../../lib/daily"
import { getDailyClassicTarget } from "./targets"
import { heroByName } from "../../lib/heroes"
import type { UpdateStats } from "../../lib/stats"
import {
  GuessProgress,
  HeroAvatar,
  HeroGuessInput,
  ModeHeader,
  ModeToggle,
  NextDailyBanner,
  PlayAgainButton,
  RoleIcon,
} from "../../components/shared/game-ui"
import { StarIcon, ShieldIcon } from "../../components/shared/icons"

const ArrowUpIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <line x1="12" y1="19" x2="12" y2="5" />
    <polyline points="5 12 12 5 19 12" />
  </svg>
);

const ArrowDownIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <polyline points="19 12 12 19 5 12" />
  </svg>
);

const MATCH = "bg-[#10b981] border-[#10b981]/50 text-white animate-pulse-subtle";
const NEAR = "bg-amber-500 border-amber-500/50 text-white";
const MISS = "bg-[#1e293b] border-white/10 text-white/80";

/** Extracts the numeric year from values like 2016 or "1963 (Tales of Suspense #39)". */
function parseYear(val: number | string | null | undefined): number | null {
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const match = val.match(/\d+/);
    return match ? parseInt(match[0], 10) : null;
  }
  return null;
}

function cellColor<V>(guessValue: V, targetValue: V): string {
  return guessValue === targetValue ? MATCH : MISS;
}

/** Green for the same year, orange within 10 years. */
function yearColor(guessValue: number | string | null, targetValue: number | string | null): string {
  if (guessValue === targetValue) return MATCH;
  const g = parseYear(guessValue);
  const t = parseYear(targetValue);
  if (g === null || t === null) return MISS;
  if (g === t) return MATCH;
  return Math.abs(g - t) <= 10 ? NEAR : MISS;
}

/** Green for the same set, orange for any overlap. */
function affiliationsColor(guessAffs: string[], targetAffs: string[]): string {
  if (guessAffs.length === 0 || targetAffs.length === 0) return MISS;
  const sortedGuess = [...guessAffs].sort();
  const sortedTarget = [...targetAffs].sort();
  if (sortedGuess.length === sortedTarget.length && sortedGuess.every((a, i) => a === sortedTarget[i])) return MATCH;
  return guessAffs.some(a => targetAffs.includes(a)) ? NEAR : MISS;
}

function YearArrow({ guess, target }: { guess: number | string | null; target: number | string | null }) {
  const g = parseYear(guess);
  const t = parseYear(target);
  if (g === null || t === null || g === t) return null;
  return t > g
    ? <ArrowUpIcon className="inline size-6 text-white animate-bounce-subtle ml-1" />
    : <ArrowDownIcon className="inline size-6 text-white animate-bounce-subtle ml-1" />;
}

function ClueMilestone({ unlocked, triesLeft, icon, label, children }: {
  unlocked: boolean
  triesLeft: number
  icon: React.ReactNode
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center text-center flex-1">
      <div className={`w-16 h-16 rounded-full border-2 flex items-center justify-center transition-all duration-500 ${unlocked
        ? "bg-rivals-gold/20 border-rivals-gold text-rivals-gold shadow-[0_0_12px_rgba(212,175,55,0.3)] animate-pulse-subtle"
        : "bg-[#0c0f24] border-white/10 text-white/20"
        }`}>
        {icon}
      </div>
      <span className="text-sm font-extrabold text-white mt-2.5">{label}</span>
      <span className="text-xs font-bold text-muted-foreground mt-1.5 min-h-[18px] flex items-center justify-center">
        {unlocked ? children : `In ${triesLeft} ${triesLeft === 1 ? "try" : "tries"}`}
      </span>
    </div>
  );
}

const DIFFICULTY_CLUE_AT = 4;
const ROLE_CLUE_AT = 6;

export function ClassicGame({ updateStats }: { updateStats: UpdateStats }) {
  const game = useDailyGame<string>({
    mode: "classic",
    dailyKey: "rivaled_daily_state",
    unlimitedKey: "rivaled_unlimited_state",
    pickDaily: () => getDailyClassicTarget(),
    pickRandom: () => randomItem(heroes).name,
    isSameTarget: (saved, today) => saved === today,
    isPlayable: saved => heroByName.has(saved),
    answerOf: name => name,
    updateStats,
  });
  const { isDaily, guesses, gameOver, won, maxGuesses } = game;
  const targetHero: Hero = heroByName.get(game.target) ?? heroes[0];

  const showDifficulty = guesses.length >= DIFFICULTY_CLUE_AT;
  const showRole = guesses.length >= ROLE_CLUE_AT;

  return (
    <div className="flex flex-col items-center w-full max-w-5xl mx-auto px-4 py-6">
      <ModeToggle isDaily={isDaily} onSelect={game.selectMode} />

      <ModeHeader title="Classic Mode">
        Guess the secret Marvel Rivals Hero. The cells will change color to show how close your guess was to the target hero.
      </ModeHeader>

      {!gameOver ? (
        <div className="w-full max-w-lg flex flex-col items-center mb-10 z-30">
          <GuessProgress count={guesses.length} max={maxGuesses} label="Guesses Made" barClassName="w-32" />

          <div className="w-full mb-6">
            <HeroGuessInput
              inputKey={game.inputKey}
              guesses={guesses}
              onGuess={game.guessHero}
              onReset={!isDaily && guesses.length > 0 ? game.startUnlimited : undefined}
              showRole
            />
          </div>

          {/* Clue milestones */}
          <div className="w-full bg-[#111632]/85 border border-white/5 rounded-xs p-5 text-center shadow-2xl backdrop-blur-md">
            <h4 className="text-xs font-black uppercase text-gold-gradient tracking-widest mb-4">
              Clue Milestones
            </h4>
            <div className="flex justify-around items-start gap-4">
              <ClueMilestone
                unlocked={showDifficulty}
                triesLeft={DIFFICULTY_CLUE_AT - guesses.length}
                icon={<StarIcon className="size-8" />}
                label="Difficulty"
              >
                <div className="flex items-center justify-center gap-0.5 mt-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <StarIcon
                      key={i}
                      className={`size-4 ${i < targetHero.difficulty ? "text-rivals-gold" : "text-white/10"}`}
                      fill={i < targetHero.difficulty ? "currentColor" : "none"}
                    />
                  ))}
                </div>
              </ClueMilestone>
              <ClueMilestone
                unlocked={showRole}
                triesLeft={ROLE_CLUE_AT - guesses.length}
                icon={showRole
                  ? <RoleIcon role={targetHero.role} className="size-8 object-contain" fallback={<ShieldIcon className="size-8" />} />
                  : <ShieldIcon className="size-8" />}
                label="Role Clue"
              >
                <span className="text-rivals-gold font-extrabold">{targetHero.role}</span>
              </ClueMilestone>
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-md flex flex-col items-center bg-[#0e1227]/90 border border-gold-500/20 rounded-xs p-6 mb-8 text-center animate-in fade-in-50 duration-500">
          {won ? (
            <>
              <p className="text-sm font-bold text-rivals-gold uppercase tracking-widest mb-1">Victory!</p>
              <h3 className="text-3xl font-black text-white uppercase tracking-wider">You Got It!</h3>
              <p className="text-sm text-muted-foreground mt-2">
                The target hero was <span className="text-white font-bold">{targetHero.name}</span>!
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-rivals-crimson uppercase tracking-widest mb-1">Defeat</p>
              <h3 className="text-3xl font-black text-white uppercase tracking-wider">Out of Guesses</h3>
              <p className="text-sm text-muted-foreground mt-2">
                The target hero was <span className="text-white font-bold">{targetHero.name}</span>.
              </p>
            </>
          )}

          <div className="mt-5 flex gap-4">
            <HeroAvatar name={targetHero.name} className="w-28 h-28 rounded-xs border-2 border-rivals-gold shadow-lg object-cover" />
          </div>

          {!isDaily && <PlayAgainButton onClick={game.startUnlimited} />}
        </div>
      )}

      {isDaily && gameOver && <NextDailyBanner timeLeft={game.timeLeft} compact />}

      {/* Guess grid */}
      {guesses.length > 0 && (
        <div className="w-full overflow-x-auto pb-4 no-scrollbar">
          <div className="min-w-[720px] flex flex-col gap-2.5">
            <div className="grid grid-cols-6 gap-2 px-1 text-center font-black text-base tracking-wider uppercase text-muted-foreground">
              <div>Hero</div>
              <div>Attack Type</div>
              <div>Has Passive</div>
              <div>MCU Debut</div>
              <div>Comic Debut</div>
              <div>Affiliations</div>
            </div>

            {guesses.map(guess => (
              <GuessRow key={guess.name} guess={guess} target={targetHero} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const CELL = "flex flex-col items-center justify-center p-2 rounded-xs border text-center h-28 duration-500 animate-card-reveal";

function GuessRow({ guess, target }: { guess: Hero; target: Hero }) {
  const comicMatch = guess.comicDebutYear.match(/^(\d+)\s*\((.+)\)$/);
  return (
    <div className="grid grid-cols-6 gap-2">
      <div
        className="flex flex-col items-center justify-center p-1.5 overflow-hidden rounded-xs border border-white/5 bg-[#171b35]/40 text-center h-28 duration-500 animate-card-reveal"
        style={{ animationDelay: "0ms" }}
      >
        <HeroAvatar name={guess.name} className="w-20 h-20 object-cover rounded-xs border border-white/10 mb-1" />
        <span className="text-xs font-black truncate w-full text-white leading-none">{guess.name}</span>
      </div>

      <div className={`${CELL} ${cellColor(guess.primaryAttack, target.primaryAttack)}`} style={{ animationDelay: "150ms" }}>
        <span className="text-lg font-black">{guess.primaryAttack}</span>
      </div>

      <div className={`${CELL} ${cellColor(guess.hasPassive, target.hasPassive)}`} style={{ animationDelay: "300ms" }}>
        <span className="text-lg font-black">{guess.hasPassive ? "Yes" : "No"}</span>
      </div>

      <div className={`${CELL} ${yearColor(guess.mcuDebutYear, target.mcuDebutYear)}`} style={{ animationDelay: "450ms" }}>
        <span className="text-lg font-black">
          {guess.mcuDebutYear ?? "N/A"}
          <YearArrow guess={guess.mcuDebutYear} target={target.mcuDebutYear} />
        </span>
      </div>

      <div className={`${CELL} ${yearColor(guess.comicDebutYear, target.comicDebutYear)}`} style={{ animationDelay: "600ms" }}>
        {comicMatch ? (
          <div className="flex flex-col items-center justify-center">
            <span className="text-lg font-black leading-none flex items-center justify-center">
              {comicMatch[1]}
              <YearArrow guess={guess.comicDebutYear} target={target.comicDebutYear} />
            </span>
            <span className="text-xs font-bold text-white/90 mt-1.5 leading-tight max-w-[115px] uppercase tracking-wider line-clamp-2">
              {comicMatch[2]}
            </span>
          </div>
        ) : (
          <span className="text-lg font-black">
            {guess.comicDebutYear}
            <YearArrow guess={guess.comicDebutYear} target={target.comicDebutYear} />
          </span>
        )}
      </div>

      <div
        className={`${CELL} overflow-y-auto no-scrollbar ${affiliationsColor(guess.affiliations, target.affiliations)}`}
        style={{ animationDelay: "750ms" }}
      >
        <span className="text-xs font-black leading-tight uppercase tracking-wider">
          {guess.affiliations.length > 0 ? guess.affiliations.join(", ") : "None"}
        </span>
      </div>
    </div>
  );
}
