import type { Language } from "@kotori/contracts"
import { alignReading, parseFurigana, splitReading } from "@kotori/language"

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
  /**
   * The reading divided among a run of several kanji, one piece to each (毎朝 is まい and あさ),
   * so each can sit over its own kanji. Null for anything else, or a word read only as a whole (今日).
   */
  readonly parts: ReadonlyArray<string> | null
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
          const parts = piece.reading !== null && Array.from(base).length > 1 ? splitReading(base, piece.reading) : null
          units.push({ base, reading: piece.reading, parts, tail: "", start, word: annotated ? word : null })
        }
        start += base.length
      }
    }
  })
  return units
}

/** The text the units spell out. */
export const unitsText = (units: ReadonlyArray<RubyUnit>) => units.map((unit) => unit.base + unit.tail).join("")

/**
 * Where each piece of a reading is set over a run of kanji: the left edge of each, measured from
 * the left edge of the run. Each piece is centred on its own kanji when it fits there (まい over
 * 毎, あさ over 朝). One wider than its kanji takes room from the pieces beside it, which move
 * over no further than they must and keep their order, all within the run (とう, きょう and と
 * over 東京都 close up into とうきょうと). Null when the run is too narrow for the whole reading,
 * which is then set as one piece over all of it.
 *
 * `widths` are the pieces' widths and `centres` the centres of their kanji; `run` is the width of the run.
 */
export const placeReadings = (
  widths: ReadonlyArray<number>,
  centres: ReadonlyArray<number>,
  run: number
): Array<number> | null => {
  const slack = run - widths.reduce((sum, width) => sum + width, 0)
  if (slack < -0.01) return null
  // A piece's edge less the widths before it: these may not decrease, and are best near their targets.
  const before = widths.map((_, index) => widths.slice(0, index).reduce((sum, width) => sum + width, 0))
  // Pieces that would overlap are pooled and moved together, to the mean of where each wanted to be.
  const pools: Array<{ sum: number; count: number }> = []
  widths.forEach((width, index) => {
    pools.push({ sum: (centres[index] ?? 0) - width / 2 - (before[index] ?? 0), count: 1 })
    for (;;) {
      const last = pools.at(-1)
      const previous = pools.at(-2)
      if (last === undefined || previous === undefined || previous.sum / previous.count <= last.sum / last.count) break
      pools.splice(-2, 2, { sum: previous.sum + last.sum, count: previous.count + last.count })
    }
  })
  const shifts = pools.flatMap((pool) =>
    Array.from({ length: pool.count }, () => Math.min(Math.max(pool.sum / pool.count, 0), Math.max(slack, 0)))
  )
  return shifts.map((shift, index) => shift + (before[index] ?? 0))
}
