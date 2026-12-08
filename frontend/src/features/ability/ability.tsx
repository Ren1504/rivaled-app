import * as React from "react"
import { useDailyGame } from "../../hooks/useDailyGame"
import { abilitiesOf, getDailyAbilityTarget, getUnlimitedAbilityTarget } from "./targets"
import type { AbilityTarget } from "./targets"
import { heroSlug } from "../../lib/heroes"
import type { UpdateStats } from "../../lib/stats"
import {
  GuessHistory,
  GuessProgress,
  HeroGuessInput,
  ModeHeader,
  ModeToggle,
  NextDailyBanner,
  PlayAgainButton,
} from "../../components/shared/game-ui"
import { StarIcon } from "../../components/shared/icons"

const STANDARD_KEYBINDS = ["Left Click", "Right Click", "Q", "E", "SHIFT", "F", "Space", "Passive"];

const MOUSE_ICONS: Record<string, string> = {
  "left click": "https://www.marvelrivals.com/pc/gw/20241128194803/img/sbzj_5901af42.png",
  "right click": "https://www.marvelrivals.com/pc/gw/20241128194803/img/sbyj_ec1b2d5e.png",
};

const HINT_AT = 6;

export function AbilityGame({ updateStats }: { updateStats: UpdateStats }) {
  const game = useDailyGame<AbilityTarget>({
    mode: "ability",
    dailyKey: "rivaled_ability_daily_state",
    unlimitedKey: "rivaled_ability_unlimited_state",
    pickDaily: () => getDailyAbilityTarget(),
    pickRandom: getUnlimitedAbilityTarget,
    isSameTarget: (saved, today) => saved.abilityName === today.abilityName,
    isPlayable: saved => abilitiesOf(saved.heroName).length > 0,
    answerOf: t => t.heroName,
    updateStats,
  });
  const { isDaily, target, guesses, gameOver, won, bonusGuesses, bonusWon, maxGuesses } = game;

  // Keybind choices, making sure the right answer is among them
  const keybinds = React.useMemo(() => {
    const list = [...STANDARD_KEYBINDS];
    if (!list.some(b => b.toLowerCase() === target.button.toLowerCase())) list.push(target.button);
    return list;
  }, [target.button]);

  const bonusDone = bonusGuesses.length > 0;
  const showHint = guesses.length >= HINT_AT && !won;
  const iconUrl = `https://ik.imagekit.io/veiuag1gp/ability_images/${heroSlug(target.heroName)}/${target.abilitySlug}.png`;

  return (
    <div className="flex flex-col items-center w-full max-w-5xl mx-auto px-4 py-6">
      <ModeToggle isDaily={isDaily} onSelect={game.selectMode} />

      <ModeHeader title="Ability Mode">
        Guess the hero associated with this ability icon. Max of {maxGuesses} tries. The name of the ability is revealed as a hint after {HINT_AT} wrong guesses.
      </ModeHeader>

      {/* Ability icon clue */}
      <div className="relative w-40 h-40 overflow-hidden rounded-xs border-2 border-rivals-gold/25 bg-white shadow-2xl mb-8 flex flex-col items-center justify-center p-3 animate-in fade-in duration-300">
        <div
          className="w-24 h-24 bg-contain bg-no-repeat bg-center transition-all hover:scale-105 duration-300 filter drop-shadow-[0_0_8px_rgba(0,0,0,0.15)]"
          style={{ backgroundImage: `url("${iconUrl}")` }}
        />

        {/* Transparent overlay that blocks drag, text selection, and right clicks */}
        <div
          className="absolute inset-0 z-10 w-full h-full select-none"
          onContextMenu={e => e.preventDefault()}
          draggable={false}
        />

        <div className="absolute top-2 right-2 bg-black/45 text-white/90 text-[10px] px-1.5 py-0.5 rounded-xs font-bold uppercase tracking-wider z-20">
          Clue
        </div>
      </div>

      {showHint && (
        <div className="w-full max-w-lg bg-amber-500/10 border border-amber-500/30 rounded-xs p-4 mb-6 text-center animate-in zoom-in-95 duration-300">
          <p className="text-xs font-bold text-amber-400 uppercase tracking-widest flex items-center justify-center gap-2">
            <StarIcon className="size-4 animate-spin-slow" />
            Rivaled Hint: Ability Name Revealed
            <StarIcon className="size-4 animate-spin-slow" />
          </p>
          <p className="text-sm font-black text-white mt-1.5 uppercase tracking-wide">
            "{target.abilityName}"
          </p>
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
              <p className="text-sm text-muted-foreground mt-2 mb-4">
                The target hero was <span className="text-white font-bold">{target.heroName}</span>, and the ability was <strong className="text-white font-extrabold">"{target.abilityName}"</strong>.
              </p>

              {/* Bonus round: guess the keybind */}
              <div className="w-full border-t border-white/5 pt-6 mt-4 text-center">
                <h4 className="text-md font-extrabold text-white uppercase tracking-wider mb-2 flex items-center justify-center gap-1.5">
                  <StarIcon className="size-4 text-rivals-gold animate-bounce-subtle" />
                  Bonus Round: Guess the Keybind/Button!
                  <StarIcon className="size-4 text-rivals-gold animate-bounce-subtle" />
                </h4>

                {bonusDone ? (
                  bonusWon ? (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xs p-3 mt-3 mb-1 animate-in zoom-in-95 duration-300">
                      <p className="text-sm font-black text-emerald-400 uppercase tracking-widest">Bonus Completed!</p>
                    </div>
                  ) : (
                    <div className="bg-rivals-crimson/10 border border-rivals-crimson/25 rounded-xs p-3 mt-3 mb-1 animate-in zoom-in-95 duration-300">
                      <p className="text-sm font-black text-rivals-crimson uppercase tracking-widest">Bonus Failed!</p>
                    </div>
                  )
                ) : (
                  <p className="text-xs text-muted-foreground mb-1">
                    Select which control button triggers this ability (You only have 1 chance!):
                  </p>
                )}

                <div className="w-full flex flex-col items-center mt-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
                    {keybinds.map(btn => {
                      const isCorrect = btn.toLowerCase() === target.button.toLowerCase();
                      const isGuessed = bonusGuesses.some(g => g.toLowerCase() === btn.toLowerCase());
                      const mouseIcon = MOUSE_ICONS[btn.toLowerCase()];

                      const btnClass = !bonusDone
                        ? "bg-[#111632] border-white/10 hover:border-rivals-gold text-white hover:bg-white/5 cursor-pointer"
                        : isCorrect
                          ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 cursor-not-allowed"
                          : isGuessed
                            ? "bg-rivals-crimson/20 border-rivals-crimson text-rivals-crimson line-through cursor-not-allowed"
                            : "bg-[#111632]/50 border-white/5 text-white/30 opacity-30 cursor-not-allowed";

                      return (
                        <button
                          key={btn}
                          disabled={bonusDone}
                          onClick={() => game.guessBonus(btn, isCorrect)}
                          className={`py-3 px-2 rounded-xs border text-xs font-black tracking-wider uppercase transition-all duration-200 shadow-md flex items-center justify-center gap-2 ${btnClass}`}
                        >
                          {mouseIcon ? (
                            <img
                              src={mouseIcon}
                              alt={btn}
                              className={`h-6 object-contain transition-all ${bonusDone ? (isCorrect ? "brightness-125" : "opacity-25 grayscale") : ""}`}
                            />
                          ) : (
                            btn
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-rivals-crimson uppercase tracking-widest mb-1">Defeat</p>
              <h3 className="text-3xl font-black text-white uppercase tracking-wider">Out of Guesses</h3>
              <p className="text-sm text-muted-foreground mt-2">
                The target hero was <span className="text-white font-bold">{target.heroName}</span>, and the ability was <strong className="text-white">"{target.abilityName}"</strong> (Key: {target.button}).
              </p>
            </>
          )}

          {!isDaily && <PlayAgainButton onClick={game.startUnlimited} />}
        </div>
      )}

      {isDaily && gameOver && <NextDailyBanner timeLeft={game.timeLeft} />}

      <GuessHistory guesses={guesses} answer={target.heroName} />
    </div>
  );
}
