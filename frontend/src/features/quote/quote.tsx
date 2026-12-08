import { heroQuotes } from "../../data/marvelRivalsQuotes"
import type { HeroQuote } from "../../data/marvelRivalsQuotes"
import { useDailyGame } from "../../hooks/useDailyGame"
import { randomItem } from "../../lib/daily"
import { getDailyQuoteTarget, knownQuotes } from "./targets"
import type { UpdateStats } from "../../lib/stats"
import {
  GuessHistory,
  GuessProgress,
  HeroAvatar,
  HeroGuessInput,
  ModeHeader,
  ModeToggle,
  NextDailyBanner,
  PlayAgainButton,
} from "../../components/shared/game-ui"
import { HelpIcon } from "../../components/shared/icons"

const CLUE_AT = 3;

export function QuoteGame({ updateStats }: { updateStats: UpdateStats }) {
  const game = useDailyGame<HeroQuote>({
    mode: "quote",
    dailyKey: "rivaled_quote_daily_state",
    unlimitedKey: "rivaled_quote_unlimited_state",
    pickDaily: () => getDailyQuoteTarget(),
    pickRandom: () => randomItem(heroQuotes),
    isSameTarget: (saved, today) => saved.quote === today.quote,
    isPlayable: saved => knownQuotes.has(saved.quote),
    answerOf: q => q.character,
    updateStats,
  });
  const { isDaily, target, guesses, gameOver, won, maxGuesses } = game;
  const showPartnerClue = guesses.length >= CLUE_AT && !won;

  return (
    <div className="flex flex-col items-center w-full max-w-5xl mx-auto px-4 py-6">
      <ModeToggle isDaily={isDaily} onSelect={game.selectMode} />

      <ModeHeader title="Quote Mode" className="mb-8">
        Identify the hero by their in-game chatter or character interaction quotes. Max of {maxGuesses} attempts.
      </ModeHeader>

      {/* Quote card */}
      <div className="w-full max-w-2xl bg-[#0e1227]/90 border border-white/5 shadow-2xl rounded-xs p-6 md:p-8 text-center relative mb-8 flex flex-col items-center justify-center min-h-[160px] animate-in fade-in duration-300">
        <div className="absolute -top-3 left-6 bg-[#161a35] border border-white/10 text-rivals-gold text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-xs">
          Quote Clue
        </div>

        <span className="absolute top-4 left-6 text-7xl font-serif text-white/5 select-none pointer-events-none">“</span>

        <p className="text-lg md:text-xl font-bold italic text-white/95 leading-relaxed z-10 max-w-xl">
          "{target.quote}"
        </p>

        <span className="absolute bottom-1 right-12 text-7xl font-serif text-white/5 select-none pointer-events-none">”</span>

        <div className="mt-5 text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-rivals-gold" />
          Type: <strong className="text-white font-extrabold">{target.type}</strong>
        </div>
      </div>

      {showPartnerClue && (
        <div className="w-full max-w-lg flex flex-col gap-3 mb-6 animate-in zoom-in-95 duration-300">
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xs p-4 text-center">
            <p className="text-xs font-bold text-amber-400 uppercase tracking-widest flex items-center justify-center gap-2">
              <HelpIcon className="size-4 animate-bounce-subtle" />
              Hint: Context Partner / Trigger
            </p>
            <p className="text-sm font-black text-white mt-1.5 uppercase tracking-wide">
              {target.type === "interaction" ? "Interaction Partner" : "Trigger Condition"}:{" "}
              <strong className="text-rivals-gold font-black">{target.clue}</strong>
            </p>
          </div>
        </div>
      )}

      {!gameOver ? (
        <div className="w-full max-w-lg flex flex-col items-center mb-10 z-30">
          <GuessProgress count={guesses.length} max={maxGuesses} />
          <HeroGuessInput
            inputKey={game.inputKey}
            guesses={guesses}
            onGuess={game.guessHero}
            onReset={!isDaily && guesses.length > 0 ? game.startUnlimited : undefined}
          />
        </div>
      ) : (
        <div className="w-full max-w-lg flex flex-col items-center bg-[#0e1227]/90 border border-gold-500/20 rounded-xs p-6 mb-8 text-center animate-in fade-in-50 duration-500">
          {won ? (
            <>
              <p className="text-sm font-bold text-rivals-gold uppercase tracking-widest mb-1">Victory!</p>
              <h3 className="text-3xl font-black text-white uppercase tracking-wider">Correct Hero!</h3>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-rivals-crimson uppercase tracking-widest mb-1">Defeat</p>
              <h3 className="text-3xl font-black text-white uppercase tracking-wider">Out of Guesses</h3>
            </>
          )}
          <p className="text-sm text-muted-foreground mt-2 mb-4">
            The target hero was <span className="text-white font-bold">{target.character}</span>.
          </p>

          <div className="mb-4">
            <HeroAvatar name={target.character} className="w-24 h-24 rounded-xs border-2 border-rivals-gold shadow-lg object-cover" />
          </div>

          <p className="text-xs text-muted-foreground max-w-xs mt-2 italic">
            {target.type === "interaction" ? "Trigger: Spoken to" : "Trigger Condition:"}{" "}
            <strong className="text-white">{target.clue}</strong>
          </p>

          {!isDaily && <PlayAgainButton onClick={game.startUnlimited} />}
        </div>
      )}

      {isDaily && gameOver && <NextDailyBanner timeLeft={game.timeLeft} />}

      <GuessHistory guesses={guesses} answer={target.character} />
    </div>
  );
}
