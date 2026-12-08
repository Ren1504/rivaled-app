import { heroSplashData } from "../../data/splashData"
import { useDailyGame } from "../../hooks/useDailyGame"
import { getDailySplashTarget, getUnlimitedSplashTarget, skinDisplayName, splashImageUrl } from "./targets"
import type { SplashTarget } from "./targets"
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
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "../../components/ui/combobox"
import { StarIcon } from "../../components/shared/icons"

export function SplashGame({ updateStats }: { updateStats: UpdateStats }) {
  const game = useDailyGame<SplashTarget>({
    mode: "splash",
    dailyKey: "rivaled_splash_daily_state",
    unlimitedKey: "rivaled_splash_unlimited_state",
    pickDaily: () => getDailySplashTarget(),
    pickRandom: getUnlimitedSplashTarget,
    isSameTarget: (saved, today) => saved.heroName === today.heroName && saved.skinFilename === today.skinFilename,
    isPlayable: saved => !!heroSplashData[saved.heroName],
    answerOf: t => t.heroName,
    updateStats,
  });
  const { isDaily, target, guesses, gameOver, won, bonusGuesses, bonusWon, maxGuesses } = game;

  const skinName = skinDisplayName(target.skinFilename);
  const skinOptions = (heroSplashData[target.heroName] ?? [])
    .map(skinDisplayName)
    .filter(s => !bonusGuesses.includes(s));

  const handleSkinGuess = (guess: string) => game.guessBonus(guess, guess.toLowerCase() === skinName.toLowerCase());

  // Splash art on ImageKit, e.g. mvp_last_frames/Cloak and Dagger/Default.png
  const imageUrl = splashImageUrl(target.heroName, target.skinFilename);

  // Starts at 4x zoom and steps down per wrong guess, staying at least 1.3x until the game ends.
  const currentScale = gameOver ? 1.0 : Math.max(1.3, 4.0 - guesses.length * 0.18);
  const currentOrigin = gameOver ? "center" : `${target.focalPoint.x}% ${target.focalPoint.y}%`;

  return (
    <div className="flex flex-col items-center w-full max-w-5xl mx-auto px-4 py-6">
      <ModeToggle isDaily={isDaily} onSelect={game.selectMode} />

      <ModeHeader title="Splash Mode">
        Guess the secret hero from the cropped splash art rendering. You have up to {maxGuesses} tries. The image zooms out slightly with each incorrect guess!
      </ModeHeader>

      {/* Splash art frame */}
      <div className="relative w-full aspect-video max-w-xl overflow-hidden rounded-xs border-2 border-rivals-gold/20 bg-[#0e1227]/90 shadow-2xl mb-8 flex items-center justify-center">
        <div
          className="w-full h-full bg-cover bg-no-repeat"
          style={{
            backgroundImage: `url("${imageUrl.replace(/"/g, '\\"')}")`,
            transform: `scale(${currentScale})`,
            transformOrigin: currentOrigin,
          }}
        />

        {/* Transparent overlay that blocks drag, text selection, and right clicks */}
        <div
          className="absolute inset-0 z-10 w-full h-full select-none"
          onContextMenu={e => e.preventDefault()}
          draggable={false}
        />

        <div className="absolute top-3 right-3 bg-black/50 text-white/50 text-[10px] px-2 py-1 rounded-xs uppercase tracking-wider backdrop-blur-sm pointer-events-none z-20">
          Try {guesses.length + 1} / {maxGuesses}
        </div>
      </div>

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
              <h3 className="text-3xl font-black text-white uppercase tracking-wider">Target Hero Unveiled</h3>
              <p className="text-sm text-muted-foreground mt-2 mb-4">
                The target hero was <span className="text-white font-bold">{target.heroName}</span>!
              </p>

              {/* Bonus round: guess the skin */}
              <div className="w-full border-t border-white/5 pt-6 mt-4 text-center">
                <h4 className="text-md font-extrabold text-white uppercase tracking-wider mb-2 flex items-center justify-center gap-1.5">
                  <StarIcon className="size-4 text-rivals-gold animate-bounce-subtle" />
                  Bonus Round: Guess the Skinline!
                  <StarIcon className="size-4 text-rivals-gold animate-bounce-subtle" />
                </h4>

                {bonusGuesses.length > 0 ? (
                  bonusWon ? (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xs p-4 mt-3 animate-in zoom-in-95 duration-300">
                      <p className="text-sm font-bold text-emerald-400 uppercase tracking-widest">Bonus Completed!</p>
                      <p className="text-xs text-white/90 mt-1">
                        You guessed it! The skin is <strong className="text-white font-black">{skinName}</strong>!
                      </p>
                    </div>
                  ) : (
                    <div className="bg-rivals-crimson/10 border border-rivals-crimson/25 rounded-xs p-4 mt-3 animate-in zoom-in-95 duration-300">
                      <p className="text-sm font-bold text-rivals-crimson uppercase tracking-widest">Bonus Failed!</p>
                      <p className="text-xs text-white/90 mt-1">
                        Incorrect! The correct skin was <strong className="text-white font-black">{skinName}</strong>.
                      </p>
                    </div>
                  )
                ) : (
                  <div className="w-full flex flex-col items-center mt-4 z-20">
                    <p className="text-xs text-muted-foreground mb-4">
                      Select which skinline this splash art belongs to (You only have 1 chance!):
                    </p>
                    <div className="w-full">
                      <Combobox items={skinOptions}>
                        <ComboboxInput
                          placeholder="Type skinline name..."
                          className="font-ui font-medium h-12 w-full rounded-xs border border-rivals-gold/20 bg-[#0e1227] text-white text-base px-4 focus-visible:border-rivals-gold focus-visible:ring-1 focus-visible:ring-rivals-gold"
                        />
                        <ComboboxContent className="mt-1 max-h-[200px] overflow-hidden rounded-xs border border-white/10 bg-[#0e1227] shadow-2xl backdrop-blur-md">
                          <ComboboxEmpty className="p-3 text-xs text-gray-400 text-center">
                            No skin matches search.
                          </ComboboxEmpty>
                          <ComboboxList className="max-h-[180px] overflow-y-auto">
                            {(item: string) => (
                              <ComboboxItem
                                key={item}
                                value={item}
                                className="flex items-center px-4 py-3 hover:bg-white/5 cursor-pointer text-white text-sm font-bold transition-colors border-b border-white/[0.03]"
                                onClick={() => handleSkinGuess(item)}
                              >
                                {item}
                              </ComboboxItem>
                            )}
                          </ComboboxList>
                        </ComboboxContent>
                      </Combobox>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-bold text-rivals-crimson uppercase tracking-widest mb-1">Defeat</p>
              <h3 className="text-3xl font-black text-white uppercase tracking-wider">Out of Guesses</h3>
              <p className="text-sm text-muted-foreground mt-2">
                The target hero was <span className="text-white font-bold">{target.heroName}</span> and the skin was <span className="text-white font-bold">{skinName}</span>.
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
