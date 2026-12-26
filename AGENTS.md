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

- `index.html`: application shell, contextual Chapters/Rule header, thumb-zone actions, dialogs, and
  accessible live region.
- `styles.css`: phone frame and responsive layouts.
- `app.js`: views, seeded practice sessions, synthesized sound, and progress.
- `puzzles.json`: curriculum source of truth for all eight chapters.
  Replace key sentences, English meanings, and concepts here; anchor chunks carry local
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
| Install test browser and system dependencies (only if missing and permitted) | `npx playwright install --with-deps chromium` |
| Check JavaScript syntax | `npm run lint` |
| Run browser tests | `npm test` |
| Run browser tests with installed Google Chrome | `npm run test:chrome` |
| Run application test file | `npm test -- tests/app.spec.js` |
| Run a focused test | `npm test -- tests/app.spec.js -g "completes time_frames"` |
| Run syntax and browser checks | `npm run check` |
| Regenerate documentation screenshots | `npm run screenshots` |
| Regenerate the complete screenshot gallery | `npm run screenshots:all` |

The local URL is <http://127.0.0.1:4173/KidsGames/>. Playwright starts the server
automatically; no pre-test build is needed. Screenshot generation is opt-in:
see [docs/README.md](docs/README.md).

When Chromium installation is denied but Google Chrome is installed, use
`npm run test:chrome -- tests/app.spec.js -g "completes time_frames"` for a
focused test. `PLAYWRIGHT_CHANNEL=chrome` also works with `npm run check` and
the screenshot scripts. Default commands still use Playwright's bundled
Chromium. Do not retry a denied installation or create temporary configs.

## Change safeguards

- Keep effort proportional to the request. For small fixes, inspect only the
  relevant files, implement directly, and run the smallest applicable checks.
  Do not launch subagents, broad audits, or unrelated refactors by default.
- Reuse installed test tooling and browsers; install dependencies or Chromium
  only when missing and permitted. Do not run the full browser suite or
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
- Preserve French accents, punctuation, elision, agreement, and
  the chapter data constraints in the detailed repository guidance.
- Keep beginner-friendly vocabulary and a focused teaching purpose. Sentences
  may use up to fourteen words when context or a grammar contrast needs them;
  verify the smallest phone layout. Keep culture in the Rule drawer.
- Preserve one study → hide → rebuild → reveal loop per chapter, using only
  the exact key sentence. Show English meanings and concept explanations.
  Before recall, allow the optional, skippable 3 x 3 sliding sentence puzzle:
  eight pieces, one empty cell, solvable legal-move shuffles, no completion award.
  Do not add mutations, detective exercises, or extra recall rounds.
  Preserve repeatable daily seeds and two-second anchor reminders.
  Home has no toolbar. Show sentence · 2s belongs in the recall footer and
  Game effects in Progress. Rule explains sentence chunks before collapsed related examples.
  Do not add scores, stars,
  streaks, or penalties for mistakes or reminders.
- Keep progress local, allow play when storage is unavailable, and never persist
  unfinished sessions. Preserve the two-tap reset. Store completions
  and sound preference only; do not track review schedules or daily history.
- For behavior changes, run the smallest relevant existing test selection and
  syntax checks; add focused regression cases when needed. For layout or offline
  changes, include the relevant phone-fit or offline-completion tests. Report
  checks actually run and any blockers. Documentation-only edits need no browser
  tests.
