import type { Language } from "@kotori/contracts"
import { alignReading, parseFurigana } from "@kotori/language"

/**
 * When readings show: above their kanji, only for the word under the pointer (or, by touch, for
 * the text tapped), or not at all.
 */
export const FURIGANA_MODES = ["always", "hover", "off"] as const
export type FuriganaMode = (typeof FURIGANA_MODES)[number]

/** The stored preference as a mode. It was a switch before it had modes, stored as a boolean. */
export const furiganaMode = (stored: unknown): FuriganaMode => {
  if (stored === false) return "off"
  return FURIGANA_MODES.find((mode) => mode === stored) ?? "always"
}

/** A word and its reading, as a headword or key word is listed. */
export interface ListedWord {
  readonly language: Language
  readonly word: string
  readonly reading: string
  /** The word sits inside a link, so a tap on it opens the link and can't reveal its reading. */
  readonly inLink?: boolean
}

/**
 * Whether a word's reading is written out beside it. Furigana carries a Japanese word's reading
 * above its kanji, but with furigana off, or in `hover` mode where a link takes the tap and there
 * is no pointer to hover with, the reading still has to be somewhere. An English word's
 * pronunciation is never furigana. A reading that only repeats the word is never written.
 */
export const readingBeside = (
  mode: FuriganaMode,
  canHover: boolean,
  { language, word, reading, inLink = false }: ListedWord
): boolean => {
  if (reading.length === 0 || reading === word) return false
  switch (language) {
    case "en":
      return true
    case "ja":
      switch (mode) {
        case "always":
          return false
        case "hover":
          return inLink && !canHover
        case "off":
          return true
      }
  }
}

/** How readings are set: in the line above their kanji, floating over it under the pointer, or not at all. */
export type ReadingPlacement = "inFlow" | "floating" | "none"

/** Where `Furigana` puts readings in a mode, and whether a tap on the text pins them in place. */
export const readingPlacement = (
  mode: FuriganaMode,
  pinned: boolean
): { readonly placement: ReadingPlacement; readonly pinnable: boolean } => {
  switch (mode) {
    case "always":
      return { placement: "inFlow", pinnable: false }
    case "hover":
      return { placement: pinned ? "inFlow" : "floating", pinnable: true }
    case "off":
      return { placement: "none", pinnable: false }
  }
}

/** One piece of laid-out text: a run of kanji under its reading, or a single other character. */
export interface RubyUnit {
  readonly base: string
  readonly reading: string | null
  /** Closing punctuation that follows, kept with the unit so that it never starts a line. */
  readonly tail: string
  /** Where the unit starts in the plain text. */
  readonly start: number
  /** Which annotated word the unit is part of, so its readings show together; null outside one. */
  readonly word: number | null
}

/** Where the text comes with its readings: inline as `{漢字|かんじ}`, or as one reading of all of it. */
export interface Readings {
  readonly furigana?: string | null | undefined
  readonly reading?: string | null | undefined
}

const CLOSING = /^[、。，．！？!?」』）】〕〉》…]$/

/**
 * Text as `Furigana` sets it. Every annotation is realigned so a reading sits on kanji alone
 * (`{食べる|たべる}` is set as 食 under た, then べる), whoever wrote it. Kana and everything
 * outside an annotation are single characters, so a line can wrap between any two of them.
 */
export const rubyUnits = (text: string, { furigana, reading }: Readings): Array<RubyUnit> => {
  const segments = furigana
    ? parseFurigana(furigana)
    : [{ text, reading: reading === undefined || reading === "" ? null : reading }]
  const units: Array<RubyUnit> = []
  let start = 0
  segments.forEach((segment, word) => {
    const pieces =
      segment.reading === null ? [{ text: segment.text, reading: null }] : alignReading(segment.text, segment.reading)
    const annotated = pieces.some((piece) => piece.reading !== null)
    for (const piece of pieces) {
      for (const base of piece.reading === null ? Array.from(piece.text) : [piece.text]) {
        const last = units.at(-1)
        if (piece.reading === null && last !== undefined && CLOSING.test(base)) {
          units[units.length - 1] = { ...last, tail: last.tail + base }
        } else {
          units.push({ base, reading: piece.reading, tail: "", start, word: annotated ? word : null })
        }
        start += base.length
      }
    }
  })
  return units
}

/** The text the units spell out. */
export const unitsText = (units: ReadonlyArray<RubyUnit>) => units.map((unit) => unit.base + unit.tail).join("")
