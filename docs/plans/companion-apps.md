# Phases 2 and 3: focused memorization companions

Status: the original Word Families and Verb Patterns slices below are historical.
They are now merged into **Verb Memory** at `verb-patterns/`; `word-families/`
shares the same runtime for old links and installations. See the root README
for the current learning loop, content and curriculum connection. Both
directories remain included in Pages staging.
See the [roadmap](README.md) for shared constraints.
Do not add these activities or their storage fields to Petit Ancrage.

## Word Families

### First vertical slice

Use six authored words in two vocabulary families built on jardin and lait.
Label the shared base and each word's ending explicitly. This is an
OG-informed, structured practice activity, not a complete Orton-Gillingham
intervention or a syllable-decoding lesson.

Objective: use a shared base and changing endings to distinguish the meanings
of related garden and milk words in simple contexts. This supports the B.C.
Core French emphasis on high-frequency
vocabulary, letter patterns and communicating meaning; see the
[Grade 8 curriculum](https://curriculum.gov.bc.ca/curriculum/languages/8/core-french).
This small activity is practice, not evidence of mastery; learning and enjoyment
have not yet been validated with representative learners.

Learning loop:

1. Notice the labelled parts; say the word while finger-tracing the model.
2. Optionally tap shuffled parts to build the exact French form. Tap placed
   parts to undo; Check gives a gentle ordering hint or confirms the form.
3. Hide the French, retaining only the English retrieval prompt; say and reveal.
4. Compare, then try Family detective: use the studied form as a clue to choose
   a related form for its English meaning. Incorrect choices explain their
   meaning and allow another try; correct choices explain the ending and give
   a translated example. Try another related form or return to the word.
   "Practise again" and "Next word" remain choices, not scores or mastery.

Examples, translated family forms and explanations stay in a collapsed panel.
Optional on-device French speech is available for the model, example and
confirmed detective answer, never hidden recall or unanswered choices.
The main study/build/recall views fit 320 × 640 through 480 × 854 portrait,
with fixed footer actions; expanded explanations may scroll. Assembly is
optional and requires no phone keyboard. Spelling entry remains deferred.

### Proposed content contract

| Field | Purpose |
| --- | --- |
| `id` | Stable item identifier |
| `surface` | French word or complete expression |
| `meaning` | Natural English meaning |
| `example` | Object with French sentence and English translation |
| `morphemes` | Ordered segments with `text`, `kind`, and plain-language `explanation` |
| `word_family_ids` | Two related forms with distinct surfaces and meanings |
| `contrast_pair_ids` | Optional references to items with a useful contrast |

Morpheme segment text must reconstruct the surface exactly. Use explicit
labels such as stem, prefix, or ending only where linguistically appropriate;
do not force irregular words or expressions into a root-plus-ending model.
Syllables, if added later, need a separate representation.
Validate IDs, references, segment reconstruction, and required translations.

### Optional review after the basic loop works

Add a small local Leitner queue as a separate increment. Proposed initial
intervals are 1, 3, 7, and 14 local calendar days. "Practise again" returns an
item to the first box and permits an immediate retry; "Remembered" advances
one box, capped at the final interval. Specify and test date behavior before
shipping; these intervals are a simple product default, not an efficacy claim.

Persist only the item ID, box, and next review date in this app's own
versioned storage. Do not record detailed answer histories. Show a neutral
suggested set, allow any item at any time, and avoid overdue warnings.
Self-assessment influences suggestions; it does not certify mastery.
If included, Daily remains a separate deterministic picker.

### Acceptance

- [x] Complete the full loop offline with checked French and English.
- [x] Keep colour cues supplementary and explanations explicit.
- [x] Permit retries and unscheduled practice without penalties.
- [x] Support phone layouts, keyboard navigation, and semantic screen-reader controls.
- [x] Keep playing if storage fails and explain that progress is session-only.
- [ ] If scheduling ships, test transitions, reloads, local-date boundaries,
  invalid saved data, and isolation from anchor progress.

## Verb Patterns

### First vertical slice

Offer the present-tense forms of `jouer`, `être` and `aller`, one verb and
one tense at a time. Irregular verbs use authored complete forms; compound
constructions remain deferred.

Learning loop:

1. Study a six-row table: je, tu, il/elle/on, nous, vous, ils/elles.
2. Hide two cells, keeping pronoun labels visible.
3. Think or say both forms, then reveal and compare the complete table.
4. Offer another optional attempt; later support three masked cells.

Use one expandable tense panel at a time, never a dense multi-tense grid.
On the smallest screen, permit vertical content scrolling while keeping the
primary action accessible. Colour and labels may distinguish regular stems
and endings; the complete correctly spelled form must remain available.

### Proposed content contract

Each verb has an `id`, `infinitive`, `meaning`, and authored `tenses`.
Each tense has an `id`, `label`, `construction_note`, and six ordered `forms`.
Each form contains a stable `subject_id`, display `subject`, and complete
`answer`; optional labelled `segments` may explain its structure.
Do not derive irregular answers from a regular template.

For later compound forms, distinguish auxiliary and participle or infinitive.
Near future is an auxiliary construction, not a changed lexical verb ending.
Keep French elision and subject agreement intact in display and answers.

### Later, not baseline

Add a controlled sentence-slot substitution after table recall is established.
Use authored valid examples and translations, not unrestricted word swapping.
Any review queue belongs to this companion and must not alter anchor storage.

### Acceptance

- [x] Six correct subject/form pairs, with two masked cells in the first version.
- [x] Full-table reveal and retry work offline without typing or a timer.
- [x] No answer leakage through hidden text or accessible labels before reveal.
- [x] Pronoun labels, tense meaning, and answer controls fit both phone sizes.
- [ ] Irregular and multiword forms are represented explicitly when introduced.
- [x] Existing anchor progress, caches, and installed app identity are untouched.

## Later: Recall Cards

Consider a separate prompt -> retrieve -> reveal -> self-assess app for
geography, science terms, or definitions only when there is a concrete content
need. Do not build a generic deck framework, importer, or shared scheduling
service in advance.

## Delivery safeguards

Deployment uses `word-families/` and `verb-patterns/` in this repository. Each
companion needs scoped offline caching, its own manifest/icons, isolated local
storage, and focused functional, phone-fit, and offline tests.
Share conventions first; extract code only after duplication is demonstrated.

The baseline persists no progress: practice choices allow immediate retry or
advance to the next item, without scheduling or a mastery claim. Both apps
report session-only operation when storage is denied. Optional review queues,
typing, sentence substitution and additional tenses remain future increments.
