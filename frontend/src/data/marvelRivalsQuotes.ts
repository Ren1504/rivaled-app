// Marvel Rivals Character Quotes Database
// Auto-generated from Fandom Wiki Chatter & Interactions pages.
// Stored as compact tuples in marvelRivalsQuotes.json: [quote, character, clue, type (0 = chatter, 1 = interaction)]

import rawQuotes from "./marvelRivalsQuotes.json"

export interface HeroQuote {
  quote: string;
  character: string;
  clue: string; // recipient character for interactions, or trigger condition for chatter
  type: 'chatter' | 'interaction';
}

export const heroQuotes: HeroQuote[] = (rawQuotes as [string, string, string, number][]).map(
  ([quote, character, clue, type]) => ({
    quote,
    character,
    clue,
    type: type === 0 ? "chatter" : "interaction",
  })
);
