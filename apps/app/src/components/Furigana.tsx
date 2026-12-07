import { useId, useState, useSyncExternalStore } from "react"
import { type AccessibilityRole, Pressable, View, type ViewStyle } from "react-native"
import { placeReadings, readingPlacement, type RubyUnit, rubyUnits, unitsText } from "../lib/furigana.ts"
import { canHover } from "../lib/pointer.ts"
import { useFuriganaMode } from "../session/preferences.ts"
import { useTheme } from "../theme/ThemeProvider.tsx"
import { type Palette } from "../theme/tokens.ts"
import { mistakeRanges, type Piece, Squiggles, useBoxes } from "./Squiggle.tsx"
import { Text } from "./Text.tsx"

/** A stretch of the sentence to mark: the word being looked up, or a mistake. */
export interface Mark {
  readonly text: string
  readonly kind: "highlight" | "mistake"
}

const NO_MARKS: ReadonlyArray<Mark> = []

/** Murecho's and Hina Mincho's ascent plus descent, as a share of the size: the height of their glyph box. */
const GLYPH_BOX = 1.448

/** How far the top of a kanji's em box sits above the middle of its line, as a share of the size. */
const EM_TOP = 0.444

/**
 * The text a tap is keeping readings up on in `hover` mode. One at a time, so a tap on another
 * text moves them there, and a second tap on the same text puts them away.
 */
let pinnedText: string | null = null
const pinListeners = new Set<() => void>()
const subscribePin = (listener: () => void) => {
  pinListeners.add(listener)
  return () => {
    pinListeners.delete(listener)
  }
}
const pin = (id: string | null) => {
  pinnedText = id
  pinListeners.forEach((listener) => listener())
}

/** Latin letters, digits and spaces: narrower than the kana and kanji that widths are counted in. */
const NARROW = /[\u0020-\u00ff]/

/**
 * Readings are half the size of the text under them, as ruby is set. Above a headword larger
 * than running text they grow a quarter as fast, so a 64pt word isn't read through 32pt kana.
 */
const rubySizeFor = (size: number) => Math.max(9, Math.round(size <= 24 ? size * 0.5 : 12 + (size - 24) * 0.25))

/**
 * Japanese text with readings above its kanji: the one way the app sets furigana, for a
 * sentence (`furigana`, inline as `{漢字|かんじ}`) and for a single word (`reading`). A reading
 * sits on kanji alone, never on the kana beside them, however it was annotated (see `rubyUnits`).
 * In a run of several kanji each takes its own part of the reading, まい over 毎 and あさ over 朝,
 * where the reading divides that way (see `placeReadings`).
 *
 * The learner's furigana setting decides when readings show. `always`: above the kanji. `hover`:
 * only above the word under the pointer, and a tap or click on the text keeps all of them up
 * until the next one. `off`: plain text.
 *
 * Every character is laid out individually so lines can wrap anywhere, as Japanese text does.
 * Readings sit just above the kanji and overhang the line's leading instead of adding to it, as
 * a browser sets `<ruby>`, so give furigana a line height of 1.6 or more. The first line has no
 * leading above it, so text with readings is taller by what they overhang, and never reaches
 * into whatever sits above it. Marks are drawn under whole units, so they look the same on every
 * platform: a marker behind the looked-up word, and a squiggle under each mistake that runs
 * unbroken along each line.
 */
export const Furigana = ({
  text,
  furigana,
  reading,
  face = "sans",
  size = 20,
  lineHeight = Math.round(size * 1.6),
  tracking,
  color = "text",
  center,
  marks = NO_MARKS,
  tappable = true,
  selectable = true,
  numberOfLines,
  accessibilityRole
}: {
  readonly text: string
  /** The text with its readings inline, for a sentence. */
  readonly furigana?: string | null | undefined
  /** The reading of all of `text`, for a single word. */
  readonly reading?: string | null | undefined
  /** Murecho for sentences; Hina Mincho for the words being learned. */
  readonly face?: "sans" | "mincho"
  readonly size?: number
  /** The height of a line of base text, not counting the readings above it. */
  readonly lineHeight?: number
  readonly tracking?: number | undefined
  readonly color?: keyof Palette
  readonly center?: boolean
  readonly marks?: ReadonlyArray<Mark>
  /** In `hover` mode a tap shows the readings. Off inside a link, where a tap belongs to the link. */
  readonly tappable?: boolean
  /** Whether the text can be selected and copied. Off inside a link. */
  readonly selectable?: boolean
  /** Cut the text to this many lines, when it is set without readings or marks. */
  readonly numberOfLines?: number | undefined
  readonly accessibilityRole?: AccessibilityRole | undefined
}) => {
  const theme = useTheme()
  const [mode] = useFuriganaMode()
  const [boxes, measure] = useBoxes()
  const [hovered, setHovered] = useState<number | null>(null)
  const id = useId()
  const pinned = useSyncExternalStore(
    subscribePin,
    () => pinnedText === id,
    () => false
  )
  const { placement, pinnable } = readingPlacement(mode, pinned)

  const units = rubyUnits(text, placement === "none" ? {} : { furigana, reading })
  const annotated = units.some((unit) => unit.reading !== null)
  const plain = unitsText(units)
  const highlights = marks.flatMap((mark) => {
    const start = mark.kind === "highlight" && mark.text.length > 0 ? plain.indexOf(mark.text) : -1
    return start < 0 ? [] : [{ start, end: start + mark.text.length }]
  })
  const mistakes = mistakeRanges(
    plain,
    marks.filter((mark) => mark.kind === "mistake").map((mark) => mark.text)
  )
  // The face, size and line of the text itself, the same whether it is set whole or unit by unit.
  const glyphs = {
    ...(face === "mincho" ? { mincho: true } : { jp: true, weight: "medium" as const }),
    size,
    color,
    style: { lineHeight, ...(tracking === undefined ? {} : { letterSpacing: tracking }) }
  }

  if (!annotated && highlights.length + mistakes.length === 0) {
    return (
      <Text
        {...glyphs}
        align={center ? "center" : undefined}
        accessibilityRole={accessibilityRole}
        selectable={selectable}
        numberOfLines={numberOfLines}
      >
        {text}
      </Text>
    )
  }

  // Readings take their place in the line, or (in `hover` mode) float over it without moving the text.
  const inFlow = annotated && placement === "inFlow"
  const floating = annotated && placement === "floating"
  const rubySize = rubySizeFor(size)
  const rubyLine = Math.round(rubySize * GLYPH_BOX)
  // How far a reading reaches above the line box: its glyph box ends on top of the kanji's em box.
  const overhang = Math.round(rubyLine / 2 + (GLYPH_BOX / 2) * rubySize - lineHeight / 2 + EM_TOP * size)
  const glyphBox = Math.round(GLYPH_BOX * size)
  const overlaps = (unit: RubyUnit, length: number) => (range: { readonly start: number; readonly end: number }) =>
    unit.start < range.end && unit.start + length > range.start
  const mistaken = (unit: RubyUnit) => overlaps(unit, unit.base.length + unit.tail.length)
  // Each unit's base line is the bottom of its box; the squiggles are drawn against that line.
  const squiggled = units.flatMap((unit): Array<Piece> => {
    const mark = mistakes.findIndex(mistaken(unit))
    const box = boxes.get(String(unit.start))
    return mark < 0 || box === undefined
      ? []
      : [
          {
            mark,
            space: unit.base.trim().length === 0,
            box: { x: box.x, y: box.y + box.height - lineHeight, width: box.width, height: lineHeight }
          }
        ]
  })
  /**
   * How far a reading wider than its kanji reaches over what is beside it, so 承る isn't pulled
   * apart to fit うけたまわ: up to one reading character, over text with no reading of its own (JIS
   * X 4051 lets ruby overhang the kana next to it this far) or past the edge of the text, so the
   * first kanji of a line stays on the margin. When the text `beyond` that has a reading too, as
   * を has in 状況を承る, the two readings share the character between them and leave half a
   * reading character clear, so they never run into one word. Widths are counted in whole
   * characters, which kana and kanji are; a base with Latin in it is left alone, and nothing
   * reaches over Latin or a space, which are narrower.
   */
  const spill = (unit: RubyUnit, beside: RubyUnit | undefined, beyond: RubyUnit | undefined) => {
    if (!inFlow || unit.reading === null || (beside !== undefined && beside.reading !== null)) return 0
    if (NARROW.test(unit.base) || (beside !== undefined && NARROW.test(beside.base))) return 0
    const excess = rubySize * Array.from(unit.reading).length - size * Array.from(unit.base).length
    const shared = beside !== undefined && beyond !== undefined && beyond.reading !== null
    const room = shared ? Math.max(0, (size - rubySize / 2) / 2) : rubySize
    return Math.max(0, Math.min(excess / 2, room))
  }
  /** The text before a unit and the text beyond that; closing punctuation counts as text of its own. */
  const before = (index: number): [RubyUnit | undefined, RubyUnit | undefined] => {
    const last = units[index - 1]
    return last !== undefined && last.tail.length > 0
      ? [{ ...last, base: last.tail, reading: null }, last]
      : [last, units[index - 2]]
  }
  const after = (index: number): [RubyUnit | undefined, RubyUnit | undefined] => {
    const unit = units[index]
    return unit !== undefined && unit.tail.length > 0
      ? [{ ...unit, base: unit.tail, reading: null }, units[index + 1]]
      : [units[index + 1], units[index + 2]]
  }
  const kana = (text: string, style: ViewStyle) => (
    <Text
      jp
      weight="medium"
      size={rubySize}
      numberOfLines={1}
      selectable={false}
      style={[{ color: theme.color.textMuted, lineHeight: rubyLine }, style]}
    >
      {text}
    </Text>
  )
  /**
   * A reading over its kanji. Over a run of several kanji whose reading divides among them, each
   * piece is set over its own kanji: まい over 毎 and あさ over 朝, never まいあさ over the middle
   * of 毎朝 (see `placeReadings`). Any other reading is one piece, centred.
   */
  const readingText = (unit: RubyUnit, style: ViewStyle) => {
    const parts = unit.parts
    const widths = parts?.map((part) => rubySize * Array.from(part).length) ?? []
    // Each kanji is as wide as the text is tall, with the tracking after it.
    const pitch = size + (tracking ?? 0)
    const run = widths.length * pitch
    const edges =
      parts === null
        ? null
        : placeReadings(
            widths,
            widths.map((_, index) => index * pitch + size / 2),
            run
          )
    if (parts === null || edges === null) return kana(unit.reading ?? "​", style)
    return (
      <View style={[{ flexDirection: "row", width: run }, style]}>
        {parts.map((part, index) => (
          <View
            key={index}
            style={{
              marginLeft: (edges[index] ?? 0) - (index === 0 ? 0 : (edges[index - 1] ?? 0) + (widths[index - 1] ?? 0))
            }}
          >
            {kana(part, {})}
          </View>
        ))}
      </View>
    )
  }

  const style: ViewStyle = {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    justifyContent: center ? "center" : "flex-start",
    paddingTop: annotated ? Math.max(0, overhang) : 0
  }
  const children = (
    <>
      <Squiggles pieces={squiggled} face="japanese" size={size} lineHeight={lineHeight} color={theme.color.accent} />
      {units.map((unit, index) => {
        const word = unit.word
        return (
          <View
            key={unit.start}
            style={{ flexDirection: "row", alignItems: "flex-end", marginTop: inFlow ? -overhang : 0 }}
            onLayout={mistakes.some(mistaken(unit)) ? measure(String(unit.start)) : undefined}
            {...(floating && canHover && word !== null
              ? {
                  onPointerEnter: () => setHovered(word),
                  onPointerLeave: () => setHovered((current) => (current === word ? null : current))
                }
              : {})}
          >
            <View
              style={{
                alignItems: "center",
                // Closing punctuation is the text beside a reading: the last unit's before it, its own after it.
                marginLeft: -spill(unit, ...before(index)),
                marginRight: -spill(unit, ...after(index))
              }}
            >
              {inFlow ? readingText(unit, { marginBottom: overhang - rubyLine }) : null}
              {floating && unit.reading !== null && hovered === word ? (
                // Wide enough for the reading whatever the kanji's width, and centred on them.
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: -overhang,
                    left: -Math.ceil((rubySize * Array.from(unit.reading).length) / 2),
                    right: -Math.ceil((rubySize * Array.from(unit.reading).length) / 2),
                    alignItems: "center"
                  }}
                >
                  {readingText(unit, {})}
                </View>
              ) : null}
              <View>
                {highlights.some(overlaps(unit, unit.base.length)) ? (
                  <View
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: (lineHeight - glyphBox) / 2,
                      height: Math.round(glyphBox * 0.38),
                      backgroundColor: theme.color.highlight
                    }}
                  />
                ) : null}
                <Text {...glyphs} selectable={selectable}>
                  {unit.base}
                </Text>
              </View>
            </View>
            {unit.tail.length > 0 ? (
              <Text {...glyphs} selectable={selectable}>
                {unit.tail}
              </Text>
            ) : null}
          </View>
        )
      })}
    </>
  )

  return pinnable && annotated && tappable ? (
    <Pressable
      style={style}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={text}
      onPress={() => pin(pinned ? null : id)}
    >
      {children}
    </Pressable>
  ) : (
    <View style={style} accessible accessibilityRole={accessibilityRole} accessibilityLabel={text}>
      {children}
    </View>
  )
}
