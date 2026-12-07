import { KANJI_READINGS } from "./kanjiReadings.ts"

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
const KANA = /^[ぁ-ゖゝゞァ-ヺー-ヾ]/u
/** Punctuation and spaces: written in the word, but not read. */
const MARK = /^[\p{P}\p{Zs}]/u
const RUNS = /[ぁ-ゖゝゞァ-ヺー-ヾ]+|[\p{P}\p{Zs}]+|[^ぁ-ゖゝゞァ-ヺー-ヾ\p{P}\p{Zs}]+/gu

/** Katakana as hiragana, one character for one, so offsets into the folded text hold for the original. */
const fold = (text: string) => text.replace(/[ァ-ヶヽヾ]/g, (kana) => String.fromCharCode(kana.charCodeAt(0) - 0x60))

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * A word and its reading, split so that the reading sits on the kanji alone: 食べる read たべる
 * is `{食|た}` then べる, and 取り引き read とりひき is `{取|と}` り `{引|ひ}` き. The kana written
 * in the word (okurigana, an honorific お) are found in the reading, in either script, and
 * what lies between them is the reading of each run of kanji. Punctuation in the word (the ・ of
 * アイス・コーヒー) may be left out of the reading. A run of several kanji keeps one reading
 * (`{毎朝|まいあさ}`): which kana belong to which kanji isn't in the spelling.
 *
 * A word whose reading repeats it comes back whole with no reading. One with nothing but kana in
 * it that is read otherwise (は read わ), or whose kana aren't in its reading, keeps the reading
 * over all of it.
 */
export const alignReading = (text: string, reading: string): Array<RubySegment> => {
  if (reading.length === 0 || fold(reading) === fold(text)) return [{ text, reading: null }]
  const runs = text.match(RUNS) ?? []
  const whole = [{ text, reading }]
  const read = (run: string) => !KANA.test(run) && !MARK.test(run)
  // Kana must appear as written and punctuation may; the rest takes as little of the reading as lets the rest fit.
  const pattern = runs
    .map((run) => (KANA.test(run) ? `(${escape(fold(run))})` : MARK.test(run) ? `(${escape(run)})?` : "(.+?)"))
    .join("")
  const match = new RegExp(`^${pattern}$`, "u").exec(fold(reading))
  if (match === null) return whole
  let offset = 0
  return runs.map((run, index) => {
    const length = match[index + 1]?.length ?? 0
    const segment = { text: run, reading: read(run) ? reading.slice(offset, offset + length) : null }
    offset += length
    return segment
  })
}

/** A kun reading's verb ending, and the one its stem takes before another word: 取る, 取り引き. */
const STEM_ENDING: Readonly<Record<string, string>> = {
  う: "い",
  く: "き",
  ぐ: "ぎ",
  す: "し",
  つ: "ち",
  ぬ: "に",
  ぶ: "び",
  む: "み",
  る: "り"
}

/**
 * What a listed reading can be read as inside a word. An on reading, as it is. A kun reading with
 * okurigana (`う.ける`), which a compound may write without them: its stem (う), the whole of it
 * (うける), and the stems its verb joins another word with (うけ as 受付, うけり were it godan,
 * as と.る is とり in 取引).
 */
const forms = (listed: string): Array<string> => {
  const [stem = "", okurigana] = listed.split(".")
  if (okurigana === undefined) return [stem]
  const body = okurigana.slice(0, -1)
  const joining = STEM_ENDING[okurigana.slice(-1)]
  return [
    stem,
    stem + okurigana,
    ...(joining === undefined ? [] : [stem + body + joining]),
    ...(okurigana.endsWith("る") ? [stem + body] : [])
  ]
}

let kanjiReadings: ReadonlyMap<string, ReadonlyArray<string>> | null = null

/** The readings a kanji is listed with, each in every form a word can read it; none for a kanji not listed. */
const readingsOf = (kanji: string): ReadonlyArray<string> => {
  kanjiReadings ??= new Map(
    KANJI_READINGS.trim()
      .split("\n")
      .map((line) => {
        const [literal = ""] = Array.from(line)
        return [literal, [...new Set(line.slice(literal.length).split(",").flatMap(forms))]]
      })
  )
  return kanjiReadings.get(kanji) ?? []
}

/** か to が, は to ば and ぱ: how the first kana of a reading is voiced after another (rendaku). */
const voiced = (kana: string): Array<string> => {
  const code = kana.charCodeAt(0)
  if (/^[かきくけこさしすせそたちつてと]/.test(kana)) return [String.fromCharCode(code + 1)]
  if (/^[はひふへほ]/.test(kana)) return [String.fromCharCode(code + 1), String.fromCharCode(code + 2)]
  return []
}

/** あ to な after ん (renjō): 反応 is はんのう. */
const NASALISED: Readonly<Record<string, string>> = { あ: "な", い: "に", う: "ぬ", え: "ね", お: "の" }

/**
 * How a reading sounds where it stands in a word: as listed; after another reading, voiced
 * (会社 is かいしゃ, 株式会社 かぶしきがいしゃ) or run on from its ん; before another, with its
 * last つ, く, ち or き doubled into the next sound (学 is がく, 学校 がっこう).
 */
const sounds = (reading: string, first: boolean, last: boolean, afterN: boolean): Array<string> => {
  const head = reading.slice(0, 1)
  const rest = reading.slice(1)
  const starts = [
    reading,
    ...(first ? [] : voiced(head).map((kana) => kana + rest)),
    ...(afterN && NASALISED[head] !== undefined ? [NASALISED[head] + rest] : [])
  ]
  return last || reading.length < 2 || !/[つくちき]$/.test(reading)
    ? starts
    : [...starts, ...starts.map((start) => `${start.slice(0, -1)}っ`)]
}

/**
 * The reading of a run of kanji, split into the reading of each: 毎朝 read まいあさ is まい and
 * あさ, 学校 read がっこう is がっ and こう. Each kanji takes one of its listed readings (`々` those
 * of the kanji it repeats), as it sounds in its place. Null when the reading can't be divided that
 * way, as 今日 read きょう or 大人 read おとな can't (the word is read as a whole), when it could be
 * divided more than one way, or when the run has anything in it but listed kanji.
 */
export const splitReading = (kanji: string, reading: string): Array<string> | null => {
  const characters = Array.from(kanji)
  const folded = fold(reading)
  const found = new Map<string, ReadonlyArray<number>>()
  const search = (index: number, offset: number, lengths: ReadonlyArray<number>): void => {
    if (found.size > 1) return
    const character = characters[index]
    if (character === undefined) {
      if (offset === folded.length) found.set(lengths.join(), lengths)
      return
    }
    const listed = readingsOf(character === "々" ? (characters[index - 1] ?? "") : character)
    const afterN = folded[offset - 1] === "ん"
    const candidates = new Set(
      listed.flatMap((each) => sounds(each, index === 0, index === characters.length - 1, afterN))
    )
    for (const candidate of candidates) {
      if (folded.startsWith(candidate, offset))
        search(index + 1, offset + candidate.length, [...lengths, candidate.length])
    }
  }
  search(0, 0, [])
  const [lengths] = found.values()
  if (found.size !== 1 || lengths === undefined) return null
  let offset = 0
  return lengths.map((length) => reading.slice(offset, (offset += length)))
}
