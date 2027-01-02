# Agent instructions

These instructions apply throughout this repository. Before changing code, read
[the detailed repository guidance](.github/copilot-instructions.md) for the
curriculum, gameplay, persistence, layout, and offline-delivery invariants.
Keep these documents consistent when changing those conventions.

## Project and file map

Petit Ancrage is an offline-first B.C. Core French learning PWA for small
portrait screens. The runtime is vanilla HTML, CSS, and ES modules, with no
application dependencies or build step. Do not introduce frameworks, bundlers,
CDNs, remote fonts/audio, analytics, accounts, or external services.

The app helps beginner learners (around age 12) remember useful French grammar
through short, memorable example sentences. Keep the sentence-centered study →
hide → rebuild → reveal loop primary; optional guided mini-games reinforce the
same chapter content without making bonus rounds or scores the goal. Design for
small portrait phones (320 × 640 through 480 × 854, including 3-inch screens),
with visible primary actions, no horizontal overflow, and thumb-friendly controls.

## Cross-app consistency

Apply shared style and UX changes to Petit Ancrage, French Scroll, Verb Memory,
French Paths, and Word Garden—not just the first app touched. Reuse shared UI mechanisms
where practical. Keep teaching principles consistent (explicit models,
form-to-meaning links, supported practice, explanatory feedback, retry, and
independent retrieval), but adapt the interaction to each app's purpose. If an
app needs a different treatment, preserve the principles and document why.
Validate every affected app.

## Learning definition of done

Follow the learning design and release criteria in
[the detailed guidance](.github/copilot-instructions.md#learning-design-and-definition-of-done):
map a specific objective to B.C. Core French, use accurate meaningful examples,
and apply OG-informed explicit, structured, cumulative instruction adapted to
French. Design an enjoyable, low-pressure game around meaningful choices,
feedback, retry and independent retrieval or transfer. Verify the complete
loop, accessibility, phone fit and offline use; check clarity and enjoyment
with representative learners when feasible, and identify unvalidated outcomes.
Do not present the app as individualized OG intervention or claim mastery or
learning gains from completion alone.

- Root `index.html`, `directory.css`, `directory.js`, and `sw.js`: app directory,
  with an offline cache limited to its own files. Do not intercept app routes or
  delete legacy anchor caches. Every app's shared shell also registers it after
  the app's own worker is ready, so All French apps works offline.
- `directory.webmanifest` and root PNGs give the directory its own install identity.
  Keep root `manifest.json` for legacy Ancrage installs; the directory's marked
  start URL bypasses the legacy standalone redirect.
- Anchor runtime files below live in `petit-ancrage/`.
- `petit-ancrage/index.html`: application shell, contextual Chapters/Rule header, thumb-zone actions, dialogs, and
  accessible live region.
- `styles.css`: phone frame and responsive layouts.
- `app.js`: navigation, practice controllers, and local chapter/rule-review progress.
  `views.js` renders the screens; `audio.js` owns synthesized effects;
  `shared/speech.js` (speech engine) and `shared/speech-settings.js` (`createAppShell`) are shared by all apps;
  `content.js` validates chapters; `puzzle.js` owns seeded shuffles and sentence
  pieces; `dom.js` shares selectors and escaped button markup.
- `puzzles.json`: curriculum source of truth for all eight chapters.
  Replace key sentences, English meanings, and concepts here; anchor chunks carry local
  `rule_tag` references, never chapter-specific mappings in game code.
- `sw.js` and `manifest.json`: offline caching and installation.
- `tests/app.spec.js`: core recall and navigation checks. Speech, sliding,
  content, layout, and progress checks live in their matching `tests/*.spec.js`
  files; `tests/helpers.js` shares phone-fit and puzzle-solving helpers.
- `tests/screenshots.spec.js`: opt-in documentation screenshot capture.
- `tools/serve.mjs`: local static server that exercises subpath hosting.
- `verb-patterns/`: Verb Memory, merging verb forms and word-family clues into
  translated sentence games: six mixed subject rounds, progressively faded
  spelling supports, optional sentence building and independent recall.
  Its explanations use shared plain-line markup with locally compact spacing.
  The retired `word-families/` route is not staged.
  `branching-stories/` remains independent. They save no
  answers or anchor progress; Verb Memory saves only recalled subject IDs per verb
  in `verb-patterns-recall-v1`. Cache prefixes remain isolated.
  French Paths now reads three linear stories, offers sentence/phrase/word
  translations and saves automatic exposure counts and independent French-to-English
  meaning-recall flags only in `french-paths-memory-v1`. No answers are saved.
- `.github/workflows/deploy-pages.yml`: tests and stages the static Pages site.
- `french-scroll/`: endless topic-by-topic card-flip journey sharing Petit Ancrage chapter data,
  validators and on-device speech. `topics.js` adds validated bilingual models
  and vocabulary for all B.C. Grades 6–8 content categories; README maps them.
  Optional supported/typed pattern checks never
  save progress. Its `french-scroll-` worker caches shared assets too. Pages
  stages it alongside Petit Ancrage.
- `word-garden/`: thematic vocabulary with bilingual study, meaning choices,
  three-pair matching, typed recall and sentence transfer. `content.js` validates
  curriculum-linked models. It shares explanation and speech helpers, stores no
  learner state and prunes only `word-garden-` caches. The retired
  `word-families/` route stays retired. Pages staging awaits authorization.

## Commands

Run commands from the repository root using Node 24, as specified by `.nvmrc`.

| Task | Command |
| --- | --- |
| Serve, without installing dependencies | `node tools/serve.mjs` |
| Restore test dependencies | `npm ci` |
| Check JavaScript syntax | `npm run lint` |
| Run browser tests with installed Google Chrome (preferred in interactive sessions) | `npm run test:chrome` |
| Run browser tests with already-installed bundled Chromium | `npm test` |
| Run application test file with installed Chrome | `npm run test:chrome -- tests/app.spec.js` |
| Run a focused test with installed Chrome | `npm run test:chrome -- tests/app.spec.js -g "completes time_frames"` |
| Run syntax and browser checks with installed Chrome | `PLAYWRIGHT_CHANNEL=chrome npm run check` |
| Regenerate documentation screenshots with installed Chrome | `PLAYWRIGHT_CHANNEL=chrome npm run screenshots` |
| Regenerate the complete screenshot gallery with installed Chrome | `PLAYWRIGHT_CHANNEL=chrome npm run screenshots:all` |

The local app directory is <http://127.0.0.1:4173/KidsGames/>; Petit Ancrage is at
<http://127.0.0.1:4173/KidsGames/petit-ancrage/>. Playwright starts the server
automatically; no pre-test build is needed. Screenshot generation is opt-in:
see [docs/README.md](docs/README.md).

In interactive agent sessions, check for existing Google Chrome first with
`command -v google-chrome || command -v google-chrome-stable`, then use the
Chrome commands above immediately. Do not first try a Chromium installation.
Do not run `npx playwright install --with-deps chromium`, other browser-install
commands, or system-dependency installation unless the user explicitly requests
that installation in the current conversation. General permission to run tests
is not permission to install a browser.

If Chrome is absent, use already-installed bundled Chromium with `npm test`.
If neither browser is available, report browser validation as blocked; do not
attempt installation, retry a denied installation, or create temporary configs.
Default package scripts still use bundled Chromium unless Chrome is selected;
the existing CI browser setup is unchanged.

## Change safeguards

- All apps and the directory must use system fonts and respect browser default
  font size and zoom. Use scalable font sizes, allow content to scroll when
  enlarged, prevent horizontal overflow, and keep primary actions accessible
  on supported phones. Test the affected routes, including offline and keyboard
  use; `tests/typography.spec.js` covers the shared requirement.
  Keep supporting text at least 1rem on a 112.5% root (100% for Verb Memory
  on short phones). French Scroll sentences stay at 1.75rem on small phones.
- Keep effort proportional to the request. For small fixes, inspect only the
  relevant files, implement directly, and run the smallest applicable checks.
  Do not launch subagents, broad audits, or unrelated refactors by default.
- Reuse installed test tooling and browsers; restore missing test packages only
  when needed. Browser/system-dependency installation requires an explicit user
  request as described above. Do not run the full browser suite or
  regenerate documentation screenshots for every task. Use full checks for broad runtime changes and
  screenshots only when requested or when updating the documented captures.
- When screenshots are needed, use the six-image representative run by default;
  use `npm run screenshots:all` only for an explicitly requested full gallery.
- The maintainer authorizes routine repository reads and edits, local checks,
  test-tool installation, and commits/pushes to working branches. Copilot's
  permission settings still enforce approval; these instructions do not grant
  tool permissions. Do not extend this scope to merges, force-pushes,
  destructive operations, secrets, or repository/account settings.
- Once the requested change and required validation are complete, stop.
- Keep changes focused and follow the existing plain-JavaScript style. Preserve
  unrelated work and update documentation directly affected by your changes.
- On small screens, hide UI that is not needed for the current action; move
  secondary items into a menu or drawer. See "Content first on small screens"
  in `.github/copilot-instructions.md`.
- Preserve portrait layouts from 320 x 640 through 480 x 854, the 48px maximum
  header height, at least 48px tap targets, and at least 52px footer actions.
  Keep primary actions visible and prevent horizontal scrolling.
- Use relative `./` runtime asset URLs. Never hard-code `/KidsGames/` in runtime
  code; it is a local/test hosting path.
- When cached runtime resources change, increment the service-worker cache
  version. Add new runtime files to its precache and the Pages staging list.
  Delete only old caches with this application's prefix.
  The offline test reads the current cache name from `sw.js`; do not hard-code
  release numbers in tests or documentation.
  Each app uses its own worker version and cache prefix. Pages staging includes
  all four app directories and `shared/` alongside the root directory files. Petit Ancrage uses
  `petit-ancrage-` caches; legacy `bc-french-anchor-` caches remain untouched.
- Preserve French accents, punctuation, elision, agreement, and
  the chapter data constraints in the detailed repository guidance.
  Optional chapter vocabulary uses unique IDs, exact chunk substrings, English
  meanings and zero-based chunk indices. Show it in Rule, not hidden recall.
- Keep beginner-friendly vocabulary and a focused teaching purpose. Sentences
  may use up to fourteen words when context or a grammar contrast needs them;
  verify the smallest phone layout. Keep culture in the Rule drawer.
- Preserve one study → hide → rebuild → reveal loop per chapter, using only
  the exact key sentence. Show English meanings and concept explanations.
  Before recall, allow the optional, skippable 3 x 3 sliding sentence puzzle:
  eight pieces, one empty cell, solvable legal-move shuffles, no completion award.
  Start chapter separately offers the guided bilingual word builder → eight-piece word
  slide → optional pattern practice → Busted! proofreader → optional 3 × 4 memory.
  Pattern practice shows one of two authored sentences at a time, with two large
  word choices, immediate feedback, a short explanation, and an always-visible Skip.
  Accept any authored valid candidate; never require both/neither classification.
  Correct sentences can be spoken with the on-device French voice.
  Visible Rule explanations and French Scroll rule cards also offer
  an optional on-device English reader; never expose it during hidden recall.
  Preserve the standalone loop as an alternative. Builder lock-in saves completion;
  bonus rounds never block progress. Guided data lives in each chapter, with local
  rule_tag/clause_index references and no chapter-ID mappings.
  Preserve repeatable daily seeds and two-second anchor reminders.
  Speech settings share 0.5×, 0.75× (default), 1× and 1.25× playback across all
  five apps in the separate `kids-games-speech-rate-v1` key, never learner progress.
  Keep settings available offline and usable for the session when storage fails.
  Memory check is an optional no-tile full-sentence check from the English
  meaning. Preserve words, accents and punctuation while accepting case,
  whitespace, apostrophe typography and Unicode-equivalent accents. Rule
  review labels success as assisted; model review never awards success.
  Retry clears the attempt. Games can repeat from results. Checks and answers
  are session-only, never persisted or counted as mastery/completion.
  Navigation is identical across apps via `createAppShell`: the top-left control
  goes up one level (‹ Apps on an app's first screen) and ☰ Menu holds All French
  apps, Speech speed and app extras (`[data-menu-extras]`). French Scroll opens
  the Menu from its bottom bar. Do not add per-app settings dialogs or speech code.
  Show sentence · 2s belongs in the recall footer and Game effects in the Menu. Rule explains sentence chunks before always-expanded
  related examples. Use plain, spaced instruction/example lines with larger,
  contrasting example text, without bullet markers or panels; French Scroll rules stay visible without flipping.
  Apply `explanationMarkup` from `petit-ancrage/dom.js` and the shared
  `petit-ancrage/explanations.css` to learning explanations across all five apps,
  including concepts, instructions and feedback. Keep original speech text and
  the existing model-reveal gates; do not infer languages from prose.
  Guided exercises and Busted! use the same-height Home/Rule/Anchor/Menu header.
  Sliding cards contain whole words or phrases, never isolated letters. Every card
  speaks on tap using an on-device French voice; only outlined neighbouring cards move.
  Busted! alone has session-only streaks/points and gentle -1 mistake penalties
  (floor 0); never penalize anchor reminders or standalone recall.
  Daily seeds every guided shuffle.
- Keep progress local, allow play when storage is unavailable, and never persist
  unfinished sessions. Preserve the two-tap reset. Store completions
  and sound preference only in the anchor save; do not track daily history.
  A separate `bc-french-proofreader-v1` save holds only rule-review queue records
  (chapter_id, rule_tag, box, due). Builder, pattern and proofreader mistakes
  reset a rule to box 0; later due successes advance 1/3/7/14/30 days, capped at 5.
  Reset clears both saves. Never persist language, answers, scores or streaks.
- For behavior changes, run the smallest relevant existing test selection and
  syntax checks; add focused regression cases when needed. For layout or offline
  changes, include the relevant phone-fit or offline-completion tests. Report
  checks actually run and any blockers. Documentation-only edits need no browser
  tests.
