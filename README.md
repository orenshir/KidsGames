# Petit Ancrage · B.C. Core French

A complete, offline-first French learning PWA for a **3-inch portrait screen**.
The runtime is vanilla HTML, CSS, and JavaScript: no framework, build step,
CDN, fonts, external audio, accounts, or analytics. All app resources are
relative to the repository subpath.

For product scope and engineering contracts, see
[Requirements](docs/requirements.md) and [Design](docs/design.md).

## Apps and URLs

The root is an app directory: <https://orenshir.github.io/KidsGames/>.
Every app has its own directory, manifest, and offline worker.

| App | Published URL |
| --- | --- |
| KidsGames directory | <https://orenshir.github.io/KidsGames/> |
| Petit Ancrage | <https://orenshir.github.io/KidsGames/petit-ancrage/> |
| French Scroll | <https://orenshir.github.io/KidsGames/french-scroll/> |
| Verb Memory | <https://orenshir.github.io/KidsGames/verb-patterns/> |
| French Paths | <https://orenshir.github.io/KidsGames/branching-stories/> |
| Word Garden (local; Pages staging pending) | `word-garden/` |

Petit Ancrage's runtime files live in `petit-ancrage/`. Curriculum and
anchor runtime filenames below are relative to that directory. Existing local
progress is preserved because the origin and storage keys have not changed.
The directory and every app use the device's system font and follow the
browser's default font-size setting. With larger text, scroll the content as
needed; primary actions remain accessible on small screens, including offline.
The root worker now caches only the directory, never app routes. Legacy root
anchor caches are retained but are not used by the new directory or app workers.
The directory links to `directory.webmanifest`, with its own KidsGames name,
four-tile icon and identity. Its marked start URL opens the directory even in
standalone mode. The root `manifest.json` remains available for existing Ancrage installations,
with the original identity and a start URL in `petit-ancrage/`. The relocated
manifest uses that same identity. Installed standalone launches at the old root
redirect to Petit Ancrage; ordinary browser visits still show the directory.
Manifest IDs resolve against the start URL's origin, not the manifest directory.
Each companion therefore has its own explicit ID; Petit Ancrage keeps its
original `./` ID so existing installations retain their identity.

## Companion experiences

### Word Garden: words with a purpose

Open `http://127.0.0.1:4173/KidsGames/word-garden/` with the local server.
`word-garden/` adds vocabulary in 12 **thematic families**, not etymological or
phonics families: colours, all twelve months, body parts, days/seasons,
food/drinks, clothing, family/people, animals, school things, places/directions,
activities and weather/feelings. The B.C. curriculum specifies communication
categories, **not a required list of these words**. These are locally authored,
illustrative beginner selections.

The objective is to connect French words to meaning, retrieve them without a
bank and use them to communicate in a short sentence. Study includes articles,
an explicit small pattern and bilingual sentence models. The practice path is
**Meaning hunt** (three meanings), **Pair garden** (up to three bilingual pairs),
**Word recall** (typed French from English), then **Use it in a sentence** (two
translated gaps). Choose any game separately, review any time and retry without
limits. Games revisit the family's words; sentence gaps apply them in context.
Errors explain a contrast or show the accurate model; after a miss or review,
typed success is labelled “Recalled with review.” Case, whitespace, apostrophe
typography and Unicode-equivalent accents are accepted; correct accents,
articles and punctuation remain part of the target.

| Families | B.C. Core French connection | Communication purpose |
| --- | --- | --- |
| Colours, clothing, school things | Grades 6 & 8: descriptions of items | Identify and describe familiar objects |
| Months, days/seasons | Grade 6: basic event information; Grade 8: time | Say when an event or activity happens |
| Body, weather/feelings | Grades 6 & 8: physical states/emotions; Grade 6: events | Name body parts, express hunger and describe rain |
| Food/drinks | Grades 6–8: preferences and reasons | Express a preference (reason-giving is a later extension) |
| Family/people | Grades 6–8: descriptions of people/others | Identify people without assuming a family structure |
| Animals, activities | Grades 6 & 8: interests/hobbies | Name an animal or express an activity interest |
| Places/directions | Grade 7: locations/directions | Give a left/right or straight-ahead direction |

Sources: [Grade 6](https://curriculum.gov.bc.ca/curriculum/languages/6/core-french),
[Grade 7](https://curriculum.gov.bc.ca/curriculum/languages/7/core-french),
[Grade 8](https://curriculum.gov.bc.ca/curriculum/languages/8/core-french), and the
[official content overview](https://curriculum.gov.bc.ca/sites/curriculum.gov.bc.ca/files/curriculum/continuous-views/en_second-languages_5-12_core-french_content.pdf).
This supports vocabulary and sentence use, not every curricular competency.
Initial colour forms match masculine singular nouns; the note models feminine
changes. Food preferences use general definite articles; weather expressions
are contrasted with personal states. Models, translations and feedback have
been checked during authoring, not independently reviewed by a French teacher.

The approach is OG-informed explicit, structured, cumulative practice adapted
to French, not individualized OG instruction. Text and optional on-device
Canadian French speech offer independent routes. No game requires colour,
audio, speech input or dragging; there are no scores or timers. Keyboard and
touch controls support each game. Speech speed is the only saved preference;
no learner answers or progress are stored. The isolated worker caches all
families and shared assets on a successful online visit, without touching other
apps' or retired caches. Content scrolls while footer actions stay visible at
small screen sizes and enlarged fonts. Learning and enjoyment with
representative learners are **unvalidated**.
Pages currently stages the original four apps; adding `word-garden` requires
authorization before the new app can be published.

### Shared navigation and settings

Every app works the same way. The top-left control goes up one level: **‹ Apps**
(the directory) on an app's first screen, otherwise back to its Chapters, Verbs,
Stories or Families. **☰ Menu** always holds **All French apps**, **Speech speed**
and any app-specific items (Game effects, Memory bank, topics). French Scroll
keeps its edge-to-edge cards and opens the same Menu from its bottom bar.
French Paths opens inside a story, so its top-left control first reads **‹ Stories**.
Each app also saves the directory for offline use, so **All French apps** works
without a connection even after installing or visiting only that app.

### French Scroll: a little French is enough

`french-scroll/` is a quiet, endless sequence of cards for low-energy reading. See one
card at a time and flip with the previous/next buttons or Left/Right arrow keys; tap
underlined French to open its meaning, read rules directly, and use **Listen to French**
for optional on-device speech (Canadian French preferred). A card scrolls only when its
own content is taller than the available screen.
One bottom bar stays visible; its ☰ menu holds the topic
picker, current learning goal, offline status and Apps. Sentence cards start with
the French rather than repeating the topic title and goal.
Explanations use plain, spaced lines without panels, bullet dots or list indentation.
The meaning toggle sits by the French, and **Read explanation** sits alongside
the rule rather than taking a separate row.
Speech loading and voice notices appear beside the reader that was tapped.
Meaning flips reserve both the toggle label width and the meaning's space so the
sentence, rule and controls stay in place. There are 28 topics
(eight original chapters and 20 supplements). The feed starts with the chosen topic,
rolls into the next and wraps around; the ⏭ button jumps to the next topic, and the
bar shows the position within the current topic. There is no autoplay, timer, score, streak,
account or saved reading history. Stop anytime.
Only one card is rendered at a time. Recent card flips preserve that session's practice
state in a bounded in-memory cache; changing topics resets that cache. Nothing is saved.

The learner objective is to connect familiar French expressions to meaning,
notice one small grammar pattern, and retrieve that pattern in a new sentence.
Original chapter content comes directly from `petit-ancrage/puzzles.json`: exact anchors,
English meanings, vocabulary in its original chunk, local rule clauses, and the
two authored pattern examples. Original content is not duplicated.
`french-scroll/topics.js` adds locally authored bilingual models, vocabulary and
two retryable checks for missing curriculum topics. Its validator requires
known curriculum connections and rejects missing topic categories.
Each chapter moves from a sentence model through vocabulary and explicit rules
to an optional supported choice and then a typed missing-word retrieval without
an initial word bank. Choices remain available on request. Incorrect answers
give the authored explanation; Show model and unlimited retries support review.
All authored valid alternatives are accepted. Flipping and scrolling do not
award completion or establish learning; Petit Ancrage progress is untouched.

This maps to the existing B.C. Core French Grades 6–8 chapter objectives and
curriculum table below: understanding familiar vocabulary and sentence patterns,
expressing everyday activities, states and preferences, and Grade 8 time frames.
Single-object-pronoun placement remains supported extension practice. This uses
OG-informed small explicit models, form–meaning connections, supported practice,
review and independent retrieval adapted to French, not diagnostic instruction.
Learning and enjoyment outcomes are **unvalidated with representative learners**.

#### B.C. curriculum coverage

Scope is **Core French Grades 6–8**, appropriate to this repository's beginner
learners around age 12, not Grades 9–12 or the separate French Immersion program.
The official [Grade 6](https://curriculum.gov.bc.ca/curriculum/languages/6/core-french),
[Grade 7](https://curriculum.gov.bc.ca/curriculum/languages/7/core-french) and
[Grade 8](https://curriculum.gov.bc.ca/curriculum/languages/8/core-french)
Content standards and elaborations name communication categories and illustrative
examples, **not an exhaustive word list or mandatory conjugation syllabus**.
The feed represents every category below with familiar model sentences and
vocabulary; that is topic coverage, not complete language proficiency.
Grammar is selected to serve these communication purposes.

| Curriculum content category | Grades | Feed topics and material |
| --- | --- | --- |
| French phonemes | 6 | French sounds: vowel groups, nasal vowels, u/ou, e/eu, s/z and consonant contrasts; optional local speech and written clues |
| French letter patterns | 6–8 | Letter patterns: au/aux/eau/ô/os, ai, gn, -ille, -ment, oi, th, -tion, ui, silent letters, rhymes, liaison and elision |
| Common / varied questions | 6–8 | Questions and introductions: qui, où, quand, pourquoi, comment, combien, quel, qu’est-ce que, est-ce que |
| Descriptions of people / others | 6–8 | People and family: pronouns, possessives, être, adjective gender and number |
| Descriptions of items | 6, 8 | Things, colours and clothing: articles, demonstratives, singular/plural, adjective agreement |
| Hobbies, topics of interest / personal interests | 6, 8 | Hobbies: reading, drawing, music, sports; regular -er verbs, faire and infinitives after aimer |
| Reasons for likes, dislikes and preferences | 6–7 | Preferences: aimer, adorer, détester, préférer, parce que, mais, ne… pas |
| Common emotions and physical states | 6 | Feelings: être/avoir expressions, body words and needs |
| Basic information about events | 6 | Events: what, where, when; days, months, dates, clock times, numbers and tickets |
| Locations and directions | 7 | Places: à gauche/droite, tout droit, sur/sous/devant/derrière, near a place; au/aux |
| Simple comparisons / comparisons and contrasts | 7–8 | Comparisons: plus/moins/aussi… que, aussi and mais; compare people, things and activities |
| Past, present and future time frames; time and frequency | 8 | Original time-frame chapter plus Frequency: passé composé, common present forms, near future; hier/aujourd’hui/demain, chaque jour, toujours, souvent, parfois, ne… jamais |
| Reasons for preferences, emotions and physical states | 8 | Preferences and Feelings: contextual reasons with parce que / parce qu’ |
| Beliefs and opinions | 8 | Opinions: je pense/crois que, à mon avis, agreement/disagreement and reasons |
| Cultural aspects of communities | 6–8 | Food, Celebrations and Respect: activities, clothing, food, music, dance, history, land, practices, protocols, rituals and traditions; respectful treatment of First Peoples regalia |
| Common story elements | 6–8 | An original four-part story: character, setting, problem, events and ending; d’abord/puis/enfin; detail retrieval and optional retelling |
| French-speaking communities across Canada | 6–7 | Canadian communities: Franco-Columbians, Franco-Albertans, Fransaskois, Acadians, Québécois; curriculum-named Métis communities and respectful community-authored learning |
| Francophone communities worldwide | 8 | World communities: Belgium, France, Haiti, Morocco, Côte d’Ivoire, Senegal, Switzerland and Vietnam; country prepositions and cultural diversity |

Greetings, polite/familiar address, number and calendar vocabulary, common verb
tables and food articles are useful supporting examples, not additional
curriculum mandates. Single-object-pronoun placement is retained as an optional
extension in the original chapter. Cultural cards introduce vocabulary and
respectful inquiry; they are not substitutes for community participation or
community-authorized teaching of Indigenous knowledge.

Open online and wait for **Saved for offline** before disconnecting. Its scoped
worker caches the feed, supplemental topics and shared chapter/speech modules under `french-scroll-`,
without changing other apps' caches or storage. Offline reading and checking
work without speech; listening requires an already available local French voice.
Missing voices and loading/cache failures display explicit messages. The
standalone manifest has its own identity and card artwork, with PNG install icons
generated from `french-scroll/icon.svg`. Keyboard users
can Tab to controls, use each card's Skip to toolbar link, or use Left/Right arrows while the card is focused;
native touch scrolling works without requiring gestures.

Open French Scroll from the app directory or directly at
<https://orenshir.github.io/KidsGames/french-scroll/>. Its local URL is
<http://127.0.0.1:4173/KidsGames/french-scroll/>. Install it separately using
your browser's install or add-to-home-screen option. Regenerate its icons with
`PLAYWRIGHT_CHANNEL=chrome node tools/make-scroll-icons.mjs`.

The [learning app roadmap](docs/plans/README.md) has four implemented baseline
slices. Anchor vocabulary appears in Rule, grouped by sentence chunk, outside
hidden recall. Word Families and Verb Patterns now form one game, **Verb Memory**:

| App | Local URL suffix after `/KidsGames/` | Baseline |
| --- | --- | --- |
| [French Scroll](./french-scroll/index.html) | `french-scroll/` | Endless, one-card-at-a-time French flip journey with optional listening and pattern checks |
| [Verb Memory](./verb-patterns/index.html) | `verb-patterns/` | Compact verb picker, sentence games and independent six-subject recall for jouer, être, aller, avoir, aimer and faire |
| [French Paths](./branching-stories/index.html) | `branching-stories/` | Three linear stories with contextual word/phrase translations, automatic views and meaning recall |

Visit each companion online and wait for **Saved for offline** before installing
or disconnecting. Each has a separate manifest identity, worker scope and cache
prefix. Artwork includes directory tiles, an anchor, a verb table, branching
paths and a scroll card. Favicons and home-screen icons use the
same app-specific artwork. Regenerate the directory and companion PNGs with
`PLAYWRIGHT_CHANNEL=chrome node tools/make-app-icons.mjs` using installed test
dependencies and Chrome; the anchor retains its existing icon maker.
No companion saves answers,
review queues or unfinished reading state. French Paths saves only word/phrase
view counts and independent meaning-recall flags in `french-paths-memory-v1`.
Verb Memory saves only independently recalled
subject IDs per verb in `verb-patterns-recall-v1`, shared with its compatibility
route. Reload returns to the picker with those counts; unfinished games are not saved.
Reset recall requires two taps; unavailable storage does not block play and is
reported explicitly. Anchor completions and its existing guided exercises remain
unchanged. Optional scheduling, full-sentence spelling entry, extra tenses and generic Recall
Cards remain deferred. Verb Memory's objective is to recall a useful present-tense
sentence and change its verb form for a new subject while preserving its meaning.
This supports [B.C. Core French Grade 8](https://curriculum.gov.bc.ca/curriculum/languages/8/core-french)
common, high-frequency vocabulary and sentence structures: describing personal
interests, preferences and physical states in the present. These are locally
selected common beginner verbs, not a provincially prescribed verb list.
Models include
*Je joue au parc.* (I play at the park), *Je suis à la maison.* (I am at home),
*Je vais au parc.* (I go to the park), *J'ai faim.* (I am hungry), and
*J'aime la musique.* (I like music), and *Je fais du vélo.* (I ride a bike).

Start with a six-card verb picker designed without scrolling at 320 × 640 through
480 × 854. Each card shows how many of its six subject forms were recalled
without help. Study a translated model, then switch all six subjects in a freshly
mixed order, choosing among every distinct form of that verb. Correct and incorrect
choices give explanatory feedback; retries are unlimited. Next, study each subject's
spelling model and **Hide & spell**: finish the word with a prefix shown, then spell
with a shorter prefix, then recall the whole form. Regular verbs begin with their
stem shown; irregular forms begin with all but the last letter shown. These are
letter supports, not syllable or morpheme divisions. Each subject has its own model,
review and retry. **Spelling steps** also opens this practice directly.
The four-chunk sentence builder remains an optional alternative.
A separate **Check my memory**
challenge asks for all six verb forms without a word bank, one meaningful sentence
at a time. Review this form gives the exact translated model; retries are unlimited.
Only a correct first answer without review records independent recall. A miss or
review clears that subject's previous recall flag; a fresh check can restore it.
Partial counts persist, and completing games alone never earns a recall flag.
Counts are a recall snapshot, not a claim of memorization or mastery.
Practise again rotates the model across all six subjects and revisits prior patterns.
Regular jouer and aimer explicitly contrast with irregular être, aller, avoir and faire.
Word-family clues distinguish
actions from related nouns (joueur, joueuse, jeu; ami, amie)
without pretending all related words follow one conjugation rule. The six-form
table and family explanations live on a separate reference screen, where longer
content can scroll without crowding the games. English
translations are always available; optional listening and finger-tracing provide
other routes, never requirements. There are no timers, scores or penalties.
All five apps show explanations as plain, spaced lines without bullet markers
or panels. Verb Memory uses smaller gaps to leave room for changing forms.

The old `word-families/` route has been removed. Open Verb Memory at
`verb-patterns/`; existing Verb Memory recall remains stored locally.
Previously installed copies and their offline caches may remain on a device;
remove those through the browser or device settings if no longer needed.
Optional speakers read models, examples and confirmed answers using an on-device
French voice, preferring Canadian French; speech is not needed to play.
Word parts are morphemes, not syllables; these OG-informed activities
do not constitute a complete Orton-Gillingham intervention. Learning and
enjoyment outcomes have not yet been validated with learners.

Companion content lives in `verb-patterns/content.js` and
`branching-stories/content.js`, with validators run
by `npm run lint`. French and English are authored locally, not translated
at runtime. **Le renard et les raisins** is a modern adaptation of Jean de La
Fontaine's [French fable](https://fr.wikisource.org/wiki/Fables_de_La_Fontaine_(%C3%A9d._1874)/Le_Renard_et_les_Raisins)
and [Elizur Wright's English translation](https://en.wikisource.org/wiki/Fables_(La_Fontaine,_tr._Wright)).
Both sources are public domain. The app's French and English sentences are
newly written for beginners, not quotations from those editions; the fox's
jump is added to make his attempt clear. The park and picnic stories now follow
one sequence without branching. Use **Stories** to switch stories.
The objective is to recognize familiar words and phrases in a simple French
story and independently recall their English meaning in that context.
Tap any French word for its authored contextual meaning, open **Phrase meanings**
for a chunk, or choose **Translate whole sentence** for the full translation.
**Show English** fades phrases containing previously seen words into tappable
French rather than repeating their English automatically; explicit translation
always remains available. Idioms such as *Il a faim* mean “He is hungry” as a
phrase, rather than a word-for-word dictionary substitution.
This connects to [B.C. Grade 6 Core French](https://curriculum.gov.bc.ca/curriculum/languages/6/core-french)
competencies to comprehend simple stories and key information in simple texts.
There is no classification legend, duplicate word bank or manual “known” marking.
**Memory bank** counts each written word once per sentence visit, translated or
not; opening a meaning or the bank does not add views. Counts persist locally
across reloads. Word forms are normalized for case and apostrophe typography;
phrase/meaning pairs keep different contextual meanings separate.
Choose a word in the bank to see its French form and sentence, then enter its
English meaning. A first correct answer without help records “Recalled this
time”; wrong answers or model review clear that flag and give explanatory feedback
with unlimited retry. Supported retries never count as independent recall.
No typed answers are saved, and neither views nor recall flags claim mastery.
Reset takes two taps, touches only Stories memory, and storage failure is
reported without blocking play. Translation controls never navigate.
Each sentence visit starts with English hidden; replay and reload restart reading
without clearing memory counts. All other apps' saves and cache prefixes stay isolated.
Learning and enjoyment outcomes for these stories have not been validated with learners.

The Pages workflow stages the root directory and all four app directories
without compiling or bundling.

## Run locally

With Node 24 (see `.nvmrc`), run:

```sh
node tools/serve.mjs
```

Open <http://127.0.0.1:4173/KidsGames/> to choose an app, or
<http://127.0.0.1:4173/KidsGames/petit-ancrage/> for Petit Ancrage.
No package installation is needed to
serve or play. Use HTTP localhost or HTTPS; opening `index.html` as a `file://`
URL cannot install the service worker.

## Learning loop

Each of the eight chapters has one catchy French key sentence and one simple
**study → hide → rebuild → reveal** loop. The introduction explains the grammar
concept in English and gives the sentence's English meaning. Say the French
sentence aloud and study its four coloured chunks. Tap a chunk to see its role;
**Rule** explains the chunks in the current sentence first. Related grammar is
visible under **More examples**, followed by the cultural connection.
Optional **Vocabulary** appears before More examples, with natural English
meanings for words and expressions in the current sentence.

Tap the small **speaker icon** beside the chapter heading to hear its exact
key sentence using your phone's built-in text-to-speech. It is also available
after recall, on the locked-in builder sentence, and on validated Busted! notes.
Open **☰ Menu** in any app to choose
**0.5×, 0.75× (default), 1× or 1.25×** speech.
The setting applies to French and English readers across all five apps and saves
locally in `kids-games-speech-rate-v1`, separately from learning progress.
It works offline; if saving is unavailable, the choice still applies for the
current session. The exact pace depends on the on-device voice.
In **Rule**, speakers beside sentence chunks and vocabulary let you practise
just that French text. **Read explanation** reads a visible rule aloud with a
local English voice (Canadian English preferred), including **More examples**.
Within explanations, explicitly authored French words and models switch to the
on-device French voice; English instructions and meanings stay in English.
The reader waits for both local voices rather than pronouncing French in English.
Authors declare exact French substrings in each chapter's `micro_rule_french`
and keyed `rule_french` arrays, or in the supplemental topic's model arrays.
Use an empty array for English-only explanations. Validation rejects missing
chapter annotations or substrings absent from the original explanation; no
language is guessed from the prose and the original wording stays unchanged.
French Scroll shows the rule and its reader without opening the meaning dialog. Rules use spaced
lines: the instruction comes first, a larger blue example follows when one
is introduced with a colon, and parenthesized meanings appear on their own
line. Plain line breaks, blue examples and size
differences provide visual cues without making colour essential.
The English reader complements, rather than replaces, French pronunciation.
Both readers need an installed on-device voice in the respective language;
no audio is fetched or reading state saved. Learning and enjoyment outcomes
for this optional reading support have not been validated with learners.
Speakers stay out of hidden recall and unfinished
exercises, and work independently of the Sound effects toggle. French pronunciation
uses only on-device French voices (Canadian French when available), with no external audio or
speech service. If voices are still loading, the app waits briefly and plays
the sentence as soon as a French voice is ready, without a second tap. If none is available, it explains how
to check your browser or enable a French voice in your phone's speech settings. Offline speech requires that
voice to be installed. Speech stops when you move on or open or close a drawer.

All apps use larger, browser-scalable text, including secondary labels,
translations and speech notices. French Scroll starts with 18px-equivalent
supporting text and 31.5px-equivalent French sentences at the browser's normal
16px default, without shrinking sentences on small phones. Long cards scroll
within the feed; word-entry controls stack to leave room for larger text.
Verb Memory keeps at least 16px-equivalent supporting text on short phones
so its six-verb picker remains visible.
Study explanations and feedback may scroll instead of shrinking their text.

### Consistent explanation presentation

All five apps use `petit-ancrage/dom.js`'s `explanationMarkup` and the shared
`petit-ancrage/explanations.css` for learning rules, concepts, instructions and
feedback, including word-family clues and the story's introductory model.
Shared style and UX changes apply across all five apps; keep the teaching
principles consistent while adapting interactions to each app's purpose.
Navigation labels, progress metadata, French sentences and their standalone
translations retain their own layouts.

- Keep authored wording as the source of truth. Split sentence boundaries and
  semicolon-separated ideas into spaced lines, without rewriting French.
- Separate a colon-introduced detail (usually a model) from its instruction.
  Use larger, bold blue text for that detail; keep both on plain lines without panels or bullet dots.
  Do not infer the language from the text.
- Put parenthesized meanings on their own line. Preserve accents, punctuation,
  translations and the original text passed to the speech reader.
- Emphasize only grammar cues: `person` is purple, `action` is warm orange,
  `before`/`after`/`now` share blue for order or time, and `not`/`never` share
  warm red for negation. Every cue is bold, slightly larger and underlined, so
  colour is never the only signal. Do not emphasize generic instruction verbs
  such as `use` or `keep`.
- Keep one inherited system font throughout. Model examples are larger and bold;
  parenthesized translations are separate, normal-size italic lines. This gives
  the model and its meaning distinct, repeatable shapes without adding a font
  that could distract or vary unpredictably by device.
- Keep study explanations visible: French Scroll needs no meaning dialog to read a rule,
  and Rule's related examples are expanded. Do not reveal an exercise's model
  before its existing check/review step or add hints to hidden retrieval.
- Let long content scroll; retain readable text, keyboard access, visible footer
  actions and offline delivery. Meaning is conveyed by wording, line breaks and size
  as well as colour.

The presentation method is a design convention, not evidence of improved
learning or enjoyment; representative learner validation remains outstanding.

**Hide & recall** hides the sentence and explanations. Tap the shuffled chunks
to rebuild that exact sentence; tap a placed chunk to undo it. **Check & reveal**
checks the order and, when correct, reveals the same sentence, English meaning,
and concept. If the order is wrong, retry without a penalty. This standalone
recall remains available alongside the guided chapter journey.

### Repetition and a no-tile memory check

**Memory check** in study, or **Check my memory** after either practice route,
asks for the exact French sentence from its English meaning with no word bank.
Its objective is to retrieve the chapter's familiar sentence structure to
express that meaning in French, supporting the existing Grades 6–8 B.C. Core
French curriculum mapping below. The chapter sentence remains the correct model.
Picture the scene, write the sentence and **Check**. Words, order, accents and
punctuation matter; capitalization, whitespace, straight/curly apostrophes and
equivalent Unicode accent encodings do not change the answer.

Incorrect or empty answers give feedback and unlimited retries; **Review model**
reveals the French and concept without awarding a successful check, keeping any
written attempt visible for comparison. Rule is
always available for review, but using it labels a later correct answer as
assisted. **Try again** hides the model and clears the attempt. **Use chunks**
returns to supported practice, and **Play games** or **Play again** repeats the
guided chapter journey. No speech, vocabulary or spelling suggestions appear
during the hidden check; the revealed model has optional on-device speech.

A correct answer means **recalled this time**, not mastery or lasting memory.
For a practical stopping point, check without help, then voluntarily revisit
after a break or tomorrow. No timer, score, streak, mandatory schedule or
completion award is added. Checks and answers stay in-session and are never
saved; existing completed chapters record practice, not independent recall.
The activity supports keyboard and offline use, without relying on colour or
audio. Learning and enjoyment outcomes have not been validated with
representative learners.

### Guided chapter journey

Choose **Start chapter** after studying the Rule and Anchor Card:

1. **Bilingual Word-Sentence Lock-In:** switch the meaning between **EN / עב**
   (English LTR / Hebrew RTL). Rebuild the exact four-chunk anchor from five or
   six tiles, leaving grammar near-misses in the pool. Tap placed tiles to return
   them. A wrong check opens only the matching rule clause. Locking in the anchor
   saves chapter completion; bonus rounds never hold that completion hostage.
2. **3 × 3 Word slide:** arrange the complete anchor in eight cards containing
   whole words or short phrases, preserving accents and punctuation.
   Tap any card to hear its French using an on-device voice, independently of
   game effects. Outlined cards also slide into the empty cell; colours stay
   with their cards as they move. Legal-move shuffles are always solvable.
   Skip to pattern practice at any time; replacement anchors with fewer than
   eight words continue there directly.
3. **Optional Pattern Practice:** two sentences, shown one at a time, with two
   large word choices. Tap a word for immediate feedback and one short explanation.
   Retry freely; a correct answer completes the sentence. Read it aloud or tap
   its speaker, then choose **Next sentence**. **Skip to Busted!** is always available.
   This removes the both/neither sorting task and keeps the phone screen focused
   on one grammar contrast; it is not a complete Orton-Gillingham intervention.
4. **Busted! Proofreader:** tap the one or two faulty tokens and choose among
   three repairs, then Check. Clean notes require **No Bugs · Valid**.
   Wrong taps and repairs show only the relevant clause and one-line fix.
   **␠** makes punctuation spacing visible; this deck explicitly uses a space
   before `? ! : ;` and inside `« »`, rather than claiming a universal Canadian convention.
   A correct, mistake-free note adds ten session points and extends its streak;
   mistakes reset that streak and subtract one point, never below zero.
   **Busted!** on the study screen also opens this exercise on its own.
5. **Optional 3 × 4 Memory Flip:** six symbol/meaning or anchor-half pairs.
   A mismatch stays visible until the next flip. **Skip** is always available;
   finishing or skipping leads to the chapter reveal.

**Daily** seeds the word pool, word slide, pattern choices/sentences, and
memory deck from local `YYYY-MM-DD`.

Before recall, **Arrange sentence** offers an optional **3 × 3 sliding puzzle**.
Eight pieces of the exact sentence are shuffled around one empty cell. Tap a
piece to hear it, or a neighbouring outlined piece to hear and slide it; arrange the sentence left to right, row by row,
with the empty cell at the bottom right. Every shuffle is solvable. Use
**Show sentence · 2s** for a reminder and **Skip to recall** at any time, or
finish arranging and tap **Hide & recall**. Arranging alone does not mark a
chapter complete. Short replacement sentences with fewer than eight words
keep the original recall activity without the grid.

**Daily** is an optional chapter picker using the local `YYYY-MM-DD`, not a
schedule or another exercise. Replaying on the same day uses the same shuffle.

The home header has **‹ Apps** and **☰ Menu**; **How to play** and **Progress**
are beside the completion count. Standalone chapter screens have **‹ Chapters**,
**Rule** and **☰**. Guided exercises and Busted! use **Home**, **Rule**,
**Anchor · 2s** and **☰** in the same 48px header.
During recall, **Show sentence · 2s** sits beside **Check & reveal** and reveals
the original sentence without counting or penalizing reminders.
**Game effects** in the Menu synthesizes taps, chimes, and a soft buzz using Web
Audio. Standalone recall has no scores, stars, streaks, or countdowns. Its mistakes show a
memory-focused reminder; retry as often as you like. At the end, the original
sentence is shown again instead of a scorecard.

Android's back gesture and browser Back return to the previous screen, or close
an open Rule or Progress drawer first. Forward restores that view. Recall state
is kept only in memory for navigation and is discarded on reload.

Completed chapters and sound preference are stored in
`localStorage` under `bc-french-anchor-progress-v1`. Replay
any chapter whenever you like. **Progress** shows completed chapters you can
replay. Older saves keep their completions and sound preference;
legacy stars, review queues, and daily history are ignored and removed on the next
save. Guided builder, pattern, and proofreader mistakes use a separate
`bc-french-proofreader-v1` save containing only a `queue` of
`{chapter_id, rule_tag, box, due}` records. Misses reset that rule to box 0, due
immediately. A later mistake-free due review advances it through 1, 3, 7, 14,
and 30-day intervals (box 5 repeats at 30 days). Future-due successes do not
advance a rule again. Due proofreader rules appear first when that exercise
is reopened; reviewing is never mandatory. No daily history, scores, streaks,
languages, players, or unfinished exercises are persisted. **Reset Progress** clears
both saves and requires a
second confirmation; closing the drawer cancels it. If browser storage is
unavailable, play still works and the home status reports session-only progress.
An unfinished session is not saved.

### Key sentences to memorize

These are the bundled anchors from `puzzles.json`, not fixed game requirements.
Balanced clauses, repetition, and contrasts make the grammar pattern audible
and memorable. The builder and standalone recall both rebuild the exact anchor.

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

The sentences illustrate these concepts; chapter-authored pattern matching and
proofreading reinforce the same beginner grammar:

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

Each object in `puzzles.json` is a self-contained chapter. All exercises,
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
   grammar in English. Update the guided exercise data described below too.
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

Optional `vocabulary` entries have a chapter-unique nonempty `id`, a `surface`
that is an exact substring of the referenced anchor chunk, a natural English
`meaning`, and a zero-based integer `chunk_index`. Omit the array or use `[]`
for chapters without vocabulary. Update these entries when replacing a sentence;
invalid references, duplicate IDs and mismatched text are authoring errors.

### Authoring exercise data

Every chapter also requires these fields. Rule tags are chapter-local keys;
`clause_index` is the zero-based insertion-order index of the matching key in
`rule_clauses`. Runtime validation rejects mismatched references with a precise
`puzzles.json[...]` authoring error.

- `word_sentence`: `en`, `he`, the four exact `target_tiles` in anchor order,
  one or two distinct `distractor_tiles`, `rule_tag`, and `clause_index`.
  The selected clause should explain the near-miss grammar. Hebrew translations
  use masculine singular where a gendered form is necessary.
- `pattern_match`: `rule_tag`, `clause_index`, two distinct `choices`, and exactly
  two `sentences` with `before`, `after`, `valid_choice`, and short English `why`.
  `valid_choice` is one candidate string, or an array if both candidates are legal.
  Each sentence accepts any listed valid candidate; the learner need not test
  every candidate or classify both sentences.
- `proofreader_cards`: at least two cards, including a clean card and a sabotaged
  card. Each has a unique `id`, `rule_tag`, `clause_index`, `note_type` (`text_msg`,
  `sign`, or `teen_note`), 2–16 separate word/punctuation `tokens`, `errors`, and
  `clean_explanation`. Use zero to two errors, each with a unique `token_index`,
  exactly three distinct `fixes`, a changed `correct_fix` contained in those
  choices, and `one_line_rule`. Leading/trailing spaces in punctuation tokens
  are meaningful and displayed as `␠`; do not trim them. Author notes to occupy
  two or three token rows at 480 × 854 before and after repairs; the browser
  suite measures every bundled card, including feedback and repair-dock states.
- `memory_pairs`: exactly six `[front_a, front_b]` pairs (twelve distinct short
  labels), combining punctuation/accent cues with pairs of actual anchor chunks.
  Keep all text readable at 14px in a 3-column, 4-row grid.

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
gameplay instructions are 16px. Regular portrait play fits without scrolling.
Shorter screens or longer notices can scroll within the content area, with a
visible direction hint; primary actions stay fixed below it. Rules and progress
use scrollable drawers with the same hints and an always-visible close button. On desktop,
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
Open [petit-ancrage/tools/make-icons.html](./petit-ancrage/tools/make-icons.html)
to regenerate and download both icons. Replace the PNGs in `petit-ancrage/`
and increment that app's service-worker cache version.

### Airplane-mode checklist

1. While online, wait for **Saved for offline**, then close the app.
2. Enable Airplane mode and turn Wi-Fi off.
3. Reopen the installed app; all eight chapters should be present.
4. Open Rule, use Show sentence · 2s during recall, and complete a chapter.
   Toggle Game effects in the Menu.
5. Try Daily, and reload after completing a recall.
   Also finish a guided journey offline, try EN / עב, both pattern sentences and Skip,
   punctuation repairs, and Skip from Memory Flip.
6. Verify completed chapters survive the reload.
7. Restore connectivity. No sign-in or upload is required.

`sw.js` precaches the shell, scripts, CSS, puzzles, manifest, PNGs, and icon maker
into the cache named by **`CACHE_NAME` in `sw.js`**. Requests within its scope are cache-first.
Activation prunes only older `petit-ancrage-` caches. Increment the cache
version whenever publishing changes to cached resources; otherwise users retain
the existing cached release. A new worker activates immediately, so finish an
active chapter before reloading for an update.

## GitHub Pages deployment

1. Push these files to `main`.
2. In **Settings → Pages → Build and deployment**, select **GitHub Actions**.
3. Run **Deploy GitHub Pages**, or push to `main` to trigger it.
4. Open `https://<username>.github.io/<repo>/`
   (this repository: <https://orenshir.github.io/KidsGames/>).

The workflow tests the app and companions, stages the root directory, shared assets and
four app directories, including the anchor icon maker, in `_site`, then uploads it to Pages.
There is no compilation or bundling.
The app uses `./` URLs and needs no routing rewrites or repository-name edits.
The development server's `/KidsGames/` path deliberately exercises subpath
hosting. Private repositories need a plan supporting private-repository Pages.

## Test and maintain with Copilot cloud agent

Playwright is **test-only tooling**, not a shipped application dependency.

Keep edits in the module that owns the responsibility: `petit-ancrage/app.js`
handles navigation, practice controllers, and persistence; `views.js` renders
screens; `audio.js` synthesizes effects; `shared/speech.js` and `shared/speech-settings.js`
provide the speech engine and navigation/Menu shared by all apps; `content.js` validates chapters;
`puzzle.js` handles seeded shuffles and sentence pieces; `dom.js` provides shared
DOM helpers. These are native ES modules, with no bundling step.

Core recall and navigation tests stay in `tests/app.spec.js`. Speech, sliding,
content validation, layout, and progress have separate matching `.spec.js`
files, so changes to independent features need not touch the same large file.
`tests/helpers.js` shares phone-fit, recall, and grid-solving helpers.

```sh
npm ci # Only if test dependencies are missing
command -v google-chrome || command -v google-chrome-stable
npm run lint
npm run test:chrome
npm run test:chrome -- tests/app.spec.js -g "completes time_frames"
PLAYWRIGHT_CHANNEL=chrome npm run check
PLAYWRIGHT_CHANNEL=chrome npm run screenshots
PLAYWRIGHT_CHANNEL=chrome npm run screenshots:all # Only for a complete gallery refresh
```

Interactive agents must check for installed Chrome first and use it immediately,
not attempt Chromium installation before falling back to Chrome. Do not run
`npx playwright install --with-deps chromium`, another browser installer, or
system-dependency installation unless the user explicitly requests that
installation in the current conversation. General permission to test does not
authorize browser installation. If Chrome is absent, use already-installed bundled
Chromium via `npm test`; if neither is available, report validation as blocked
without installing anything. Do not retry a denied installation or create a
temporary configuration. Default package scripts and CI still use bundled Chromium
unless Chrome is selected.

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
