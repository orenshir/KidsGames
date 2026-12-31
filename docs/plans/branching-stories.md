# Phase 4: short choose-your-path stories

Status: baseline implemented in `branching-stories/`, after the vocabulary
and verb slices, and included in Pages staging.
This is a reading companion, not another required anchor recall mode.

The first story is **Un après-midi à Victoria**: seven scenes, two endings,
and familiar actions in a park and library. Sentence and choice translations
are authored locally. Reading and toggle state stay in memory only.

## First story

Build one original, kid-friendly French story with approximately six to eight
short scenes and two or three endings. Use familiar vocabulary and grammar
from the accepted baselines in a natural Canadian Francophone context.

Each non-ending scene has one or two short sentences and two meaningful,
clearly labelled choices. Branches may reconverge to limit authoring work.
Keep the first story acyclic so every route reaches an ending; avoid branches
that are secretly grammar tests or punish an unfamiliar word.

Endings offer "Read again" and "Choose another path", not a score.
No timers, penalties, combat mechanics, or required memorization checks.

## Sentence translation interaction

- Put a visible "Show English" button directly beneath each French sentence.
- Reveal its authored translation inline while keeping French visible.
- Change the label to "Hide English"; no automatic dismissal or timer.
- Provide the same independent translation toggle for each choice.
- Revealing a choice translation must not select or navigate that choice.
- Use separate semantic controls, never a button nested inside a choice button.
- Expose expanded state and the translation relationship accessibly.
- Keep translation focus stable and announce the change without reading the
  entire scene again.

Translations stay open until explicitly hidden or the reader leaves the scene.
When returning to a scene within the same reading session, restore its toggle
states. Reading state is in memory only for the first version; reload restarts
the story and must not affect any companion's progress.

Do not gate translations behind long presses, tiny word targets, currency,
completion, or settings. Prefer natural sentence translations over literal
word-by-word substitution. No network translation service.

## Proposed story schema

| Object | Fields |
| --- | --- |
| Story | `id`, `title`, `summary`, `start_scene_id`, `scenes` |
| Scene | `id`, `sentences`, `choices`, optional `ending_label` |
| Sentence | `id`, `fr`, `en` |
| Choice | `id`, `fr`, `en`, `next_scene_id` |

IDs are stable. Scene IDs are unique per story; sentence and choice IDs are
unique within their scene. A sentence is a complete display unit with its own
authored translation. Non-ending scenes have exactly two choices. Endings
have no choices and a nonempty `ending_label`; replay controls are app UI,
not story edges.

Validation must reject missing translations, duplicate IDs, broken target
references, an invalid start scene, unreachable scenes, and cycles in the
first story format. Every reachable route must terminate at an ending.
Content errors should identify the story, scene, and offending field.

## Phone layout and navigation

Use a header at most 48px high and a single scrollable reading column.
Translation expansion may increase vertical length; it must not clip choices
or introduce horizontal scrolling. All controls must remain reachable at
480 x 854 and 320 x 640, including with every translation open.

Provide Back to the previous scene and a clear way to leave the story.
Browser Back should follow reading history without losing the current
in-memory path; replay clears that path. Reset reading-column scroll on
forward scene navigation and place focus at the new scene heading.

Optional device speech can follow later. Reading, branching, and translation
must work without a French voice or any network connection.

## Implementation slices

1. Author and review the complete first story, including every choice and
   translation, before building a wider library.
2. Implement schema validation, scene rendering, and ending/replay behavior.
3. Add sentence and choice translation toggles plus navigation state.
4. Add scoped offline delivery and independent install metadata.
5. Validate every route, translation control, and smallest-phone layout.

Do not add story editing, procedural plots, cloud saves, a vocabulary queue,
or cross-app progress synchronization to the first version.

## Acceptance criteria

- [x] All routes from the start reach an authored ending; all scenes are reachable.
- [x] Every French sentence and choice has an authored, checked English translation.
- [x] Every translation can be shown and hidden independently without navigation.
- [x] French remains visible and translations never auto-dismiss.
- [x] Back restores the previous scene and its in-session translation states.
- [x] Replay clears reading history; reload starts fresh without corrupting saves.
- [x] After initial caching, every branch, ending, and translation works offline.
- [x] All-expanded translations fit without horizontal overflow or trapped controls.
- [x] Semantic controls support keyboard translation, choices, Back and replay.
- [x] Other apps' caches, storage, and installations remain unaffected.
