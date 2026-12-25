# Game screenshots

By default, Playwright captures the home screen and the first chapter's entry
and play views at **480 × 854** (Jelly Star target) and **320 × 640** (smallest
supported portrait): six images. The optional full run captures every chapter
entry and every game-view type: 70 images.
These are actual browser screenshots of the vanilla PWA, not mockups.
Chunk and message cards expand into the available height, keeping French puzzle
text at least 20px without large blank gaps between prompts, puzzles, and feedback.

## Regenerate

Run from the repository root with Node 24:

```sh
npm ci
npx playwright install --with-deps chromium
npm run screenshots
# Only when the complete gallery needs refreshing:
npm run screenshots:all
```

The opt-in `tests/screenshots.spec.js` starts the static server automatically,
checks that controls fit the phone, and
writes PNGs into `docs/screenshots/480x854` and `docs/screenshots/320x640`.
The full run also plays the real nine-step sessions. The default run updates
only the six representative images and leaves the rest of the gallery unchanged.
Animations are disabled only during captures. Daily entry images reflect the
local capture date. Ordinary `npm test` does not rewrite screenshots.
The captures show sentence-focused practice without scores, stars, or review
schedules. Existing captures may predate the simplified beginner sentences;
regenerate them to show the current content. See the
[game types and key sentences](../README.md#learning-loop) for the learning guide.

## All chapter pages

| Chapter | 480 × 854 entry / play | 320 × 640 entry / play |
| --- | --- | --- |
| Time frames | [Entry](screenshots/480x854/chapter-time_frames.png) / [Play](screenshots/480x854/play-time_frames.png) | [Entry](screenshots/320x640/chapter-time_frames.png) / [Play](screenshots/320x640/play-time_frames.png) |
| Phonics & liaison | [Entry](screenshots/480x854/chapter-phonics_liaison.png) / [Play](screenshots/480x854/play-phonics_liaison.png) | [Entry](screenshots/320x640/chapter-phonics_liaison.png) / [Play](screenshots/320x640/play-phonics_liaison.png) |
| Avoir / être states | [Entry](screenshots/480x854/chapter-avoir_vs_etre_states.png) / [Play](screenshots/480x854/play-avoir_vs_etre_states.png) | [Entry](screenshots/320x640/chapter-avoir_vs_etre_states.png) / [Play](screenshots/320x640/play-avoir_vs_etre_states.png) |
| Negation | [Entry](screenshots/480x854/chapter-negation_sandwich.png) / [Play](screenshots/480x854/play-negation_sandwich.png) | [Entry](screenshots/320x640/chapter-negation_sandwich.png) / [Play](screenshots/320x640/play-negation_sandwich.png) |
| Questions | [Entry](screenshots/480x854/chapter-questions.png) / [Play](screenshots/480x854/play-questions.png) | [Entry](screenshots/320x640/chapter-questions.png) / [Play](screenshots/320x640/play-questions.png) |
| Preferences & reasons | [Entry](screenshots/480x854/chapter-preferences_reasons.png) / [Play](screenshots/480x854/play-preferences_reasons.png) | [Entry](screenshots/320x640/chapter-preferences_reasons.png) / [Play](screenshots/320x640/play-preferences_reasons.png) |
| Comparisons | [Entry](screenshots/480x854/chapter-comparisons.png) / [Play](screenshots/480x854/play-comparisons.png) | [Entry](screenshots/320x640/chapter-comparisons.png) / [Play](screenshots/320x640/play-comparisons.png) |
| Single object pronoun | [Entry](screenshots/480x854/chapter-pronoun_order.png) / [Play](screenshots/480x854/play-pronoun_order.png) | [Entry](screenshots/320x640/chapter-pronoun_order.png) / [Play](screenshots/320x640/play-pronoun_order.png) |

## Game views

| View | 480 × 854 | 320 × 640 |
| --- | --- | --- |
| Chapters / mode selection | [View](screenshots/480x854/chapters.png) | [View](screenshots/320x640/chapters.png) |
| Anchor lock-in | [View](screenshots/480x854/01-lock.png) | [View](screenshots/320x640/01-lock.png) |
| Mutator 1 | [View](screenshots/480x854/02-mutate.png) | [View](screenshots/320x640/02-mutate.png) |
| Mutator 2 | [View](screenshots/480x854/03-mutate.png) | [View](screenshots/320x640/03-mutate.png) |
| Mutator 3 | [View](screenshots/480x854/04-mutate.png) | [View](screenshots/320x640/04-mutate.png) |
| Mutator 4 | [View](screenshots/480x854/05-mutate.png) | [View](screenshots/320x640/05-mutate.png) |
| Detective message 1 | [View](screenshots/480x854/06-detective.png) | [View](screenshots/320x640/06-detective.png) |
| Detective message 2 | [View](screenshots/480x854/07-detective.png) | [View](screenshots/320x640/07-detective.png) |
| Detective message 3 | [View](screenshots/480x854/08-detective.png) | [View](screenshots/320x640/08-detective.png) |
| Broken chunk selection | [View](screenshots/480x854/broken-chunk.png) | [View](screenshots/320x640/broken-chunk.png) |
| Sentence recall | [View](screenshots/480x854/09-boss.png) | [View](screenshots/320x640/09-boss.png) |
| Anchor peek | [View](screenshots/480x854/anchor-peek.png) | [View](screenshots/320x640/anchor-peek.png) |
| Rule drawer | [View](screenshots/480x854/rule-drawer.png) | [View](screenshots/320x640/rule-drawer.png) |
| Results | [View](screenshots/480x854/results.png) | [View](screenshots/320x640/results.png) |
| Completed chapters / progress | [View](screenshots/480x854/progress-drawer.png) | [View](screenshots/320x640/progress-drawer.png) |
| Daily chapter | [View](screenshots/480x854/daily-entry.png) | [View](screenshots/320x640/daily-entry.png) |
| Daily results | [View](screenshots/480x854/daily-results.png) | [View](screenshots/320x640/daily-results.png) |
| Detective introduction | [View](screenshots/480x854/detective-entry.png) | [View](screenshots/320x640/detective-entry.png) |
| Detective-only mode | [View](screenshots/480x854/detective-mode.png) | [View](screenshots/320x640/detective-mode.png) |

### Jelly Star gameplay

![Anchor lock-in on a 480×854 portrait screen](screenshots/480x854/01-lock.png)

![Pattern mutator on a 480×854 portrait screen](screenshots/480x854/02-mutate.png)

![Detective on a 480×854 portrait screen](screenshots/480x854/detective-mode.png)
