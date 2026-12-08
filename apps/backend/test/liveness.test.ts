import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HttpRouter } from "effect/http"
import { LIVENESS_PATH, LivenessRoute } from "../src/http/liveness.ts"

describe("GET /livez", () => {
  // The route's layer needs no services: the host's check can't reach the database through it.
  it.effect("answers without a database", () =>
    Effect.acquireUseRelease(
      Effect.sync(() => HttpRouter.toWebHandler(LivenessRoute, { disableLogger: true })),
      ({ handler }) => Effect.promise(() => handler(new Request(`http://api.test${LIVENESS_PATH}`))),
      ({ dispose }) => Effect.promise(dispose)
    ).pipe(
      Effect.flatMap((response) =>
        Effect.promise(() => response.text()).pipe(
          Effect.map((body) => {
            assert.strictEqual(response.status, 200)
            assert.strictEqual(body, "ok")
          })
        )
      )
    )
  )
})
