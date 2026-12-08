import { Effect } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"

/** Where the host asks whether this process is up (fly.toml's check). */
export const LIVENESS_PATH = "/livez"

/**
 * Says the process is serving, and nothing more. The host polls it every few seconds, so
 * it must never query Postgres: any query keeps the Neon compute from suspending, and it
 * would bill around the clock for an idle app. `/health` (which counts the dictionary) is
 * for the app's Settings screen, asked only while someone is using it.
 */
export const LivenessRoute = HttpRouter.add("GET", LIVENESS_PATH, () =>
  Effect.succeed(HttpServerResponse.text("ok", { headers: { "cache-control": "no-store" } }))
)
