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

These are the exact original anchors from `puzzles.json`. Study their four
coloured chunks before playing; rebuilding and sentence recall use the same
sentence, while mutations practise variations.

| Chapter | French anchor | Meaning |
| --- | --- | --- |
| Yesterday / tomorrow | Hier, j'ai étudié; demain, je vais jouer. | Yesterday I studied; tomorrow I’m going to play. |
| Link sounds | Elles sont allées chez lui hier soir. | They went to his place last night. |
| Feelings & states | J'ai froid et peur, mais elle est prête. | I’m cold and afraid, but she is ready. |
| Not a sandwich? | Je n'ai pas voulu lui mentir. | I didn’t want to lie to him or her. |
| Ask why | Pourquoi est-ce qu'il part si tôt ? | Why is he leaving so early? |
| Likes & reasons | Je préfère le vélo parce que c'est rapide. | I prefer cycling because it’s fast. |
| Compare trails | Ce sentier en Colombie-Britannique est plus long que l'autre. | This trail in British Columbia is longer than the other one. |
| Little word order | Les amis me l'ont déjà donné au parc. | The friends have already given it to me at the park. |

## Curriculum

`puzzles.json` contains eight original chapters and all requested anchor
sentences. Each has a plain-language learning goal, curriculum alignment,
a 12–18-word micro-rule, keyed rule
clauses, four colour-role chunks, four mutation rounds, and three detective
cards. `phonics_liaison` uses the *Elles sont allées* anchor; the remaining IDs
cover time frames, avoir/être states, negation, questions, preferences/reasons,
comparisons, and pronoun order.

The alignment draws on the official B.C. Core French curriculum:

| Grade | Practice alignment | Official source |
| --- | --- | --- |
| 6 | Common questions; reasons for preferences; emotions and physical states; phonemes; Canadian Francophone communities | [Core French 6](https://curriculum.gov.bc.ca/curriculum/languages/6/core-french) |
| 7 | Variety of questions; preferences; simple comparisons; letter patterns; Francophone culture | [Core French 7](https://curriculum.gov.bc.ca/curriculum/languages/7/core-french) |
| 8 | Past/present/future time frames; comparisons; reasons for states and preferences; letter patterns | [Core French 8](https://curriculum.gov.bc.ca/curriculum/languages/8/core-french) |

Pronoun ordering and preceding-object agreement are supported extension
practice, not a claim that the province prescribes this exact grammar sequence.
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
into **`bc-french-anchor-v5`**. Requests within its scope are cache-first.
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
locked test dependencies, Chromium, and run a focused smoke test. This workflow
must be merged into the default branch (`main`) for GitHub Actions cloud-agent
sessions to use it. Enable the repository's cloud-agent access in your Copilot
settings; repository permissions and entitlement are managed by GitHub.
