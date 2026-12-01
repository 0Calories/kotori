/**
 * Furigana is written inline as `{base|reading}`, e.g. `{食|た}べる`.
 * The notation is unambiguous, survives JSON, and is easy for models to produce.
 */
export interface RubySegment {
  readonly text: string
  readonly reading: string | null
}

const RUBY = /\{([^|{}]+)\|([^{}]+)\}/g

export const parseFurigana = (input: string): Array<RubySegment> => {
  const segments: Array<RubySegment> = []
  let last = 0
  for (const match of input.matchAll(RUBY)) {
    if (match.index > last) segments.push({ text: input.slice(last, match.index), reading: null })
    segments.push({ text: match[1]!, reading: match[2]! })
    last = match.index + match[0].length
  }
  if (last < input.length) segments.push({ text: input.slice(last), reading: null })
  return segments
}

/** The sentence as normally written. */
export const furiganaToText = (input: string) =>
  parseFurigana(input)
    .map((s) => s.text)
    .join("")

/** The sentence with every annotated base replaced by its reading. */
export const furiganaToKana = (input: string) =>
  parseFurigana(input)
    .map((s) => s.reading ?? s.text)
    .join("")

/** Hiragana, katakana, their iteration marks and the prolonged sound mark: what is read as it is written. */
const KANA = /[ぁ-ゖゝゞァ-ヺー-ヾ]/
const RUNS = /[ぁ-ゖゝゞァ-ヺー-ヾ]+|[^ぁ-ゖゝゞァ-ヺー-ヾ]+/g

/** Katakana as hiragana, one character for one, so offsets into the folded text hold for the original. */
const fold = (text: string) => text.replace(/[ァ-ヶ]/g, (kana) => String.fromCharCode(kana.charCodeAt(0) - 0x60))

/**
 * A word and its reading, split so that the reading sits on the kanji alone: 食べる read たべる
 * is `{食|た}` then べる, and 取り引き read とりひき is `{取|と}` り `{引|ひ}` き. The kana written
 * in the word (okurigana, an honorific お) are found in the reading, in either script, and
 * what lies between them is the reading of each run of kanji. A run of several kanji keeps one
 * reading (`{毎朝|まいあさ}`): which kana belong to which kanji isn't in the spelling.
 *
 * A word with nothing to read differently (all kana, or a reading that repeats it) comes back
 * whole with no reading, and one whose kana aren't in its reading keeps the reading over all of it.
 */
export const alignReading = (text: string, reading: string): Array<RubySegment> => {
  if (reading.length === 0 || fold(reading) === fold(text)) return [{ text, reading: null }]
  const runs = text.match(RUNS) ?? []
  const whole = [{ text, reading }]
  if (runs.every((run) => KANA.test(run))) return whole
  // Each kana run must appear as written; each other run takes as little of the reading as lets the rest fit.
  const pattern = runs
    .map((run) => (KANA.test(run) ? fold(run).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "(.+?)"))
    .join("")
  const match = new RegExp(`^${pattern}$`, "u").exec(fold(reading))
  if (match === null) return whole
  const segments: Array<RubySegment> = []
  let offset = 0
  let group = 1
  for (const run of runs) {
    if (KANA.test(run)) {
      segments.push({ text: run, reading: null })
      offset += run.length
    } else {
      const length = match[group++]!.length
      segments.push({ text: run, reading: reading.slice(offset, offset + length) })
      offset += length
    }
  }
  return segments
}
