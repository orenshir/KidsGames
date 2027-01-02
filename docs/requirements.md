# Petit Ancrage requirements

## Purpose

Petit Ancrage is an offline-first Core French practice PWA for beginners around
age 12. Its primary learning action is a complete study → hide → rebuild →
reveal loop using an exact, role-tagged French sentence.

## Learners and devices

- Primary layouts are 320 × 640 and 480 × 854 portrait phones. Content must
  also remain usable when browser text is enlarged.
- Controls must support touch and keyboard use, use at least 48px targets,
  preserve at least 52px primary actions, and prevent horizontal overflow.
- Runtime code and assets must remain relative and work through a subpath-hosted
  static deployment. No build step or external runtime dependency is allowed.

## Curriculum and content

- Eight chapters cover time frames, liaison, avoir/être states, negation,
  questions, preferences/reasons, comparisons and single-object-pronouns.
- A chapter has one plain-language learning goal, English meaning, concept,
  exact French anchor chunks and a local rule-clause map.
- Every anchor chunk references an existing local `rule_tag`.
- French is shown without invented spelling changes. Punctuation, accents,
  elision and agreement are content.
- Optional exercises must retain the chapter learning objective and must not
  introduce chapter-specific branching in the game engine.
- Content validation must reject malformed chapters with a specific authoring
  error before rendering it.

## Learning loop

- Study shows the sentence in four meaningful chunks and explains the concept
  and English meaning.
- Hide and recall asks the learner to rebuild the exact four chunks.
- A correct rebuild reveals the sentence and may complete the chapter.
- An optional 3 × 3 sliding puzzle may support recall before hiding. It has
  eight sentence pieces and one empty cell, uses only legal moves, awards no
  points and saves no unfinished state.
- Guided study can add a builder, word slide, two pattern choices, Busted!
  proofreading and memory pairs. Bonus rounds never block chapter completion.
- Unlimited retries, model review and explicit feedback are required. Timers,
  countdowns, scores on standalone recall, streaks, penalties and forced daily
  practice are prohibited.
- Memory checks accept case and whitespace/apostrophe/Unicode accent
  normalization while requiring exact French words, order, accents and
  punctuation.

## Feedback and accessibility

- Incorrect choices provide the matching short rule or sentence explanation.
- Rule, vocabulary and culture details are available in a drawer, not hidden
  recall.
- Speech is optional, prefers on-device Canadian French and stops when the view
  or drawer changes. Speech availability must never block learning.
- Information is not conveyed by colour alone. Errors, success and instructions
  have text and accessible status feedback.

## Persistence and offline use

- `bc-french-anchor-progress-v1` stores only chapter completions and the game
  effects preference.
- `bc-french-proofreader-v1` stores only chapter/rule spaced-review records.
  Misses reset a rule to due-now; due successes advance through 1/3/7/14/30
  days. Neither unfinished play nor answers are stored.
- Storage failure must not block play and must be reported as session-only.
- Reset of progress is two-step and also clears the separate proofreader queue.
- The service worker serves the app offline, uses the Petit Ancrage cache
  prefix, bumps the release cache when runtime resources change and prunes only
  its own old caches.

## Acceptance

A change is complete only when it preserves the exact-sentence loop and adds:

- a specific learner objective and curriculum/meaning connection;
- accurate French, English and feedback reviewed in context;
- focused correct/incorrect/retry tests and a complete end-to-end loop;
- phone-fit, keyboard and enlarged-text checks for affected layouts;
- offline validation for caching changes;
- a clear statement if learner clarity/enjoyment remains unvalidated.
