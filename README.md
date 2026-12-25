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

Select one of eight chapters, study its short rule, contrast, cultural note,
and four coloured anchor slots. Tap a slot to see its role. **Start** hides the
anchor.

- **Anchor:** rebuild → four mutations → three detective messages → boss
  recall, for exactly nine steps. Tap pulsing mutation bars to cycle three
  options; correct bars lock in green. Check errors explain only the relevant
  rule clause.
- **Busted!:** three shuffled passes of a three-message set, each containing
  two valid messages and one sabotage. Judge the outlined message with
  **VALID** or **BUSTED**; a sabotage also requires identifying its broken chunk.
- **Pass-and-play:** toggle **2 players** with either mode. Players complete
  identical seeded puzzles on the same device, separated by a handoff screen.
  First-try accuracy decides the winner; fewer peeks breaks a tie.
- **Daily:** the local `YYYY-MM-DD` selects a deterministic chapter and puzzle
  order. Neither player gets a different shuffle.

The header has only Home, Rule, Anchor, and Sound. Anchor reveals the original
sentence for two seconds, costing one bonus star. Sound synthesizes taps,
chimes, a soft buzz, and a fanfare using Web Audio. There are no countdowns.
Accuracy is the percentage of the nine steps completed without a mistake.
Stars are `max(0, 3 - ceil(mistaken steps / 3) - peeks)`.

Completed chapters, earned stars, daily history, sound preference, and a
three-box Leitner queue are stored in `localStorage` under
`bc-french-anchor-progress-v1`. Patterns are keyed by `chapter_id:rule_tag`.
Success advances to boxes 1/2/3, due in 1/3/7 days; mistakes return to box 1,
due today. **Progress** opens review chapters. **Reset Progress** requires a
second confirmation; closing the drawer cancels it. If browser storage is
unavailable, play still works and the home status reports session-only progress.
An unfinished session is not saved.

## Curriculum

`puzzles.json` contains eight original chapters and all requested anchor
sentences. Each has curriculum alignment, a 12–18-word micro-rule, keyed rule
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
5. Play Busted!, try two-player turns, and reload after completing a session.
6. Verify completion, stars, and review patterns survive the reload.
7. Restore connectivity. No sign-in or upload is required.

`sw.js` precaches the shell, scripts, CSS, puzzles, manifest, PNGs, and icon maker
into **`bc-french-anchor-v2`**. Requests within its scope are cache-first.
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
two-second peeks, equal-seed turns, persistence/reset, Leitner advancement,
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
