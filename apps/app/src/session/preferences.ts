import { useCallback, useEffect, useState } from "react"
import { type FuriganaMode, furiganaMode } from "../lib/furigana.ts"
import { storage } from "./storage"

const listeners = new Map<string, Set<(value: string | null) => void>>()

/** What storage held for each preference already read, so a screen opened later starts with it instead of the default. */
const known = new Map<string, string | null>()

/** A small persisted preference shared across screens, and whether the stored value has been read. */
export const usePreference = <A>(key: string, fallback: A) => {
  const [value, setValue] = useState<A>(() => {
    const raw = known.get(key)
    return raw == null ? fallback : (JSON.parse(raw) as A)
  })
  const [loaded, setLoaded] = useState(() => known.has(key))

  useEffect(() => {
    let active = true
    // An unreadable or corrupt value leaves the default in place.
    storage
      .get(`kotori.pref.${key}`)
      .then((raw) => {
        known.set(key, raw)
        if (active && raw !== null) setValue(JSON.parse(raw) as A)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true)
      })
    const listener = (raw: string | null) => setValue(raw === null ? fallback : (JSON.parse(raw) as A))
    const set = listeners.get(key) ?? new Set()
    set.add(listener)
    listeners.set(key, set)
    return () => {
      active = false
      set.delete(listener)
    }
  }, [key])

  const update = useCallback(
    (next: A) => {
      const raw = JSON.stringify(next)
      known.set(key, raw)
      storage.set(`kotori.pref.${key}`, raw).catch(() => {})
      listeners.get(key)?.forEach((listener) => listener(raw))
    },
    [key]
  )

  return [value, update, loaded] as const
}

/** When readings show above kanji, and how to change it. Shared by every `Furigana` and the setting. */
export const useFuriganaMode = () => {
  // Stored as a boolean before there were modes; `furiganaMode` reads either.
  const [stored, store, loaded] = usePreference<FuriganaMode | boolean>("furigana", "always")
  const setMode: (mode: FuriganaMode) => void = store
  return [furiganaMode(stored), setMode, loaded] as const
}
