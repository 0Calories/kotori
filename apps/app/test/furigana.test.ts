import { describe, expect, it } from "vitest"
import { furiganaMode, readingBeside, rubyUnits, unitsText } from "../src/lib/furigana.ts"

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
  it("writes a Japanese word's reading beside it only when furigana is off", () => {
    expect(readingBeside("always", "ja")).toBe(false)
    expect(readingBeside("hover", "ja")).toBe(false)
    expect(readingBeside("off", "ja")).toBe(true)
  })

  it("always writes an English word's pronunciation beside it", () => {
    expect(readingBeside("always", "en")).toBe(true)
    expect(readingBeside("off", "en")).toBe(true)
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
