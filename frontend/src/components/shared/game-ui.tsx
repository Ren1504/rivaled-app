// UI pieces shared by every guessing mode.
import * as React from "react"
import type { Hero, Role } from "../../data/marvelRivalsData"
import { fallbackAvatar, getHeroImage, heroByName, heroNames } from "../../lib/heroes"
import { Button } from "../ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "../ui/combobox"
import { RefreshIcon, SparklesIcon } from "./icons"

/* ---------- Hero images ---------- */

type ImgProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src" | "alt">;

export function HeroAvatar({ name, ...props }: { name: string } & ImgProps) {
  return (
    <img
      src={getHeroImage(name)}
      alt={name}
      onError={e => {
        const img = e.currentTarget;
        img.onerror = null;
        img.src = fallbackAvatar(name);
      }}
      {...props}
    />
  );
}

const ROLE_ICONS: Partial<Record<Role, string>> = {
  Vanguard: "/vanguard.png",
  Duelist: "/duelist.png",
  Strategist: "/strategist.png",
};

/** Role icon image, or `fallback` when the role has none. */
export function RoleIcon({ role, className, fallback = null }: { role: Role; className?: string; fallback?: React.ReactNode }) {
  const src = ROLE_ICONS[role];
  return src ? <img src={src} alt={role} className={className} /> : <>{fallback}</>;
}

/* ---------- Page chrome ---------- */

export function ModeToggle({ isDaily, onSelect }: { isDaily: boolean; onSelect: (daily: boolean) => void }) {
  const tab = (active: boolean) =>
    `px-5 py-1.5 rounded-xs text-sm font-bold tracking-wider uppercase cursor-pointer ${active
      ? "bg-rivals-gold text-rivals-obsidian shadow-lg"
      : "text-muted-foreground hover:text-white"
    }`;
  return (
    <div className="flex bg-[#111632] border border-white/5 rounded-xs p-1 mb-8 shadow-inner">
      <button onClick={() => onSelect(true)} className={tab(isDaily)}>Daily Challenge</button>
      <button onClick={() => onSelect(false)} className={tab(!isDaily)}>Unlimited Practice</button>
    </div>
  );
}

export function ModeHeader({ title, children, className = "mb-6" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`text-center ${className}`}>
      <h2 className="text-2xl font-black uppercase text-gold-gradient tracking-widest flex items-center justify-center gap-2">
        <SparklesIcon className="size-6 text-rivals-gold animate-pulse" />
        {title}
        <SparklesIcon className="size-6 text-rivals-gold animate-pulse" />
      </h2>
      <p className="text-xs text-muted-foreground mt-1.5 max-w-md mx-auto">{children}</p>
    </div>
  );
}

export function GuessProgress({ count, max, label = "Guesses", barClassName = "w-40" }: {
  count: number
  max: number
  label?: string
  barClassName?: string
}) {
  return (
    <div className="w-full flex justify-between items-center mb-3 text-xs font-bold text-white/50 uppercase tracking-widest">
      <span>{label}: {count} / {max}</span>
      <div className={`${barClassName} h-1.5 bg-[#111632] border border-white/5 rounded-full overflow-hidden`}>
        <div className="h-full bg-rivals-gold transition-all duration-300" style={{ width: `${(count / max) * 100}%` }} />
      </div>
    </div>
  );
}

/* ---------- Hero search ---------- */

interface HeroGuessInputProps {
  /** Changing this clears the input. */
  inputKey: number
  guesses: Hero[]
  onGuess: (heroName: string) => void
  /** Shown next to the input when set (practice mode with guesses made). */
  onReset?: () => void
  showRole?: boolean
}

export function HeroGuessInput({ inputKey, guesses, onGuess, onReset, showRole = false }: HeroGuessInputProps) {
  const options = React.useMemo(() => {
    const guessed = new Set(guesses.map(g => g.name));
    return heroNames.filter(name => !guessed.has(name));
  }, [guesses]);

  return (
    <div className="w-full flex items-center gap-3">
      <div className="flex-1">
        <Combobox key={inputKey} items={options}>
          <ComboboxInput
            placeholder="Type hero name..."
            className="font-ui font-medium h-14 w-full rounded-xs border border-rivals-gold/20 bg-[#0e1227] text-white text-xl px-5 focus-visible:border-rivals-gold focus-visible:ring-1 focus-visible:ring-rivals-gold"
          />
          <ComboboxContent className="mt-1 max-h-[380px] overflow-hidden rounded-xs border border-white/10 bg-[#0e1227] shadow-2xl backdrop-blur-md">
            <ComboboxEmpty className="p-3 text-sm text-gray-400 text-center">
              No hero matches search.
            </ComboboxEmpty>
            <ComboboxList className="max-h-[360px] overflow-y-auto">
              {(item: string) => {
                const role = heroByName.get(item)?.role;
                return (
                  <ComboboxItem
                    key={item}
                    value={item}
                    className="flex items-center justify-between px-5 py-4 hover:bg-white/5 cursor-pointer transition-colors border-b border-white/[0.03]"
                    onClick={() => onGuess(item)}
                  >
                    <div className="flex items-center gap-3">
                      <HeroAvatar
                        name={item}
                        loading="lazy"
                        decoding="async"
                        className="w-12 h-12 rounded-xs border border-white/10 object-cover"
                      />
                      <span className="text-white text-lg font-bold tracking-wide">{item}</span>
                    </div>
                    {showRole && role && (
                      <span className="flex items-center gap-1.5 text-xs font-bold text-white bg-white/10 px-3 py-1 rounded-xs uppercase tracking-wider">
                        <RoleIcon role={role} className="size-4 object-contain inline" />
                        {role}
                      </span>
                    )}
                  </ComboboxItem>
                );
              }}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>

      {onReset && (
        <Button
          onClick={() => {
            if (confirm("Reset practice session and start a new game?")) onReset();
          }}
          variant="outline"
          className="border-rivals-crimson/30 hover:border-rivals-crimson text-rivals-crimson hover:bg-rivals-crimson/10 rounded-xs h-14 w-14 p-0 flex items-center justify-center cursor-pointer shadow-lg"
          title="Reset Practice Session"
        >
          <RefreshIcon className="size-5" />
        </Button>
      )}
    </div>
  );
}

/* ---------- End of game ---------- */

export function PlayAgainButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      onClick={onClick}
      variant="outline"
      className="mt-6 border-rivals-gold text-rivals-gold hover:bg-rivals-gold hover:text-rivals-obsidian rounded-xs cursor-pointer h-11 px-6 text-sm"
    >
      <RefreshIcon className="mr-2 size-4" />
      Play Again
    </Button>
  );
}

export function NextDailyBanner({ timeLeft, compact = false }: { timeLeft: string; compact?: boolean }) {
  if (compact) {
    return (
      <div className="text-center mb-8 bg-gradient-to-r from-rivals-gold/5 via-rivals-gold/10 to-rivals-gold/5 border border-rivals-gold/20 rounded-xs py-3.5 px-6 max-w-md w-full animate-in fade-in-50 duration-500">
        <p className="text-xs font-bold uppercase tracking-widest text-white/70 flex items-center justify-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-rivals-gold animate-pulse" />
          The next daily challenge will be on
          <span className="text-rivals-gold font-mono font-black text-sm tracking-normal">{timeLeft}</span>
        </p>
      </div>
    );
  }
  return (
    <div className="text-center mb-8 bg-gradient-to-r from-rivals-gold/5 via-rivals-gold/10 to-rivals-gold/5 border border-rivals-gold/20 rounded-xs py-4 sm:py-5 px-6 sm:px-8 max-w-lg w-full animate-in fade-in-50 duration-500">
      <p className="text-[11px] sm:text-xs md:text-sm font-bold uppercase tracking-widest text-white/70 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3">
        <span className="flex items-center gap-1.5 sm:gap-2">
          <span className="inline-block w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-rivals-gold animate-pulse" />
          The next daily challenge will be on
        </span>
        <span className="text-rivals-gold font-mono font-black text-base sm:text-xl md:text-2xl tracking-wide">{timeLeft}</span>
      </p>
    </div>
  );
}

/** Correct / Incorrect list used by Splash, Ability and Quote modes. */
export function GuessHistory({ guesses, answer }: { guesses: Hero[]; answer: string }) {
  if (guesses.length === 0) return null;
  return (
    <div className="w-full max-w-lg flex flex-col gap-2">
      <div className="text-xs font-black uppercase text-muted-foreground tracking-widest mb-1 px-1">
        Guess History
      </div>
      {guesses.map((guess, idx) => {
        const isTarget = guess.name.toLowerCase() === answer.toLowerCase();
        return (
          <div
            key={guess.name}
            className={`flex items-center justify-between border rounded-xs p-3 animate-in fade-in-50 duration-300 ${isTarget
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
              : "bg-rivals-crimson/10 border-rivals-crimson/25 text-rivals-crimson"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold opacity-60 w-5">#{idx + 1}</span>
              <HeroAvatar name={guess.name} className="w-10 h-10 rounded-xs border border-white/10 object-cover" />
              <span className="font-bold text-white text-base tracking-wide">{guess.name}</span>
            </div>
            <span className="text-xs font-black uppercase tracking-widest px-3 py-1 rounded-xs bg-white/5 border border-white/10">
              {isTarget ? "Correct" : "Incorrect"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
