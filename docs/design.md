# Petit Ancrage design

## Runtime shape

The app is vanilla HTML, CSS and ES modules. `index.html` owns the shell,
header, view, thumb-zone footer and drawers. `app.js` owns session state,
navigation and the action dispatcher. `views.js` renders screen HTML, `dom.js`
provides safe markup helpers and `audio.js` isolates synthesized effects.
`shared/speech.js` (on-device speech) and `shared/speech-settings.js` (`createAppShell`:
up-one-level control, Menu and speech speed) are shared by all five apps.

`puzzles.json` is the only chapter curriculum source. `content.js` validates
its schema and local rule references. `puzzle.js` provides deterministic seeds,
shuffles and sliding-puzzle helpers. `progress.js` owns progress normalization,
localStorage access and proofreader scheduling.

## State model

Top-level state separates persistent and session data:

- persistent: chapter completion IDs and the sound-effects preference;
- session: current chapter, navigation screen, recall/bonus round and proof
  streak/points;
- proofreader review queue: chapter ID, rule tag, spaced box and due timestamp.

No unfinished round or written answer is saved. Browser history snapshots screen
state without persisting partial attempts.

## Rendering

`paint()` centralizes view/footer replacement, speech shutdown, history
recording and focus recovery. Screens are data-driven by the current chapter,
with no chapter-ID branches. Buttons carry `data-action` and optional indices;
the single document click dispatcher routes actions to the appropriate
controller.

HTML uses `escape()` for authored text and DOM property APIs for runtime
input. Drawer content is the only scroll region alongside the main view for
small phones.

## Storage

`progress.js` is an adapter around `localStorage`. Load and save functions return
an availability flag so the UI can degrade to session-only mode without throwing.
Malformed progress is normalized on load/save and legacy gamification fields are
dropped.

Proofreader entries are validated by shape and capped at box 5. Scheduling is
pure except for the caller-provided `now`; the UI receives and persists the
result.

## Offline delivery

`petit-ancrage/sw.js` cache-first serves only its registration scope. A runtime
change adds or removes a precache entry and increments `CACHE_NAME`. Activation
deletes only old `petit-ancrage-` caches. The offline test verifies cache
pruning and a complete chapter session.

## Testing

- `tests/content.spec.js` covers content replacement and authoring errors.
- `tests/app.spec.js` covers the recall loop and browser history.
- `tests/journey.spec.js`, `sliding.spec.js`, `proofreader.spec.js` and
  `progress.spec.js` cover guided activities and persistence.
- `tests/layout.spec.js`, `typography.spec.js` and `speech.spec.js` cover phone
  fit, enlarged text and optional voices.
- Pure progress behavior should use small model tests so scheduling and
  storage normalization do not depend on a browser UI.

## Change boundaries

Extract shared code only when two or more independent apps demonstrate the same
stable need. Keep chapter, progress and companion concerns separate. Updating
runtime assets requires the cache bump and precache entry. Updating content
requires directly matching requirements and tests, not a game-engine migration.
