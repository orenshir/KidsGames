# Phase 1: anchor vocabulary baseline

Status: implemented for all eight chapters. Depends on the existing app.

## Goal and non-goals

Help learners understand the words inside their memorized sentences without
adding another required task. Preserve the exact four-chunk
study -> hide -> rebuild -> reveal loop, optional sliding puzzle, free
two-second reminders, chapter IDs, French anchors, and existing meanings.

No new home mode, alternate sentence, vocabulary quiz, review queue, or
additional persisted learner data.

## Proposed chapter schema

Add an optional `vocabulary` array to each chapter in `puzzles.json`.
Example entry for the current Feelings & states anchor:

```json
{
  "vocabulary": [
    {
      "id": "hungry",
      "surface": "J'ai faim",
      "meaning": "I'm hungry",
      "chunk_index": 0
    }
  ]
}
```

Contract:

- `id`: nonempty stable string, unique within the chapter.
- `surface`: nonempty exact substring of the referenced chunk, preserving
  French spelling, accents, case, and punctuation.
- `meaning`: nonempty English translation of that word or expression in context.
- `chunk_index`: zero-based integer referencing an existing `anchor_chunks`
  entry. An expression must fit within that chunk in this first version.
- The array may be omitted or empty; existing chapters remain valid.
- Reject malformed entries with the existing location-specific authoring
  error pattern, rather than silently dropping invalid content.

Start with two or three useful entries per chapter where appropriate; do not
pad every chapter to a fixed count. Prefer expressions such as "J'ai faim"
over literal isolated-word glosses when the expression carries the meaning.
Keep `rule_tag` references unchanged and local to their chapter.

## UI diff

1. Keep the home, chapter entry, recall footer, and completion behavior unchanged.
2. In the Rule drawer, group a compact Vocabulary section by sentence chunk,
   after current-sentence explanations and before collapsed related examples.
3. Show each French expression beside or above its English meaning. Use
   ordinary readable text, not tiny tappable words.
4. Do not expose vocabulary meanings during hidden recall. Preserve the
   existing whole-sentence meaning on study/results.

This drawer-first baseline avoids crowding the phone frame. A later
study/results shortcut may open the same vocabulary section, but should not
duplicate content or add a new exercise.

## Follow-on refinements, not baseline requirements

- Optional study-only highlighting for endings, agreement, or negation.
  Define a separate visual vocabulary so it does not conflict with existing
  chunk-role colours; pair highlights with labels or underlining.
- Curated links between existing related anchors in the Rule drawer.
- A short "Say it before revealing" cue, with no microphone or assessment.

## Implementation checklist

- [x] Extend chapter validation and add focused valid/invalid content cases.
- [x] Author vocabulary for the existing anchors and check in-context meanings.
- [x] Render the optional section using the current drawer conventions.
- [x] Update the README content-authoring contract.
- [x] Bump the service-worker cache version for changed runtime files.
- [x] Run syntax checks, focused drawer/recall tests, phone-fit tests, and
  offline chapter completion.

## Acceptance criteria

- Chapters without vocabulary still play exactly as before.
- Invalid chunk references, duplicate IDs, and mismatched surfaces report
  actionable content errors.
- Meanings translate expressions naturally, not mechanically word by word.
- Vocabulary is available in the drawer but absent from hidden recall.
- All eight original sentences and chapter completion semantics remain intact.
- At 480 x 854 and 320 x 640, drawer content is readable and scrollable,
  controls remain accessible, and there is no horizontal overflow.
- A cached chapter can be completed offline with its vocabulary available.
- Existing saves remain compatible; unavailable storage still permits play.
