# Learning app roadmap

Status: phases 1–4 have implemented baseline slices, included in Pages staging.

Keep Petit Ancrage focused on a small set of memorable French sentences.
Use companion apps for vocabulary retrieval, verb tables, and eventually
branching reading. Companions remain single-player and offline-first.

## Delivery order

| Phase | Deliverable | Dependency | Plan |
| --- | --- | --- | --- |
| 1 | Vocabulary support within the existing anchor loop | Existing app | [Anchor baseline](anchor-baseline.md) |
| 2 | Small Word Families prototype | Phase 1 vocabulary conventions | [Companion apps](companion-apps.md#word-families) |
| 3 | Small Verb Patterns prototype | Phase 1; reuse lessons from Phase 2 | [Companion apps](companion-apps.md#verb-patterns) |
| 4 | One complete choose-your-path story | Accepted vocabulary and verb baselines | [Branching stories](branching-stories.md) |
| Later | General-purpose recall cards | Demonstrated need beyond French | [Companion apps](companion-apps.md#later-recall-cards) |

Baseline means a complete, usable vertical slice with reviewed French,
small-phone accessibility, offline completion, and storage-failure handling.
It does not mean every proposed mode or an extensive content library.

## Shared design constraints

- Vanilla HTML, CSS, and ES modules; no runtime dependencies, external
  services, accounts, analytics, remote fonts, or remote audio.
- Relative `./` runtime asset URLs and GitHub Pages subpath support.
- Primary viewport: 480 x 854; also support 320 x 640. Headers at most 48px,
  touch targets at least 48px, and primary footer actions at least 52px.
  No horizontal scrolling or obscured primary actions.
- No scores, streaks, countdowns, penalties, or forced daily obligations.
- Explicit explanations, small steps, consistent cues, and cumulative reuse
  of familiar language. Pair colour with text or another non-colour cue.
- Distinguish sound/syllable chunks from morphemes. Do not describe these
  features alone as a complete Orton-Gillingham intervention.
- Keep each companion independently installable. Give it its own manifest
  identity, service-worker scope, cache prefix, and localStorage keys.
  Do not overwrite or migrate Petit Ancrage's progress into another app.
- Device French speech is optional and on-device only; missing voices must
  not block learning. Do not claim to evaluate pronunciation.

## Scope boundaries

The anchor save stores chapter completions and sound preference only. Its
Daily feature is a deterministic local-date picker, not a review schedule.
The existing single-player guided Proofreader, Pattern Match, Memory Flip
and separate rule-review queue are preserved, not introduced by this roadmap.

Do not add companion modes or new scheduling to Petit Ancrage.
Companion review scheduling is optional and separate from Daily.
Keep unfinished anchor sessions unpersisted.

These plans do not supersede `AGENTS.md` or
`.github/copilot-instructions.md`. When implementing an accepted change,
update directly affected documentation and guidance together. Do not change
current runtime behavior merely to match a future plan.

## Implementation and release gates

For each phase, deliver the smallest end-to-end content set before expanding.
Reuse installed tooling. Run syntax checks and focused behavior tests;
include phone-fit tests for layouts and offline completion for cache changes.
Run full checks only for broad runtime changes.

When runtime assets change, bump the relevant service-worker cache version.
Precache new runtime files and include them in Pages staging. Preserve other
apps' caches. Do not regenerate screenshots unless updating documented captures.
Documentation-only planning changes need no browser run.

Extract shared code only after two working apps demonstrate the same need.
Word Families and Verb Patterns now share the Verb Memory runtime; the former
directory is a compatibility shell. The phase descriptions above are historical.
Deployment still includes these directories in this repository: `word-families/`,
`verb-patterns/` and `branching-stories/`. Each contains its own manifest, icons
and scoped worker. The Pages workflow stages all three directories alongside
the original app, without a build step.

The delivered slices intentionally exclude optional scheduling, spelling entry,
three-cell masking, additional tenses, story libraries and the conditional
general-purpose Recall Cards app. No demonstrated content need exists for the
latter. No shared runtime framework was extracted.
