# Kotori — Coding Standards

## Closed sets and lifecycles

A status, kind or state is a closed set. `apps/backend/src/features/enrichment/jobs.ts` (the job lifecycle) and `enrichmentStatus` are the worked example.

- **Match exhaustively**: give every member its own case, so a new member fails to compile until it is given a meaning. Use `Match.value(x).pipe(..., Match.exhaustive)` where the decision is an expression, a `switch` with every case listed elsewhere (`typescript/switch-exhaustiveness-check` treats a `default` as covering nothing). For a union that carries data, `Schema.TaggedUnion` and its `match`.
- **Type by the set**: derive the type from its schema or table (`(typeof jobs.$inferSelect)["status"]`), so the compiler knows the members.
- **Name absence**: "no job yet" is a state with its own case and its own wire value (`unrequested`).
- **One transition table per lifecycle**: every move, the states it is made from and the state it leads to, in one place (`MOVES`); queries apply the table.

## Furigana

`Furigana` (`apps/app/src/components/Furigana.tsx`) is the one place a reading is set above kanji. `ExampleRow`, `PhraseCard` and `Headword` are the worked examples.

- **Pass the reading, not markup**: a sentence gives `furigana`, the inline `{漢字|かんじ}` notation; a single word gives `reading`, or goes through `Headword`.
- **Readings sit on kanji only**: `alignReading` in `@kotori/language` splits a word from its reading (`{食|た}べる`), and `Furigana` applies it to every annotation, so a caller never aligns by hand.
- **The setting decides when readings show**: `useFuriganaMode` is `always`, `hover` or `off`, and `Furigana` follows it. Where a word's reading is written beside it instead, ask `readingBeside`.
