import type { Language } from "@kotori/contracts"
import type { AccessibilityRole } from "react-native"
import { Furigana } from "./Furigana.tsx"
import { Text } from "./Text.tsx"

/**
 * A word being learned, in its language's face: Hina Mincho for Japanese, Gabarito for English.
 * Given its `reading`, a Japanese word carries it as furigana above its kanji, as the learner's
 * furigana setting has it; show the reading beside the word only where `readingBeside` says so.
 */
export const Headword = ({
  language,
  size,
  lineHeight,
  tracking,
  reading,
  inLink = false,
  numberOfLines,
  selectable,
  accessibilityRole,
  children
}: {
  readonly language: Language
  readonly size: number
  readonly lineHeight?: number
  readonly tracking?: number
  /** The word's kana reading. Left out, the word is set without furigana (a title cut to one line, say). */
  readonly reading?: string
  /** The word sits inside a link, so a tap on it opens the link and doesn't reveal its reading. */
  readonly inLink?: boolean
  readonly numberOfLines?: number
  readonly selectable?: boolean
  readonly accessibilityRole?: AccessibilityRole
  readonly children: string
}) => {
  if (language === "ja" && reading !== undefined) {
    return (
      <Furigana
        face="mincho"
        text={children}
        reading={reading}
        size={size}
        lineHeight={lineHeight ?? Math.round(size * 1.5)}
        tracking={tracking}
        tappable={!inLink}
        selectable={selectable ?? false}
        numberOfLines={numberOfLines}
        accessibilityRole={accessibilityRole}
      />
    )
  }
  const text = {
    numberOfLines,
    selectable,
    accessibilityRole,
    style: {
      ...(lineHeight === undefined ? {} : { lineHeight }),
      ...(tracking === undefined ? {} : { letterSpacing: tracking })
    }
  }
  return language === "ja" ? (
    <Text mincho size={size} {...text}>
      {children}
    </Text>
  ) : (
    <Text variant="display" size={size} {...text}>
      {children}
    </Text>
  )
}
