# Petit Ancrage repository instructions

## Purpose and design approach

Petit Ancrage helps beginner learners around age 12 remember B.C. Core French
grammar through short, memorable example sentences. Keep its exact-sentence
study → hide → rebuild → reveal loop central; optional guided mini-games reinforce
chapter content, while low-pressure practice matters more than scores or streaks.
The app is offline-first and designed for small portrait phones, including
3-inch screens: support 320 × 640 through 480 × 854, prevent horizontal overflow,
keep primary actions visible, and use thumb-friendly controls.

## Cross-app consistency

Apply every shared style or UX change across Petit Ancrage, French Scroll,
Verb Memory, French Paths, and Word Garden; do not stop after updating one app. Reuse shared
presentation and interaction code when the same treatment fits all five. Keep
the teaching approach consistent—explicit small models, form-to-meaning links,
supported practice, explanatory feedback, retry, and independent retrieval—
while adapting activities to each app's purpose rather than forcing identical
screens. If an app needs a different treatment, preserve those principles and
document the reason. Include every affected app in focused validation.

## Learning design and definition of done

For every new or changed learning activity, start with a specific learner
objective and map its French content and communication purpose to the
[B.C. Core French curriculum](https://curriculum.gov.bc.ca/curriculum/languages/8/core-french)
at the appropriate grade. Use familiar, accurate French and meaningful context;
do not equate clicking through an activity with learning.

Apply Orton–Gillingham-informed principles: explicitly model one small pattern,
connect form to meaning, practise with support and feedback, revisit prior
patterns, and give learners a chance to apply the pattern independently.
Offer visual and optional spoken or tactile routes without making hearing,
speech or colour essential. Adapt these principles to French rather than
importing English phonics rules. This is not individualized, diagnostic OG
instruction or a substitute for a qualified teacher; do not claim treatment,
mastery, or proven learning gains from gameplay.

Make the learning action the game: a clear, age-respectful goal, meaningful
choices, immediate explanatory feedback, unlimited retries and agency without
timers, penalties, or pressure. A change is **done** only when:

- The objective, curriculum connection and correct model are documented;
  examples, translations, contrasts and feedback are reviewed for accuracy.
- A learner can move from model to supported practice to a meaningful
  independent retrieval or transfer challenge, with a way to retry and review.
- Focused tests cover correct and incorrect choices, feedback, retry and the
  complete loop; affected layouts fit the supported phones and work by
  keyboard, offline and without relying on colour or audio.
- The experience has been checked for clarity and enjoyment with representative
  learners when feasible; otherwise explicitly label learning and enjoyment
  outcomes as unvalidated rather than claiming effectiveness.

These are design and release criteria, not evidence that learning has improved.
See the [OG Academy's description of the approach](https://www.ortonacademy.org/resources/og-approach-principles-2/).

## Commands and cloud-agent environment

- Runtime is vanilla HTML/CSS/ES modules. There is **no application dependency
  and no build step**. Do not reintroduce React, Vite, CDNs, remote fonts/audio,
  or generated bundles.
- Serve: `node tools/serve.mjs` (or `npm run dev`), then open
  `http://127.0.0.1:4173/KidsGames/` for the app directory, or
  `http://127.0.0.1:4173/KidsGames/petit-ancrage/` for Petit Ancrage.
  The server deliberately tests subpath hosting.
- Test-only setup: Node 24 from `.nvmrc`; reuse installed dependencies or run
  `npm ci` if missing. In interactive sessions, check for installed Chrome first
  with `command -v google-chrome || command -v google-chrome-stable` and use it
  immediately; do not first attempt Chromium installation.
  Do not run `npx playwright install --with-deps chromium`, other browser-install
  commands, or system-dependency installation unless the user explicitly requests
  that installation in the current conversation. General test authorization is
  not browser-install authorization. If Chrome is absent, use already-installed
  bundled Chromium; if neither exists, report browser validation as blocked.
  Do not retry denied installations or create temporary configs.
- Syntax checks: `npm run lint`. Full Chrome checks:
  `PLAYWRIGHT_CHANNEL=chrome npm run check`.
- Preferred interactive browser suite: `npm run test:chrome`.
  Single file: `npm run test:chrome -- tests/app.spec.js`.
  Single test: `npm run test:chrome -- tests/app.spec.js -g "completes time_frames"`.
  Playwright launches the static server; there is no pre-test build.
  Default commands (`npm test`, `npm run check`) still use bundled Chromium
  without that selection; existing CI browser setup is unchanged.
- Regenerate documentation screenshots with installed Chrome:
  `PLAYWRIGHT_CHANNEL=chrome npm run screenshots`; see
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
  Restore missing test packages only as needed; browser/system-dependency
  installation requires an explicit current user request as described above.
- Documentation-only changes need no browser tests. For behavior changes, run
  syntax checks and the relevant tests together; include phone-fit tests for
  layout changes and offline completion for caching changes. Reserve
  `npm run check` for broad runtime changes or an explicit full-check request.
- Do not regenerate screenshots unless requested or updating documented
  captures. Prefer `npm run screenshots` (six representative images); reserve
  `npm run screenshots:all` for an explicitly requested full gallery.
  Avoid unrelated fixes, and stop after required validation.
- Routine repository reads/edits, local checks, test-tool installation, and
  working-branch commits/pushes are maintainer-authorized, subject to Copilot's
  actual permission settings. This is not authorization for merges,
  force-pushes, destructive operations, secrets, or repository/account settings.

## Architecture

- `word-garden/` adds thematic vocabulary, not the retired `word-families/`
  route. Its validated content owns bilingual words, objectives, B.C. Grades
  6–8 connections and sentence models. Study → meaning choices → three-pair
  matching → typed recall → sentence transfer is retryable; games are also
  selectable separately. It shares explanation and speech helpers, saves no
  learner state and uses only `word-garden-` caches. Pages staging awaits
  authorization.

- `french-scroll/` offers an endless, low-pressure one-card-at-a-time flip journey
  (topics follow each other and wrap, with a next-topic button) with
  optional listening and supported/typed pattern checks. It imports chapter
  validation, speech and DOM helpers and loads `petit-ancrage/puzzles.json`
  directly; do not duplicate its curriculum. It saves no reading or learner
  state. `topics.js` supplements missing B.C. Grades 6–8 content categories with
  validated bilingual models, vocabulary and checks; README documents the
  coverage and distinguishes illustrative vocabulary from curriculum mandates.
  Its scoped `french-scroll-` worker caches the shared assets and supplements without
  touching other app caches. Pages stages this directory alongside its shared
  Petit Ancrage resources.

- `verb-patterns/` contains Verb Memory: a no-scroll six-verb picker, translated
  sentence study, six mixed subject-switch rounds, progressively faded spelling
  supports for every subject, optional exact four-chunk building and
  independent six-subject retrieval. Recall flags record only first correct
  answers without help; misses/review clear the subject flag. Progress counts are
  snapshots, not mastery claims. Only recalled subject IDs per verb persist in
  `verb-patterns-recall-v1`; reset takes two taps and storage failure never blocks play.
  Its `content.js` owns verb forms, sentences, translations and word-family clues.
  All five apps use plain explanation lines without bullet markers or panels.
  Verb Memory alone compacts their spacing to prioritize changing forms.
  `branching-stories/` stays independent. They persist no answers
  and must not change anchor storage. The retired `word-families/` route is not
  staged; its old caches must not be deleted by other apps.
  French Paths uses linear stories with authored contextual sentence/phrase/word
  meanings. It automatically saves word/phrase exposure counts and independent
  French-to-English meaning-recall flags in `french-paths-memory-v1`, never answers.
  Count once per word or phrase per sentence visit, not per render or translation
  tap. Fade previously seen English help but always allow explicit translation.
  Views are not knowledge; misses or model review clear independent recall flags,
  supported retries do not earn them, and reset requires two taps.

- Root `index.html`, `directory.css`, `directory.js`, and `sw.js` provide the app
  directory. Its worker caches only directory files, never app routes, and leaves
  legacy `bc-french-anchor-` caches untouched. Every app's shared shell also
  registers this worker once its own worker is ready, so All French apps works
  offline after a direct install. Existing anchor progress keeps its
  origin-wide storage keys.
- `directory.webmanifest` and root PNGs give the directory its own install identity.
  Keep root `manifest.json` for legacy Ancrage installs; the directory's marked
  start URL bypasses the legacy standalone redirect.
- Anchor runtime filenames below are relative to `petit-ancrage/`.
- `index.html` defines the contextual Chapters/Rule header, view host, fixed thumb zone,
  two-second anchor overlay, accessible rule/progress dialog, and live region.
  `styles.css` owns the 480 × 854 phone frame and compact layouts.
- `app.js` owns navigation, practice controllers, the single-recall loop,
  and localStorage chapter completions and sound preference.
  `views.js` renders home, chapter entry, practice, and the original sentence
  after completion. `audio.js` owns the Web Audio synth; `shared/speech.js` (on-device
  speech) and `shared/speech-settings.js` (`createAppShell`) are shared by all five apps;
  `content.js` validates chapter data; `puzzle.js` owns deterministic local-date
  seeds, shuffles, and sentence pieces; `dom.js` shares escaped button markup.
  Navigation is identical across apps via `createAppShell`: the top-left control
  goes up one level (‹ Apps on an app's first screen) and ☰ Menu holds All French
  apps, Speech speed and app extras (`[data-menu-extras]`). French Scroll opens
  the Menu from its bottom bar to stay edge-to-edge. Do not add per-app settings
  dialogs or speech code. Home offers How to play and Progress. The two-second
  Show sentence reminder lives in the recall footer; Game effects lives in the Menu.
  Rule explains the current sentence first, with related clauses visible under
  More examples. Use plain, spaced instruction/example lines, larger examples
  and no bullet markers or panels, without relying on colour. French Scroll rules stay
  visible without flipping; meanings may still be flipped.
  All five apps use `explanationMarkup` from `petit-ancrage/dom.js` and
  `petit-ancrage/explanations.css` for learning rules, concepts, instructions and
  feedback. Sentence/semicolon boundaries form separate lines, colon-introduced details
  use larger bold examples, and parenthesized meanings get separate italic lines.
  Use the inherited system font throughout. Color only meaningful English cues:
  person (purple), action (orange), before/after/now (blue), and not/never
  (warm red); all cues are also bold, larger and underlined. Do not highlight
  generic instruction verbs such as use/keep. Preserve original wording and
  speech text; do not infer languages or bypass reveal gates.
  Start chapter runs the guided builder → word slide → optional pattern practice →
  proofreader → optional memory journey. Guided screens use Home/Rule/Anchor/Menu
  in the same 48px header. Standalone recall and sentence sliding remain available.
- `puzzles.json` is the curriculum source of truth. Eight chapters provide
  a plain-language learning goal, English meaning and concept explanation,
  and four role-tagged anchor chunks. `README.md` maps them to the official B.C. Core French Grades 6–8
  curriculum; single-object-pronoun placement is supported extension practice.
  Chapters are self-contained and replaceable: each anchor chunk includes a
  `rule_tag` pointing to its chapter's `rule_clauses`. Never add chapter-ID
  lookups to the game engine. Chapter totals follow the content file; retired
  completion IDs are preserved in storage but excluded from visible totals.
  Runtime validation rejects invalid content with a specific authoring error.
  Optional `vocabulary` entries have a unique local ID, exact chunk substring
  `surface`, English `meaning` and zero-based `chunk_index`. Rule groups these
  by chunk before More examples; hidden recall never renders this section.
- Each chapter has one study → hide → rebuild → reveal loop using only the
  exact key sentence. An optional, skippable 3 × 3 sliding puzzle before recall
  uses eight pieces of that sentence and one empty cell, shuffled by legal moves.
  It never awards completion or persists unfinished play. The separate guided
  journey adds chapter-authored bilingual four-chunk lock-in (5–6 bank tiles),
  an eight-piece whole-word/phrase 3 × 3 slide, two pattern sentences shown one
  at a time with two large word choices, immediate feedback and an always-visible Skip,
  Busted! notes, and optional six-pair 3 × 4 memory. Builder success completes
  the chapter; bonus rounds never block it. Daily is an optional picker with a repeatable local-date
  seed. Introductions and results show the English meaning and concept.
  Detailed rules and culture stay in the drawer. Guided word banks, slides,
  pattern ordering and memory decks use that seed.
- `sw.js` owns cache-first offline delivery with the `petit-ancrage-` cache
  prefix. The Pages workflow stages root directory files, `shared/`, and all four app
  directories into `_site`, without compiling. The icon maker at
  `petit-ancrage/tools/make-icons.html` generates that app's PNGs using Canvas.

## Coupled invariants

- Across the directory and every app, use
  system fonts and font sizes relative to the browser's default font size.
  Do not disable zoom or text scaling. Larger text must remain readable and
  usable on supported phones: allow content to scroll, prevent horizontal
  overflow, and keep primary actions accessible. Cover typography changes
  with cross-app browser-size, keyboard, small-screen and offline checks.
  Use a 112.5% root (100% for Verb Memory on short phones) and at least 1rem
  supporting text across apps. French Scroll
  uses 1.75rem sentences even on small phones; allow cards to scroll instead
  of reducing learning text.
- **Content first on small screens:** hide UI that is not needed right now.
  Give the learning content the screen; keep only controls for the current
  action visible. Move secondary items (app links, filters, settings, status,
  intro text) into a clearly labelled, keyboard-accessible menu or drawer, and
  remove redundant titles, copy and empty chrome. Errors and feedback must stay
  visible. Prefer a stable layout over bars that auto-hide while scrolling, and
  avoid nested scroll areas. French Scroll is the example: edge-to-edge cards,
  one bottom bar and a ☰ menu. Use icon buttons with accessible names for
  familiar actions (navigate, listen, flip, check, retry); keep visible text
  for answer choices and wherever an icon would be unclear.
- Treat 320 × 640 through 480 × 854 portrait as the primary screen budget.
  Use `100dvh`, a header no taller than 48px, tap targets at least 48px, and
  primary footer actions at least 52px. Never bury a CTA or allow horizontal
  scrolling. Keep recall rounds to four chunks (the optional grid has eight pieces), with rules/culture in drawers.
  `tests/helpers.js` checks view overflow and button positions.
- All runtime asset references, manifest start/scope/icon URLs, and service
  worker precache paths must be relative `./` URLs. Do not hard-code
  `/KidsGames/` into runtime code; it is only a local/test hosting path.
- Update `sw.js`'s precache list when adding runtime files. Bump
  `CACHE_NAME` in `sw.js` whenever cached resources change; it is the source of
  truth for the current release. The offline test reads it from the served worker,
  so do not hard-code release numbers in tests or documentation.
  Prune only this app's cache prefix; preserve other apps' caches on the origin.
  Preserve the full offline chapter-completion test.
- Every anchor `rule_tag` must exist in that chapter's `rule_clauses`.
  Original French punctuation, accents, elision, and agreement are part of
  the memorized sentence. English meanings must faithfully translate the anchor.
- Focus on memorizing example sentences. Standalone recall has no
  scores, stars, streaks, first-try accuracy, or reminder counts. Only Busted! has
  session-only streaks/points (+10 per mistake-free note, -1 per mistake, floor 0).
  Mistakes give
  memory-focused feedback, retries are unlimited, and two-second reminders are
  free. Show the original sentence, English meaning, and concept after recall,
  not a scorecard or fanfare.
  Optional Memory check retrieves the full French sentence from its English
  meaning without tiles. Accept case/whitespace/apostrophe typography and
  Unicode-equivalent accents, but require the correct words, order, accents
  and punctuation. Rule-assisted success is labelled; model review never
  awards success. Retry clears answers; results can repeat the guided games.
  Checks are session-only, never persisted or awarded chapter completion.
  "Recalled this time" is not a claim of mastery or lasting memory.
- Persistence key is `bc-french-anchor-progress-v1`. Save only chapter
  completions and sound preference, not scores, review schedules, or daily history.
  Ignore legacy stars/queue/history fields and drop them on the next save,
  preserving completions and sound. Guided mistakes use a separate
  `bc-french-proofreader-v1` queue of chapter_id/rule_tag/box/due records.
  Misses reset box 0 due now; later due successes advance through 1/3/7/14/30
  days, capped at box 5. Due proofreader rules go first. Never persist players,
  language, answers, scores or streaks. Reset clears both saves.
  Daily is an optional seeded puzzle picker,
  not a play schedule. Reset requires two separate taps.
  Storage failure must not prevent play. Unfinished sessions are not persisted.
- Keep content kid-friendly and Canadian Francophone context accurate. Do not
  add analytics, advertising, personal-data collection, or external services.
  Sentence speech uses native text-to-speech with on-device French voices only,
  preferring Canadian French. Offer speakers in study/results, Rule chunks and
  vocabulary, locked-in builders, correct pattern sentences and validated proofreader notes, not hidden recall
  or unfinished exercises. Stop playback on view changes and drawer open/close.
  Visible Rule explanations and French Scroll rule cards offer an
  optional on-device English reader, preferring Canadian English. Keep it out
  of hidden recall; retain separate French model pronunciation controls.
  Speech stays independent of the synthesized Sound effects preference.
  Speech settings offer 0.5×, 0.75× (default), 1× and 1.25× for French and English
  across all five apps. Save only this playback preference in the separate
  `kids-games-speech-rate-v1` key; do not add it to learner progress. Settings
  remain usable offline and for the session when storage fails.
  Sliding word/phrase cards also speak on tap using the same on-device French
  voices; only outlined cards beside the empty cell move. Never use isolated letters.
- Target beginner learners around age 12: at most fourteen space-separated words
  in anchors (contractions
  count as one; standalone punctuation does not count). Reuse familiar
  vocabulary and give each sentence a focused teaching purpose; never pad a
  sentence to fill four chunks. Use natural rhythm, repetition, and meaningful
  contrasts to make each grammar concept memorable. Keep the eight beginner
  concepts: time frames, liaison, avoir/être states, negation, questions,
  preferences/reasons, comparisons, and single-object-pronoun placement.
  Use at most one object pronoun per verb, never a two-pronoun cluster.
  Cultural names stay in the Rule drawer. English micro-rules use 12–24 words;
  details belong in rule clauses.
- Each chapter also requires `word_sentence` (EN/HE meanings, exact four anchor
  target tiles, 1–2 near-miss distractors), `pattern_match` (exactly two sentences,
  two choices, per-sentence explanations), `proofreader_cards` (at least one
  clean and one sabotaged note, 0–2 errors, three repairs per error), and six
  `memory_pairs`. Exercise `rule_tag` and zero-based `clause_index` must identify
  the same local clause. Pattern `valid_choice` may be a string or candidate array.
  Builder mistakes and the proofreader show only the matching clause; pattern
  choices show only the current sentence's short explanation. Accept any authored
  valid candidate; never require both/neither classification. Use RTL only for Hebrew meanings.
  Punctuation-space symbols are explicit conventions for these notes, not universal
  Canadian typography. All exercise buttons are at least 48px; memory text at least 14px.
  Proofreader notes must render in two or three token rows at 480 × 854,
  including repaired and feedback states; preserve phone-fit checks at 320 × 640.
