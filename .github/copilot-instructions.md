# Petit Ancrage repository instructions

## Commands and cloud-agent environment

- Runtime is vanilla HTML/CSS/ES modules. There is **no application dependency
  and no build step**. Do not reintroduce React, Vite, CDNs, remote fonts/audio,
  or generated bundles.
- Serve: `node tools/serve.mjs` (or `npm run dev`), then open
  `http://127.0.0.1:4173/KidsGames/`. The server deliberately tests subpath hosting.
- Test-only setup: Node 24 from `.nvmrc`, `npm ci`, then
  `npx playwright install --with-deps chromium`.
- Syntax checks: `npm run lint`. Full checks: `npm run check`.
- Browser suite: `npm test`. Single file: `npm test -- tests/app.spec.js`.
  Single test: `npm test -- tests/app.spec.js -g "completes time_frames"`.
  Playwright launches the static server; there is no pre-test build.
- Regenerate documentation screenshots: `npm run screenshots`; see
  `docs/README.md`. The screenshot suite is opt-in and writes real PNGs.
- `.github/workflows/copilot-setup-steps.yml` must contain the single
  `copilot-setup-steps` job and live on default branch `main`. It restores
  locked test dependencies and cached headless Chromium (including system
  dependencies on every run), then checks syntax and runs the
  manifest/subpath smoke test. Sandbox sessions use the commands above.

## Proportional task execution

- Small requests need focused investigation, a direct change, and the smallest
  relevant validation, not a repository-wide audit or delegated work.
- Reuse available dependencies and browsers instead of reinstalling them.
- Documentation-only changes need no browser tests. For behavior changes, run
  syntax checks and the relevant tests together; include phone-fit tests for
  layout changes and offline completion for caching changes. Reserve
  `npm run check` for broad runtime changes or an explicit full-check request.
- Do not regenerate screenshots unless requested or updating documented
  captures. Prefer `npm run screenshots` (six representative images); reserve
  `npm run screenshots:all` (70 images) for an explicitly requested full gallery.
  Avoid unrelated fixes, and stop after required validation.
- Routine repository reads/edits, local checks, test-tool installation, and
  working-branch commits/pushes are maintainer-authorized, subject to Copilot's
  actual permission settings. This is not authorization for merges,
  force-pushes, destructive operations, secrets, or repository/account settings.

## Architecture

- `index.html` defines the four-control header, view host, fixed thumb zone,
  two-second anchor overlay, accessible rule/progress dialog, and live region.
  `styles.css` owns the 480 × 854 phone frame and compact layouts.
- `app.js` renders home, chapter entry, practice, and the original sentence
  after completion. It owns mode selection, deterministic local-date seeds,
  Web Audio synth, and localStorage chapter completions and sound preference.
- `puzzles.json` is the curriculum source of truth. Eight chapters provide
  a plain-language learning goal for the chapter introduction,
  four role-tagged anchor chunks, four mutation rounds, and three detective
  cards. `README.md` maps them to the official B.C. Core French Grades 6–8
  curriculum; single-object-pronoun placement is supported extension practice.
  Chapters are self-contained and replaceable: each anchor chunk includes a
  `rule_tag` pointing to its chapter's `rule_clauses`. Never add chapter-ID
  lookups to the game engine. Chapter totals follow the content file; retired
  completion IDs are preserved in storage but excluded from visible totals.
  Runtime validation rejects invalid content with a specific authoring error.
- Anchor sessions have exactly nine steps: lock-in, four mutations, three
  detective decisions, and sentence recall. Detective sessions have three shuffled
  passes of the same two-valid/one-sabotaged message set. Both modes are solo;
  daily sessions use a repeatable local-date seed. Chapter introductions show
  the learning goal, rule, example, and four chunks; culture stays in the drawer.
- `sw.js` owns cache-first offline delivery. The Pages workflow stages only
  runtime files and `tools/make-icons.html` into `_site`, without compiling.
  The icon maker generates the real root PNGs using Canvas.

## Coupled invariants

- Treat 320 × 640 through 480 × 854 portrait as the primary screen budget.
  Use `100dvh`, a header no taller than 48px, tap targets at least 48px, and
  primary footer actions at least 52px. Never bury a CTA or allow horizontal
  scrolling. Keep active rounds to four chunks, with rules/culture in drawers.
  `tests/helpers.js` checks view overflow and button positions.
- All runtime asset references, manifest start/scope/icon URLs, and service
  worker precache paths must be relative `./` URLs. Do not hard-code
  `/KidsGames/` into runtime code; it is only a local/test hosting path.
- Update `sw.js`'s precache list when adding runtime files. Bump
  the `bc-french-anchor-v8` cache version whenever cached resources change.
  Prune only this app's cache prefix; preserve other apps' caches on the origin.
  Preserve the full offline chapter-completion test.
- Mutation `answers` and `options` have four matching positions, with exactly
  three distinct options each and the answer included. `affected` indexes
  identify initially pulsing bars; unaffected bars begin correct and locked.
  Every `rule_tag` must exist in that chapter's `rule_clauses`.
- Each detective set has exactly two valid cards and one invalid card. An
  invalid card needs a valid `broken_index`, a `correction`, and a rule tag.
  Its repair must yield grammatical French. Original French punctuation,
  accents, elision, and agreement are part of the exercise.
- Focus on memorizing example sentences, not gamification. Do not track or show
  scores, stars, streaks, first-try accuracy, or reminder counts. Mistakes give
  rule feedback, retries advance normally, and two-second reminders are free.
  Show the original sentence after completion, not a scorecard or fanfare.
- Persistence key is `bc-french-anchor-progress-v1`. Save only chapter
  completions and sound preference, not scores, review schedules, or daily history.
  Ignore legacy stars/queue/history fields and drop them on the next save,
  preserving completions and sound. Daily is an optional seeded puzzle picker,
  not a play schedule. Reset requires two separate taps.
  Storage failure must not prevent play. Unfinished sessions are not persisted.
- Keep content kid-friendly and Canadian Francophone context accurate. Do not
  add analytics, advertising, personal-data collection, or external services.
- Target beginner learners around age 12: at most fourteen space-separated words
  in anchors, correct variations, and repaired detective messages (contractions
  count as one; standalone punctuation does not count). Reuse familiar
  vocabulary and give each sentence a focused teaching purpose; never pad a
  sentence to fill four chunks. Use meaningful context and distinct mutations
  to cover the chapter's core contrasts, not just subject swaps. Teach present,
  past, and future forms, avoir/être and state agreement, negative elision and
  articles, question meanings, reasons, comparison agreement, and direct versus
  indirect pronouns. Use only one object pronoun at a time. Cultural names stay
  in the Rule drawer. Micro-rules use 12–24 words; details belong in rule clauses.
