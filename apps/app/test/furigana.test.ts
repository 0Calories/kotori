import { describe, expect, it } from "vitest"
import {
  furiganaMode,
  placeReadings,
  readingBeside,
  readingPlacement,
  rubyUnits,
  unitsText
} from "../src/lib/furigana.ts"

/** Units as the notation would write them, with `/` between units. */
const set = (units: ReturnType<typeof rubyUnits>) =>
  units.map((unit) => (unit.reading === null ? unit.base : `{${unit.base}|${unit.reading}}`) + unit.tail).join("/")

describe("furiganaMode", () => {
  it("reads a stored mode", () => {
    expect(furiganaMode("always")).toBe("always")
    expect(furiganaMode("hover")).toBe("hover")
    expect(furiganaMode("off")).toBe("off")
  })

  it("reads the switch it used to be", () => {
    expect(furiganaMode(true)).toBe("always")
    expect(furiganaMode(false)).toBe("off")
  })

  it("shows furigana when nothing readable is stored", () => {
    expect(furiganaMode(undefined)).toBe("always")
    expect(furiganaMode("sometimes")).toBe("always")
  })
})

describe("readingBeside", () => {
  const ja = { language: "ja", word: "食べる", reading: "たべる" } as const

  it("writes a Japanese word's reading beside it only when furigana is off", () => {
    expect(readingBeside("always", true, ja)).toBe(false)
    expect(readingBeside("hover", true, ja)).toBe(false)
    expect(readingBeside("off", true, ja)).toBe(true)
  })

  it("writes it beside a word in a link in hover mode when there is no pointer to hover with", () => {
    expect(readingBeside("hover", false, { ...ja, inLink: true })).toBe(true)
    expect(readingBeside("hover", true, { ...ja, inLink: true })).toBe(false)
    expect(readingBeside("hover", false, ja)).toBe(false)
  })

  it("always writes an English word's pronunciation beside it", () => {
    const en = { language: "en", word: "eat", reading: "iːt" } as const
    expect(readingBeside("always", true, en)).toBe(true)
    expect(readingBeside("off", true, en)).toBe(true)
  })

  it("never writes a reading that is missing or repeats the word", () => {
    expect(readingBeside("off", true, { ...ja, reading: "" })).toBe(false)
    expect(readingBeside("off", true, { ...ja, word: "たべる" })).toBe(false)
  })
})

describe("readingPlacement", () => {
  it("sets readings in the line always, over it on hover until pinned, and nowhere when off", () => {
    expect(readingPlacement("always", false)).toEqual({ placement: "inFlow", pinnable: false })
    expect(readingPlacement("hover", false)).toEqual({ placement: "floating", pinnable: true })
    expect(readingPlacement("hover", true)).toEqual({ placement: "inFlow", pinnable: true })
    expect(readingPlacement("off", false)).toEqual({ placement: "none", pinnable: false })
  })
})

describe("rubyUnits", () => {
  it("sets a word's reading on its kanji and its kana one by one", () => {
    expect(set(rubyUnits("取り引き", { reading: "とりひき" }))).toBe("{取|と}/り/{引|ひ}/き")
    expect(set(rubyUnits("食べる", { reading: "たべる" }))).toBe("{食|た}/べ/る")
  })

  it("realigns an annotation written over a whole word", () => {
    expect(set(rubyUnits("毎朝パンを食べる。", { furigana: "{毎朝|まいあさ}パンを{食べる|たべる}。" }))).toBe(
      "{毎朝|まいあさ}/パ/ン/を/{食|た}/べ/る。"
    )
  })

  it("keeps the units of one annotation together as a word", () => {
    const units = rubyUnits("晩ご飯を食べる", { furigana: "{晩ご飯|ばんごはん}を{食|た}べる" })
    expect(units.map((unit) => unit.word)).toEqual([0, 0, 0, null, 2, null, null])
  })

  it("tells where each unit starts in the plain text", () => {
    const units = rubyUnits("毎朝、パンを食べる。", { furigana: "{毎朝|まいあさ}、パンを{食|た}べる。" })
    expect(unitsText(units)).toBe("毎朝、パンを食べる。")
    expect(units.map((unit) => unit.start)).toEqual([0, 3, 4, 5, 6, 7, 8])
  })

  it("keeps closing punctuation with the unit before it", () => {
    expect(set(rubyUnits("本。", { furigana: "{本|ほん}。" }))).toBe("{本|ほん}。")
    expect(set(rubyUnits("「はい」と", {}))).toBe("「/は/い」/と")
  })

  it("sets text without readings a character at a time", () => {
    expect(set(rubyUnits("何か食べる", {}))).toBe("何/か/食/べ/る")
    expect(set(rubyUnits("たべる", { reading: "たべる" }))).toBe("た/べ/る")
    expect(rubyUnits("何か", { furigana: null, reading: "" }).every((unit) => unit.word === null)).toBe(true)
  })
})

describe("rubyUnits parts", () => {
  it("divides the reading of a run of kanji among them", () => {
    const [unit] = rubyUnits("毎朝", { reading: "まいあさ" })
    expect(unit?.parts).toEqual(["まい", "あさ"])
  })

  it("has no parts for one kanji, kana, or a word read only as a whole", () => {
    expect(rubyUnits("食べる", { reading: "たべる" }).map((unit) => unit.parts)).toEqual([null, null, null])
    expect(rubyUnits("今日", { reading: "きょう" }).map((unit) => unit.parts)).toEqual([null])
  })
})

describe("placeReadings", () => {
  // Kanji 20 wide, so centred at 10, 30 and 50; kana 10 wide.
  it("centres each piece on its own kanji when it fits", () => {
    expect(placeReadings([20, 20], [10, 30], 40)).toEqual([0, 20])
    expect(placeReadings([10, 20, 10], [10, 30, 50], 60)).toEqual([5, 20, 45])
  })

  it("moves the pieces beside a wide one no further than they must", () => {
    expect(placeReadings([10, 30, 10], [10, 30, 50], 60)).toEqual([5, 15, 45])
    expect(placeReadings([20, 30, 10], [10, 30, 50], 60)).toEqual([0, 20, 50])
    expect(placeReadings([10, 10, 30], [10, 30, 50], 60)).toEqual([5, 20, 30])
  })

  it("gives up when the run is too narrow for the reading", () => {
    expect(placeReadings([30, 30], [10, 30], 40)).toBeNull()
  })
})
