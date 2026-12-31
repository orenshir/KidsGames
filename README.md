# Petit Ancrage · B.C. Core French

A complete, offline-first French learning PWA for a **3-inch portrait screen**.
The runtime is vanilla HTML, CSS, and JavaScript: no framework, build step,
CDN, fonts, external audio, accounts, or analytics. All app resources are
relative to the repository subpath.

## Planned companion experiences

See the [learning app roadmap](docs/plans/README.md) for the proposed anchor
vocabulary baseline, separate vocabulary and verb memorization apps, and later
branching short stories with sentence-by-sentence English translation.
These are plans, not currently shipped features.

## Run locally

With Node 24 (see `.nvmrc`), run:

```sh
node tools/serve.mjs
```

Open <http://127.0.0.1:4173/KidsGames/>. No package installation is needed to
serve or play. Use HTTP localhost or HTTPS; opening `index.html` as a `file://`
URL cannot install the service worker.

## Learning loop

Each of the eight chapters has one catchy French key sentence and one simple
**study → hide → rebuild → reveal** loop. The introduction explains the grammar
concept in English and gives the sentence's English meaning. Say the French
sentence aloud and study its four coloured chunks. Tap a chunk to see its role;
**Rule** explains the chunks in the current sentence first. Related grammar is
collapsed under **More examples**, followed by the cultural connection.

Tap the small **speaker icon** beside the chapter heading to hear its exact
key sentence using your phone's built-in text-to-speech. It is also available
after recall, independently of the Sound effects toggle. Only on-device French
voices are used (Canadian French when available), with no external audio or
speech service. If voices are still loading, the app waits briefly and asks you
to tap again when a French voice is ready. If none is available, it explains how
to check your browser or enable a French voice in your phone's speech settings. Offline speech requires that
voice to be installed. Speech stops when you hide the sentence or leave the chapter.

**Hide & recall** hides the sentence and explanations. Tap the shuffled chunks
to rebuild that exact sentence; tap a placed chunk to undo it. **Check & reveal**
checks the order and, when correct, reveals the same sentence, English meaning,
and concept. If the order is wrong, retry without a penalty. There are no
mutations, alternate sentences, detective exercises, or extra recall rounds.

Before recall, **Arrange sentence** offers an optional **3 × 3 sliding puzzle**.
Eight pieces of the exact sentence are shuffled around one empty cell. Tap a
neighbouring piece to slide it; arrange the sentence left to right, row by row,
with the empty cell at the bottom right. Every shuffle is solvable. Use
**Show sentence · 2s** for a reminder and **Skip to recall** at any time, or
finish arranging and tap **Hide & recall**. Arranging alone does not mark a
chapter complete. Short replacement sentences with fewer than eight words
keep the original recall activity without the grid.

**Daily** is an optional chapter picker using the local `YYYY-MM-DD`, not a
schedule or another exercise. Replaying on the same day uses the same shuffle.

Home has no toolbar; **How to play** and **Progress** are beside the completion
count. Chapter screens have only **Chapters** and **Rule** at the top.
During recall, **Show sentence · 2s** sits beside **Check & reveal** and reveals
the original sentence without counting or penalizing reminders.
**Game effects** in Progress synthesizes taps, chimes, and a soft buzz using Web
Audio. There are no scores, stars, streaks, or countdowns. Mistakes show a
memory-focused reminder; retry as often as you like. At the end, the original
sentence is shown again instead of a scorecard.

Android's back gesture and browser Back return to the previous screen, or close
an open Rule or Progress drawer first. Forward restores that view. Recall state
is kept only in memory for navigation and is discarded on reload.

Completed chapters and sound preference are stored in
`localStorage` under `bc-french-anchor-progress-v1`. This is a casual game:
there are no review schedules, due dates, or daily-history tracking. Replay
any chapter whenever you like. **Progress** shows completed chapters you can
replay. Older saves keep their completions and sound preference;
legacy stars, review queues, and daily history are ignored and removed on the next
save. **Reset Progress** requires a
second confirmation; closing the drawer cancels it. If browser storage is
unavailable, play still works and the home status reports session-only progress.
An unfinished session is not saved.

### Key sentences to memorize

These are the bundled anchors from `puzzles.json`, not fixed game requirements.
Balanced clauses, repetition, and contrasts make the grammar pattern audible
and memorable. The only exercise is rebuilding the exact sentence.

| Chapter | French anchor | Meaning |
| --- | --- | --- |
| Yesterday / tomorrow | Hier, j'ai joué. Aujourd'hui, je joue. Demain, je vais jouer. | Yesterday, I played. Today, I play. Tomorrow, I am going to play. |
| Link sounds | Les amis ont des idées, les enfants ont des envies. | The friends have ideas, the children have wishes. |
| Feelings & states | J'ai faim, j'ai soif, mais je suis content. | I'm hungry, I'm thirsty, but I'm happy. |
| Say no | Je n'ai pas de vélo, mais je ne marche jamais seul. | I don't have a bike, but I never walk alone. |
| Ask a question | Où est-ce qu'on va, et quand est-ce qu'on part ? | Where are we going, and when are we leaving? |
| Likes & reasons | J'aime marcher, je préfère danser, parce que ça fait du bien. | I like walking, I prefer dancing, because it feels good. |
| Compare people | Paul est grand, mais Marie est plus grande que Paul. | Paul is tall, but Marie is taller than Paul. |
| One little word | Je lui parle, je lui souris, je vais lui dire bonjour. | I talk to her, I smile at her, I'm going to say hello to her. |

The examples are designed for beginner learners around age 12, with **grammar
as the main task, not vocabulary memorization**. Sentences may contain up to 14
space-separated words; contractions such as `j'ai` count as one, and standalone
punctuation does not count. This is a small-phone authoring budget, not
an official age-based standard. Use the extra words for meaningful context or
a necessary grammar contrast, not filler.

Give each sentence a focused teaching purpose, a natural rhythm, and familiar
vocabulary. Use repetition or a meaningful contrast, never filler to fill four
chunks. Pronoun practice uses just one object pronoun per verb, never a
two-pronoun cluster. Here, `lui` can mean to him or to her. Cultural names and background
remain in the Rule drawer rather than the memorized sentences.

## Curriculum

`puzzles.json` contains eight beginner-friendly chapters and their anchor
sentences. Each has a plain-language learning goal, English meaning, curriculum
alignment, a 12–24-word English micro-rule, keyed rule clauses, and four
colour-role chunks. `phonics_liaison` uses the *Les amis ont des idées, les enfants ont des envies* anchor; the remaining IDs
cover time frames, avoir/être states, negation, questions, preferences/reasons,
comparisons, and single-object-pronoun placement.

Concept cards explain the actual words in each anchor with English meanings
and concrete placement cues, rather than unexplained grammar terms. Keep
technical definitions and additional forms in the Rule drawer.

The sentences illustrate these concepts; recalling them is the only exercise.
The Rule drawer can explain related forms, but never tests them:

| Chapter | Concepts practised |
| --- | --- |
| Yesterday / tomorrow | Present, passé composé with avoir, and near future with aller |
| Link sounds | /z/ liaison in les amis, les enfants, des idées, des envies |
| Feelings & states | Avoir faim/soif versus être content; mais for contrast |
| Say no | Ne…pas, ne…jamais, n' elision, and un → de after negated avoir |
| Ask a question | Où and quand, statement word order, and est-ce qu'on |
| Likes & reasons | Aimer versus préférer, following infinitives, and parce que |
| Compare people | Plus…que and grand/grande agreement |
| One little word | Indirect lui before conjugated verbs and an infinitive |

The Rule drawer also explains question-answer matching and the limits of the
pronoun lesson. Link sounds invites learners to say the sentence aloud; recall
checks chunk order, not pronunciation. Sound provides effects; the speaker icon
reads the key sentence aloud.

### Replace a sentence without changing the game

Each object in `puzzles.json` is a self-contained chapter. Both game modes,
Daily, reminders, feedback, and final recall read that object; the engine has
no chapter-ID or French-sentence lookup. The home and progress totals follow
the content file, so you can add, remove, or reorder chapters.

To replace an example, edit its chapter in one place:

1. Update `title`, `learning_goal`, `meaning`, `micro_rule`, `contrast_example`,
   `bc_strand`, and `culture_note` to describe the new example accurately.
2. Write four `anchor_chunks`, each with `text`, `role`, and `rule_tag`.
   For example: `{"text": "Hier,", "role": "past time", "rule_tag": "past"}`.
   Define each tag's explanation in that chapter's `rule_clauses`; tags are
   arbitrary local keys, used for feedback and the highlighted rule drawer.
3. Keep the English meaning faithful to the French and explain the sentence's
   grammar in English. No additional exercise data is needed.
4. Keep `id` to preserve an existing chapter completion, or give a substantially
   different chapter a new unique ID so it starts uncompleted. Retired IDs do
   not count toward current progress. Update the example table above when
   changing the bundled curriculum, and increment the cache version in `sw.js`.

Keep correct practice sentences within fourteen words, reuse familiar vocabulary,
and give each sentence a focused teaching purpose. Do not pad short sentences
to fill the four chunks. Keep the four-chunk structure for the small-phone layout.
Recall uses only those chunks: no grammar distractors or generated variations.
Content validation reports a specific file location for
invalid structure or missing rule references before allowing play. Run
`npm run check` after editing and check the new text at 320 × 640; structural
validation cannot assess French grammar or guarantee that longer text fits.

The alignment draws on the official B.C. Core French curriculum:

| Grade | Practice alignment | Official source |
| --- | --- | --- |
| 6 | Common questions; reasons for preferences; emotions and physical states; phonemes; Canadian Francophone communities | [Core French 6](https://curriculum.gov.bc.ca/curriculum/languages/6/core-french) |
| 7 | Variety of questions; preferences; simple comparisons; letter patterns; Francophone culture | [Core French 7](https://curriculum.gov.bc.ca/curriculum/languages/7/core-french) |
| 8 | Past/present/future time frames; comparisons; reasons for states and preferences; letter patterns | [Core French 8](https://curriculum.gov.bc.ca/curriculum/languages/8/core-french) |

Single-object-pronoun placement is supported extension practice, not a claim
that the province prescribes this exact grammar sequence. Double-object-pronoun
ordering and preceding-object agreement are not part of this beginner set.
Culture notes refer to les Franco-Colombiens, le Québec, the Festival du Bois,
and Victoria's Francophone community.

## Jelly Star screen and install

The app uses a 480 × 854 maximum phone frame and fits portrait viewports from
320 × 640 to 480 × 854. Its contextual header is at most 48px (hidden on home),
buttons are at least 48px, and the
bottom thumb-zone actions are at least 52px with safe-area padding. Gameplay
uses the remaining height for expanding chunk cards instead of
blank space around a centred puzzle. French puzzle text is at least 20px;
gameplay instructions are 16px. Rules and progress are in drawers. On desktop,
**Frame QA** toggles the `#debug-frame` outline; it is off by default and hidden
on mobile-sized and installed-app views. Screenshots and regeneration commands
are in [docs](./docs/README.md).

On the Unihertz Jelly Star:

1. In Chrome, open the deployed HTTPS URL while online, in portrait orientation.
2. Wait until home says **Saved for offline**.
3. Open Chrome's menu and select **Install app** / **Add to Home screen**.
4. Launch **Ancrage** from the home screen. Confirm the bottom primary button
   is visible. Open a chapter to see Chapters and Rule at the top.

The manifest uses real 192 × 192 and 512 × 512 PNGs, with maskable artwork.
Open [tools/make-icons.html](./tools/make-icons.html) to regenerate and download
both icons. Replace the root PNGs and increment the service-worker cache version.

### Airplane-mode checklist

1. While online, wait for **Saved for offline**, then close the app.
2. Enable Airplane mode and turn Wi-Fi off.
3. Reopen the installed app; all eight chapters should be present.
4. Open Rule, use Show sentence · 2s during recall, and complete a chapter.
   Toggle Game effects in Progress.
5. Try Daily, and reload after completing a recall.
6. Verify completed chapters survive the reload.
7. Restore connectivity. No sign-in or upload is required.

`sw.js` precaches the shell, scripts, CSS, puzzles, manifest, PNGs, and icon maker
into the cache named by **`CACHE_NAME` in `sw.js`**. Requests within its scope are cache-first.
Activation prunes only older `bc-french-anchor-` caches. Increment the cache
version whenever publishing changes to cached resources; otherwise users retain
the existing cached release. A new worker activates immediately, so finish an
active chapter before reloading for an update.

## GitHub Pages deployment

1. Push these files to `main`.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions**.
3. Run **Deploy GitHub Pages**, or push to `main` to trigger it.
4. Open `https://<username>.github.io/<repo>/`
   (this repository: <https://orenshir.github.io/KidsGames/>).

The workflow tests and stages only the runtime files plus the icon maker in
`_site`, then uploads that folder to Pages. There is no compilation or bundling.
The app uses `./` URLs and needs no routing rewrites or repository-name edits.
The development server's `/KidsGames/` path deliberately exercises subpath
hosting. Private repositories need a plan supporting private-repository Pages.

## Test and maintain with Copilot cloud agent

Playwright is **test-only tooling**, not a shipped application dependency.

```sh
npm ci
# Only if Chromium is missing and installation is permitted:
npx playwright install --with-deps chromium
npm run lint
npm test
npm test -- tests/app.spec.js -g "completes time_frames"
npm run check
npm run screenshots
npm run screenshots:all # Only for a complete gallery refresh
```

Reuse installed dependencies and browsers before installing anything. If Chromium
installation is denied but Google Chrome is installed, run `npm run test:chrome`
or a focused test such as
`npm run test:chrome -- tests/app.spec.js -g "completes time_frames"`.
Use `PLAYWRIGHT_CHANNEL=chrome npm run check` for full checks or set the same
variable with the screenshot scripts. No temporary configuration is needed;
default commands still use Playwright's bundled Chromium. Do not retry a denied
installation.

Tests launch the static server automatically. They cover all eight single-recall
chapters at 320 × 640, English meanings/concepts, desktop and Jelly Star layouts, retries,
two-second peeks, repeatable daily seeds, persistence/reset, legacy-save compatibility,
manifest icons, old-cache cleanup, and full offline play.
The offline test reads the current cache name from the served `sw.js`, ensuring
cache-version bumps do not leave a stale test expectation.

[Agent instructions](./AGENTS.md) provide the repository-wide starting point and
verified development commands.
[Copilot instructions](./.github/copilot-instructions.md) document architecture,
data conventions, tests, and screen constraints.
[Copilot setup steps](./.github/workflows/copilot-setup-steps.yml) install Node,
locked test dependencies, cached headless Chromium and its system dependencies,
and run a focused smoke test. Small agent tasks use targeted checks rather than
the full suite; documentation-only edits need no browser tests, and screenshot
regeneration is not part of routine validation. This workflow
must be merged into the default branch (`main`) for GitHub Actions cloud-agent
sessions to use it. Enable the repository's cloud-agent access in your Copilot
settings; repository permissions and entitlement are managed by GitHub.
When captures are needed, the default screenshot command writes six
representative images; the explicit full-gallery command captures all chapters
and current memory-loop views.
Auto-approval must be configured in your Copilot tool-permission settings;
repository instructions document the allowed scope but cannot enable it.
