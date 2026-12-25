# Petit Ancrage · B.C. Core French

A complete, offline-first French learning PWA for a **3-inch portrait screen**.
The runtime is vanilla HTML, CSS, and JavaScript: no framework, build step,
CDN, fonts, external audio, accounts, or analytics. All app resources are
relative to the repository subpath.

## Run locally

With Node 24 (see `.nvmrc`), run:

```sh
node tools/serve.mjs
```

Open <http://127.0.0.1:4173/KidsGames/>. No package installation is needed to
serve or play. Use HTTP localhost or HTTPS; opening `index.html` as a `file://`
URL cannot install the service worker.

## Learning loop

Select one of eight chapters from the grid. Each introduction explains what
you will learn, highlights the pattern to notice, and gives a French example
beside four coloured anchor slots. Tap a slot to see its role; **Rule** opens
the detailed rules and cultural connection. **Start** hides the anchor.
Both game modes are solo practice.

### Game types

- **Anchor:** rebuild → four mutations → three detective messages → sentence
  recall, for exactly nine steps. Tap pulsing mutation bars to cycle three
  options; correct bars lock in green. Check errors explain only the relevant
  rule clause.
- **Busted!:** three shuffled passes of a three-message set, each containing
  two valid messages and one sabotage. Judge the outlined message with
  **VALID** or **BUSTED**; a sabotage also requires identifying its broken chunk.
- **Daily:** the local `YYYY-MM-DD` selects a deterministic chapter and puzzle
  order in your selected mode. This is an optional puzzle picker, not a third
  game mode or a schedule. Replaying on the same day uses the same shuffle.

Anchor includes four activity types: **lock-in** (reorder the four memorized
chunks), **mutator** (change the sentence to match a prompt), **detective**
(judge a message and locate its sabotage), and **sentence recall** (rebuild the
original sentence from memory). Busted! uses only the detective activity.

The header has only Home, Rule, Anchor, and Sound. Anchor reveals the original
sentence for two seconds whenever you need a reminder, without counting or
penalizing reminders. Sound synthesizes taps, chimes, and a soft buzz using Web
Audio. There are no scores, stars, streaks, or countdowns. Mistakes show a
relevant explanation; retry as often as you like. At the end, the original
sentence is shown again instead of a scorecard.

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

These are the bundled example anchors from `puzzles.json`, not fixed game
requirements. Study their four coloured chunks before playing; rebuilding and
sentence recall use the same sentence, while mutations practise variations.

| Chapter | French anchor | Meaning |
| --- | --- | --- |
| Yesterday / tomorrow | Hier après l'école, j'ai joué au football avec mes amis. | Yesterday after school, I played soccer with my friends. |
| Link sounds | Les amis ont des vélos pour aller au parc. | The friends have bicycles to go to the park. |
| Feelings & states | J'ai faim parce que je marche beaucoup. | I’m hungry because I walk a lot. |
| Say no | Je ne joue pas au football après l'école. | I don’t play soccer after school. |
| Ask a question | Pourquoi est-ce qu'elle joue au football après l'école ? | Why does she play soccer after school? |
| Likes & reasons | Je préfère le vélo au bus parce que c'est plus amusant. | I prefer cycling to taking the bus because it’s more fun. |
| Compare people | Marie est plus grande que son frère Paul. | Marie is taller than her brother Paul. |
| One little word | Je lui parle de mes vacances après l'école. | I speak to him or her about my holidays after school. |

The examples are designed for beginner learners around age 12, with **grammar
as the main task, not vocabulary memorization**. Sentences may contain up to 14
space-separated words; contractions such as `j'ai` count as one, and standalone
punctuation does not count. Correct variations and repaired detective messages
also stay within fourteen words. This is a small-phone authoring budget, not
an official age-based standard. Use the extra words for meaningful context or
a necessary grammar contrast, not filler.

Give each sentence a focused teaching purpose and repeat familiar words such as
`jouer`, `parc`, and `vélo` across chapters. Mutations introduce distinct grammar
contrasts, not just subject changes. Pronoun practice uses just one object
pronoun at a time. Cultural names and background
remain in the Rule drawer rather than the memorized sentences.

## Curriculum

`puzzles.json` contains eight beginner-friendly chapters and their anchor
sentences. Each has a plain-language learning goal, curriculum alignment,
a 12–24-word micro-rule, keyed rule
clauses, four colour-role chunks, four mutation rounds, and three detective
cards. `phonics_liaison` uses the *Les amis ont des vélos pour aller au parc* anchor; the remaining IDs
cover time frames, avoir/être states, negation, questions, preferences/reasons,
comparisons, and single-object-pronoun placement.

The exercises cover each chapter's core contrasts, not every exception in French:

| Chapter | Concepts practised |
| --- | --- |
| Yesterday / tomorrow | Present, passé composé with avoir, near future, and aller with être and feminine agreement |
| Link sounds | /z/ liaison, singular versus plural, and silent plural s and verb -ent |
| Feelings & states | Avoir faim/soif/froid, être with agreeing adjectives, and causes with parce que |
| Say no | Affirmative versus ne…pas, ne…jamais, n' elision, and un/des → de after negated avoir |
| Ask a question | Why/when/where/how, statement word order, and que/qu' |
| Likes & reasons | Aimer versus préférer, an explicit alternative, dislikes, and parce que/qu' |
| Compare people | Plus/moins/aussi…que, feminine/plural agreement, and meilleur/meilleure |
| One little word | Direct la versus indirect lui/leur, placement before an infinitive, and negation |

The Rule drawer also explains question-answer matching and the limits of the
pronoun lesson. Link sounds asks learners to say examples aloud; it checks
written patterns, not pronunciation. Sound provides game effects, not speech.

### Replace a sentence without changing the game

Each object in `puzzles.json` is a self-contained chapter. Both game modes,
Daily, reminders, feedback, and final recall read that object; the engine has
no chapter-ID or French-sentence lookup. The home and progress totals follow
the content file, so you can add, remove, or reorder chapters.

To replace an example, edit its chapter in one place:

1. Update `title`, `learning_goal`, `micro_rule`, `contrast_example`,
   `bc_strand`, and `culture_note` to describe the new example accurately.
2. Write four `anchor_chunks`, each with `text`, `role`, and `rule_tag`.
   For example: `{"text": "Hier,", "role": "past time", "rule_tag": "past"}`.
   Define each tag's explanation in that chapter's `rule_clauses`; tags are
   arbitrary local keys, used for feedback and the highlighted rule drawer.
3. Rewrite the four `mutator_rounds` for the new sentence. Each has a `prompt`,
   `rule_tag`, four `answers`, four `options` lists with three distinct choices
   including the answer, and non-empty `affected` indexes (0–3). Other positions
   start correct and locked.
4. Rewrite the three `busted_cards`: exactly two valid messages and one sabotage.
   Each has one to four `chunks`, a boolean `valid`, and a `rule_tag`. The
   sabotage also needs a `broken_index` and a different `correction` that repairs
   that chunk into grammatical French.
5. Keep `id` to preserve an existing chapter completion, or give a substantially
   different chapter a new unique ID so it starts uncompleted. Retired IDs do
   not count toward current progress. Update the example table above when
   changing the bundled curriculum, and increment the cache version in `sw.js`.

Keep correct practice sentences within fourteen words, reuse familiar vocabulary,
and give each sentence a focused teaching purpose. Do not pad short sentences
to fill the four chunks. Keep the four-chunk, four-mutation, three-card
structure: it preserves the nine-step loop and small-phone layout. Sentence
text is never used to generate grammar or distractors automatically; author
coherent variations and repairs
alongside the anchor. Content validation reports a specific file location for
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
320 × 640 to 480 × 854. Its header is 48px, buttons are at least 48px, and the
bottom thumb-zone actions are at least 52px with safe-area padding. Gameplay
uses the remaining height for expanding chunk and message cards instead of
blank space around a centred puzzle. French puzzle text is at least 20px;
gameplay instructions are 16px. Rules and progress are in drawers. On desktop,
**Frame QA** toggles the `#debug-frame` outline; it is off by default and hidden
on mobile-sized and installed-app views. Screenshots and regeneration commands
are in [docs](./docs/README.md).

On the Unihertz Jelly Star:

1. In Chrome, open the deployed HTTPS URL while online, in portrait orientation.
2. Wait until home says **Saved for offline**.
3. Open Chrome's menu and select **Install app** / **Add to Home screen**.
4. Launch **Ancrage** from the home screen. Confirm the bottom **Start** button
   and all four header controls are visible.

The manifest uses real 192 × 192 and 512 × 512 PNGs, with maskable artwork.
Open [tools/make-icons.html](./tools/make-icons.html) to regenerate and download
both icons. Replace the root PNGs and increment the service-worker cache version.

### Airplane-mode checklist

1. While online, wait for **Saved for offline**, then close the app.
2. Enable Airplane mode and turn Wi-Fi off.
3. Reopen the installed app; all eight chapters should be present.
4. Complete a chapter, open Rule, peek at the anchor, and toggle Sound.
5. Play Busted! and Daily, and reload after completing a session.
6. Verify completed chapters survive the reload.
7. Restore connectivity. No sign-in or upload is required.

`sw.js` precaches the shell, scripts, CSS, puzzles, manifest, PNGs, and icon maker
into **`bc-french-anchor-v8`**. Requests within its scope are cache-first.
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
npx playwright install --with-deps chromium
npm run lint
npm test
npm test -- tests/app.spec.js -g "completes time_frames"
npm run check
npm run screenshots
npm run screenshots:all # Only for a complete gallery refresh
```

Tests launch the static server automatically. They cover all eight nine-step
chapters at 320 × 640, desktop and Jelly Star layouts, detective repairs,
two-second peeks, repeatable daily seeds, persistence/reset, legacy-save compatibility,
manifest icons, old-cache cleanup, and full offline play.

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
representative images; the explicit full-gallery command writes 70.
Auto-approval must be configured in your Copilot tool-permission settings;
repository instructions document the allowed scope but cannot enable it.
