import { Platform } from "react-native"

/** Whether there is a pointer to hover with: a mouse or trackpad, not a finger. */
export const canHover =
  Platform.OS === "web" && typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches
