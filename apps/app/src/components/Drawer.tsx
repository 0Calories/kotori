import { useFocusEffect } from "expo-router"
import { type ComponentRef, type ReactNode, useCallback, useEffect, useRef } from "react"
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native"
import { GestureDetector, usePanGesture } from "react-native-gesture-handler"
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { scheduleOnRN } from "react-native-worklets"
import { rememberFocus, trapFocus } from "../lib/focusTrap.ts"
import { keyboardDismissModeFor } from "../lib/keyboard.ts"
import { useT } from "../session/SessionProvider.tsx"
import { easeSheet } from "../theme/easing.ts"
import { useTheme } from "../theme/ThemeProvider.tsx"
import { IconButton } from "./Button.tsx"
import { useBlurOnDragScroll } from "./Screen.tsx"
import { Text } from "./Text.tsx"

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

/** The side drawer's width on wide windows, and the gap it floats at from the window's edges. */
const SIDE_WIDTH = 440
const SIDE_INSET = 12

const OPEN_MS = 480
const CLOSE_MS = 240
/** With reduced motion the drawer fades instead of travelling. */
const FADE_MS = 140

/** A sheet let go past this share of the window's height, or moving down this fast (px/s), closes. */
const DISMISS_DISTANCE = 0.2
const DISMISS_VELOCITY = 800

/**
 * A panel over the screen beneath, which stays in view behind a dimmed backdrop: a sheet rising
 * from the bottom on phones, a drawer sliding in from the right on wide windows. It animates in
 * when mounted; closing (the close button, the backdrop, Escape, Android's back, or dragging the
 * sheet's header down) animates it out and then calls `onClosed`, which removes it.
 *
 * For a route presented as a `transparentModal` with no animation of its own.
 */
export const Drawer = ({
  title,
  onClosed,
  children
}: {
  readonly title: string
  /** Called once the drawer has slid away: navigate back here. */
  readonly onClosed: () => void
  readonly children: ReactNode
}) => {
  const theme = useTheme()
  const t = useT()
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const reduceMotion = useReducedMotion()
  const side = window.width > theme.maxWidth
  /** How far the panel travels between open and fully off screen. */
  const travel = side ? SIDE_WIDTH + SIDE_INSET : window.height

  /** 0 off screen, 1 open. */
  const progress = useSharedValue(0)
  /** How far the sheet has been dragged down from open. */
  const drag = useSharedValue(0)
  const scrolled = useSharedValue(0)
  const closing = useRef(false)

  useEffect(() => {
    // From the frame after the content first paints: mounting it takes a few frames, and an
    // animation already running would skip them, so the panel would jump most of the way in.
    const frame = requestAnimationFrame(() => {
      progress.set(withTiming(1, { duration: reduceMotion ? FADE_MS : OPEN_MS, easing: easeSheet }))
    })
    return () => cancelAnimationFrame(frame)
  }, [progress, reduceMotion])

  const latestOnClosed = useRef(onClosed)
  useEffect(() => {
    latestOnClosed.current = onClosed
  })
  const finish = useCallback(() => latestOnClosed.current(), [])

  const close = useCallback(
    (flung = false) => {
      if (closing.current) return
      closing.current = true
      progress.set(
        withTiming(
          0,
          {
            duration: reduceMotion ? FADE_MS : CLOSE_MS,
            // A sheet thrown down is already moving, so it keeps its speed; otherwise it gathers speed as it leaves.
            easing: flung ? Easing.out(Easing.quad) : Easing.in(Easing.quad)
          },
          () => scheduleOnRN(finish)
        )
      )
    },
    [finish, progress, reduceMotion]
  )

  const panelRef = useRef<ComponentRef<typeof View>>(null)
  // Before the trap below moves focus into the panel.
  useEffect(() => (Platform.OS === "web" ? rememberFocus() : undefined), [])
  // Only while this is the screen in front: a page pushed over the drawer keeps its own keys.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "web") {
        const back = BackHandler.addEventListener("hardwareBackPress", () => {
          close()
          return true
        })
        return () => back.remove()
      }
      const panel: unknown = panelRef.current
      if (!(panel instanceof HTMLElement)) return
      const release = trapFocus(panel)
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") close()
      }
      document.addEventListener("keydown", onKeyDown)
      return () => {
        release()
        document.removeEventListener("keydown", onKeyDown)
      }
    }, [close])
  )

  const pan = usePanGesture({
    enabled: !side,
    activeOffsetY: 8,
    onUpdate: (event) => {
      "worklet"
      drag.set(Math.max(0, event.translationY))
    },
    onDeactivate: (event) => {
      "worklet"
      if (!event.canceled && (drag.get() > travel * DISMISS_DISTANCE || event.velocityY > DISMISS_VELOCITY)) {
        scheduleOnRN(close, true)
      } else {
        drag.set(withSpring(0, { duration: 320, dampingRatio: 1 }))
      }
    }
  })

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.get() * (1 - Math.min(drag.get() / travel, 1))
  }))
  const panelStyle = useAnimatedStyle(() => {
    const away = reduceMotion ? 0 : (1 - progress.get()) * travel
    return {
      opacity: reduceMotion ? progress.get() : 1,
      transform: [side ? { translateX: away } : { translateY: away + drag.get() }]
    }
  })
  const dividerStyle = useAnimatedStyle(() => ({ opacity: Math.min(scrolled.get() / 12, 1) }))

  const scrollerRef = useBlurOnDragScroll()
  const radius = theme.radius.xl
  const corners = side ? { borderRadius: radius } : { borderTopLeftRadius: radius, borderTopRightRadius: radius }

  return (
    <View style={{ flex: 1, justifyContent: "flex-end", alignItems: side ? "flex-end" : "stretch" }}>
      <AnimatedPressable
        // Keyboard and screen-reader users close with the button in the panel.
        accessible={false}
        focusable={false}
        aria-hidden
        onPress={() => close()}
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.color.overlay }, backdropStyle]}
      />
      <Animated.View
        ref={panelRef}
        role="dialog"
        aria-modal
        aria-label={title}
        accessibilityViewIsModal
        tabIndex={-1}
        style={[
          {
            backgroundColor: theme.color.background,
            ...corners,
            ...theme.shadow(3),
            ...(side
              ? {
                  width: Math.min(SIDE_WIDTH, window.width - 2 * SIDE_INSET),
                  height: window.height - 2 * SIDE_INSET - insets.top - insets.bottom,
                  marginRight: SIDE_INSET + insets.right,
                  marginBottom: SIDE_INSET + insets.bottom
                }
              : { maxHeight: window.height - Math.max(insets.top + 12, 44) })
          },
          // Focused when it opens, for the keyboard's sake; the ring around the whole panel says nothing.
          { outlineStyle: "none" } as object,
          panelStyle
        ]}
      >
        {/* The corners clip here, not on the panel, whose shadow iOS would clip with them. */}
        <View style={[{ flexShrink: 1, overflow: "hidden" }, side ? { flex: 1 } : null, corners]}>
          <GestureDetector gesture={pan}>
            {/* Web: dragging the header with a mouse would otherwise select its title. */}
            <View style={{ userSelect: "none" } as object}>
              {side ? null : (
                <View style={{ alignItems: "center", paddingTop: 8 }}>
                  <View style={{ width: 36, height: 5, borderRadius: 3, backgroundColor: theme.color.border }} />
                </View>
              )}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingLeft: theme.space.lg + 6,
                  paddingRight: theme.space.md,
                  paddingTop: side ? theme.space.lg : theme.space.sm,
                  paddingBottom: theme.space.md
                }}
              >
                <Text variant="title" accessibilityRole="header">
                  {title}
                </Text>
                <IconButton icon="close" label={t.common.close} tone="muted" size={36} onPress={() => close()} />
              </View>
              <Animated.View style={[{ height: 1, backgroundColor: theme.color.border }, dividerStyle]} />
            </View>
          </GestureDetector>
          <ScrollView
            ref={scrollerRef}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{
              paddingTop: theme.space.xs,
              paddingHorizontal: theme.space.lg,
              paddingBottom: theme.space.xl + (side ? 0 : insets.bottom),
              gap: theme.space.lg
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={keyboardDismissModeFor(Platform.OS)}
            automaticallyAdjustKeyboardInsets
            onScroll={(event) => scrolled.set(event.nativeEvent.contentOffset.y)}
            scrollEventThrottle={16}
          >
            {children}
          </ScrollView>
        </View>
      </Animated.View>
    </View>
  )
}
