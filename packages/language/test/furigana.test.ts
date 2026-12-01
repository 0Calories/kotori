import { describe, expect, it } from "vitest"
import { alignReading, furiganaToKana, furiganaToText, parseFurigana } from "../src/index.ts"

describe("furigana", () => {
  const sentence = "{毎朝|まいあさ}パンを{食|た}べる。"

  it("splits annotated and plain segments", () => {
    expect(parseFurigana(sentence)).toEqual([
      { text: "毎朝", reading: "まいあさ" },
      { text: "パンを", reading: null },
      { text: "食", reading: "た" },
      { text: "べる。", reading: null }
    ])
  })

  it("renders the written form and the reading", () => {
    expect(furiganaToText(sentence)).toBe("毎朝パンを食べる。")
    expect(furiganaToKana(sentence)).toBe("まいあさパンをたべる。")
  })

  it("passes through text without annotations", () => {
    expect(parseFurigana("こんにちは")).toEqual([{ text: "こんにちは", reading: null }])
    expect(parseFurigana("")).toEqual([])
  })

  describe("alignReading", () => {
    const aligned = (text: string, reading: string) =>
      alignReading(text, reading)
        .map((segment) => (segment.reading === null ? segment.text : `{${segment.text}|${segment.reading}}`))
        .join("")

    it("puts the reading on the kanji, not the okurigana", () => {
      expect(aligned("食べる", "たべる")).toBe("{食|た}べる")
      expect(aligned("食べました", "たべました")).toBe("{食|た}べました")
      expect(aligned("新しい", "あたらしい")).toBe("{新|あたら}しい")
    })

    it("reads each run of kanji between the kana", () => {
      expect(aligned("取り引き", "とりひき")).toBe("{取|と}り{引|ひ}き")
      expect(aligned("お茶", "おちゃ")).toBe("お{茶|ちゃ}")
      expect(aligned("晩ご飯", "ばんごはん")).toBe("{晩|ばん}ご{飯|はん}")
      expect(aligned("食べ物", "たべもの")).toBe("{食|た}べ{物|もの}")
      expect(aligned("引っ越す", "ひっこす")).toBe("{引|ひ}っ{越|こ}す")
    })

    it("takes the shortest reading that lets the rest of the word fit", () => {
      expect(aligned("言い合い", "いいあい")).toBe("{言|い}い{合|あ}い")
      expect(aligned("可愛い", "かわいい")).toBe("{可愛|かわい}い")
      expect(aligned("祝い事", "いわいごと")).toBe("{祝|いわ}い{事|ごと}")
    })

    it("keeps one reading over a run of several kanji", () => {
      expect(aligned("毎朝", "まいあさ")).toBe("{毎朝|まいあさ}")
      expect(aligned("時々", "ときどき")).toBe("{時々|ときどき}")
    })

    it("matches kana across scripts and keeps the reading as written", () => {
      expect(aligned("消しゴム", "けしごむ")).toBe("{消|け}しゴム")
      expect(aligned("アメリカ人", "アメリカじん")).toBe("アメリカ{人|じん}")
      expect(aligned("珈琲", "コーヒー")).toBe("{珈琲|コーヒー}")
      expect(aligned("Tシャツ", "ティーシャツ")).toBe("{T|ティー}シャツ")
      expect(aligned("いすゞ", "イスヾ")).toBe("いすゞ")
    })

    it("lets punctuation in the word be left out of the reading", () => {
      expect(aligned("アイス・コーヒー", "あいすこーひー")).toBe("アイス・コーヒー")
      expect(aligned("お・茶", "おちゃ")).toBe("お・{茶|ちゃ}")
      expect(aligned("お・茶", "お・ちゃ")).toBe("お・{茶|ちゃ}")
    })

    it("leaves a word with nothing to read differently alone", () => {
      expect(aligned("たべる", "たべる")).toBe("たべる")
      expect(aligned("コーヒー", "こーひー")).toBe("コーヒー")
      expect(aligned("食べる", "")).toBe("食べる")
    })

    it("keeps the reading over the whole word when its kana aren't in the reading", () => {
      expect(aligned("食べる", "くう")).toBe("{食べる|くう}")
      expect(aligned("は", "わ")).toBe("{は|わ}")
    })

    it("spells out the word and the reading it was given", () => {
      const segments = alignReading("取り引き", "とりひき")
      expect(segments.map((segment) => segment.text).join("")).toBe("取り引き")
      expect(segments.map((segment) => segment.reading ?? segment.text).join("")).toBe("とりひき")
    })
  })
})
