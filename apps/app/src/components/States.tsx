import { useEffect, useState } from "react"
import { View } from "react-native"
import { apiErrorMessage } from "../api/errors.ts"
import { useT } from "../session/SessionProvider.tsx"
import { useTheme } from "../theme/ThemeProvider.tsx"
import { Button } from "./Button.tsx"
import { BOOT_MASCOT_SIZE, BOOT_TEXT_GAP, BOOT_TEXT_HEIGHT } from "../lib/bootScreen.ts"
import { type Facing, Mascot, type Mood } from "./Mascot.tsx"
import { Text } from "./Text.tsx"

/** Kotori with a message: loading, empty and error states all use this. */
export const MascotMessage = ({
  mood = "neutral",
  facing,
  title,
  body,
  size = 110,
  children
}: {
  readonly mood?: Mood
  readonly facing?: Facing
  readonly title?: string
  readonly body?: string
  readonly size?: number
  readonly children?: React.ReactNode
}) => {
  const theme = useTheme()
  return (
    <View style={{ alignItems: "center", gap: theme.space.md, paddingVertical: theme.space.xl }}>
      <Mascot size={size} mood={mood} facing={facing} />
      {title ? (
        <Text variant="heading" align="center">
          {title}
        </Text>
      ) : null}
      {body ? (
        <Text color="textMuted" align="center" style={{ maxWidth: 360 }}>
          {body}
        </Text>
      ) : null}
      {children}
    </View>
  )
}

/** How long start-up may take before Kotori says it is waking up: longer than a warm server ever needs. */
const SLOW_START_MS = 3000

/**
 * The whole screen while the app starts: Kotori in the middle, where the page's own placeholder
 * drew it (`renderBootScreen`), so the two swap without a jump. It leafs through its dictionary
 * while an ordinary start loads. A server that has been idle takes a few seconds to answer the
 * first request; past `SLOW_START_MS` Kotori is asleep and says it is waking up.
 * `text` is off until the fonts have loaded.
 */
export const StartingUp = ({ text = true }: { readonly text?: boolean }) => {
  const theme = useTheme()
  const t = useT()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_START_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={slow ? t.common.wakingUp : t.common.loading}
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: theme.space.xl,
        backgroundColor: theme.color.background
      }}
    >
      <Mascot size={BOOT_MASCOT_SIZE} mood={slow ? "sleepy" : "reading"} settled />
      {/* Always laid out, so Kotori doesn't move when the line appears. */}
      <View
        style={{ height: BOOT_TEXT_HEIGHT, marginTop: BOOT_TEXT_GAP, opacity: slow && text ? 1 : 0 }}
        aria-hidden={!slow}
      >
        {text ? (
          <Text color="textMuted" align="center" style={{ maxWidth: 320 }}>
            {t.common.wakingUp}
          </Text>
        ) : null}
      </View>
    </View>
  )
}

export const ErrorState = ({ error, onRetry }: { readonly error: unknown; readonly onRetry?: () => void }) => {
  const t = useT()
  return (
    <MascotMessage mood="oops" body={apiErrorMessage(t, error)}>
      {onRetry ? <Button label={t.common.retry} variant="soft" icon="refresh" onPress={onRetry} /> : null}
    </MascotMessage>
  )
}

const Dots = () => {
  const { color } = useTheme()
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color.textFaint }} />
      ))}
    </View>
  )
}
