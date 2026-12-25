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

- `index.html`: application shell, header, thumb-zone actions, dialogs, and
  accessible live region.
- `styles.css`: phone frame and responsive layouts.
- `app.js`: views, seeded practice sessions, synthesized sound, and progress.
- `puzzles.json`: curriculum source of truth for all eight chapters.
  Replace sentences and their exercises here; anchor chunks carry local
  `rule_tag` references, never chapter-specific mappings in game code.
- `sw.js` and `manifest.json`: offline caching and installation.
- `tests/app.spec.js` and `tests/helpers.js`: browser behavior and layout checks.
- `tests/screenshots.spec.js`: opt-in documentation screenshot capture.
- `tools/serve.mjs`: local static server that exercises subpath hosting.
- `.github/workflows/deploy-pages.yml`: tests and stages the static Pages site.

## Commands

Run commands from the repository root using Node 24, as specified by `.nvmrc`.

| Task | Command |
| --- | --- |
| Serve, without installing dependencies | `node tools/serve.mjs` |
| Restore test dependencies | `npm ci` |
| Install test browser and system dependencies | `npx playwright install --with-deps chromium` |
| Check JavaScript syntax | `npm run lint` |
| Run browser tests | `npm test` |
| Run application test file | `npm test -- tests/app.spec.js` |
| Run a focused test | `npm test -- tests/app.spec.js -g "completes time_frames"` |
| Run syntax and browser checks | `npm run check` |
| Regenerate documentation screenshots | `npm run screenshots` |

The local URL is <http://127.0.0.1:4173/KidsGames/>. Playwright starts the server
automatically; no pre-test build is needed. Screenshot generation is opt-in:
see [docs/README.md](docs/README.md).

## Change safeguards

- Keep changes focused and follow the existing plain-JavaScript style. Preserve
  unrelated work and update documentation directly affected by your changes.
- Preserve portrait layouts from 320 x 640 through 480 x 854, the 48px maximum
  header height, at least 48px tap targets, and at least 52px footer actions.
  Keep primary actions visible and prevent horizontal scrolling.
- Use relative `./` runtime asset URLs. Never hard-code `/KidsGames/` in runtime
  code; it is a local/test hosting path.
- When cached runtime resources change, increment the service-worker cache
  version. Add new runtime files to its precache and the Pages staging list.
  Delete only old caches with this application's prefix.
- Preserve French accents, punctuation, elision, agreement, valid repairs, and
  the chapter data constraints in the detailed repository guidance.
- Keep beginner-friendly vocabulary and a focused teaching purpose. Sentences
  may use up to fourteen words when context or a grammar contrast needs them;
  verify the smallest phone layout. Keep culture in the Rule drawer.
- Preserve nine-step solo practice sessions, repeatable daily seeds, rule
  feedback, and two-second anchor reminders. Do not add scores, stars,
  streaks, or penalties for mistakes or reminders.
- Keep progress local, allow play when storage is unavailable, and never persist
  unfinished sessions. Preserve the two-tap reset. Store completions
  and sound preference only; do not track review schedules or daily history.
- For behavior changes, run the smallest relevant existing test selection and
  syntax checks; add focused regression cases when needed. For layout or offline
  changes, include the relevant phone-fit or offline-completion tests. Report
  checks actually run and any blockers. Documentation-only edits need no browser
  tests.
