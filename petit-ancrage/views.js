import { action, escape, explanationMarkup } from './dom.js'
import { today, adjacentCells } from './puzzle.js'

const proofTokenText = (token) => token.replaceAll(' ', '␠').replaceAll('\u00a0', '␠')

export function createViews({
  getState, paint, listenButton, connectionText, completionCount,
  keySentence, sentenceBits, arranged, proofCard,
}) {
  function renderHome() {
    const { chapters, progress } = getState()
    paint(`<section class="screen home-screen">
      <div class="masthead"><div><p class="eyebrow">BC CORE FRENCH · GRADES 6–8</p><h1>Petit Ancrage</h1></div></div>
      <div class="subtitle">${explanationMarkup('Study a sentence. Practise, then check your memory.')}</div>
      <div class="status-line"><span>${completionCount()}/${chapters.length} chapters completed</span><div class="status-actions">${action('help', 'How to play')}${action('progress', 'Progress')}</div></div>
      <div class="chapter-grid">${chapters.map((item, index) => action('chapter',
        `<span class="number">CHAPTER ${String(index + 1).padStart(2, '0')}</span><span>${escape(item.title)}</span><small>${progress.completed.includes(item.id) ? '✓ Completed' : 'Study · recall'}</small>`,
        'chapter', `data-id="${escape(item.id)}"`)).join('')}</div>
      <div class="status-line"><span>${escape(connectionText())}</span><span>Daily seed: ${today()}</span></div>
    </section>`, action('daily', 'Daily · Start', 'primary'))
  }

  function renderEntry() {
    const { chapter, session, chapters } = getState()
    const item = chapter
    const daily = session.seed !== `chapter:${item.id}`
    paint(`<section class="screen entry">
      <p class="eyebrow">${daily ? `DAILY · ${escape(session.seed)}` : `CHAPTER ${chapters.indexOf(item) + 1}`} · STUDY</p>
      <div class="masthead"><h1>${escape(item.title)}</h1>${listenButton()}</div>
      <p id="speech-note" class="subtitle" hidden></p>
      <div class="card rule-card">
        <h2>The concept</h2>${explanationMarkup(item.micro_rule)}
      </div>
      <div class="anchor-slots" aria-label="Anchor sentence">${item.anchor_chunks.map((chunk, index) =>
        action('role', escape(chunk.text), `role-slot role-${index}`, `data-index="${index}" lang="fr"`)).join('')}</div>
      <p class="meaning"><strong>Meaning:</strong> ${escape(item.meaning)}</p>
      <div class="entry-extra"><p class="role-info" id="role-info">Tap chunks.</p>${action('retrieve', 'Memory check')}${action('proofreader', 'Busted!')}</div>
    </section>`, action('journey', 'Start chapter', 'primary') +
      (sentenceBits().length ? action('arrange', 'Arrange sentence') : '') +
      action('start', 'Hide & recall'))
  }

  function renderBuilder() {
    const { chapter, round } = getState()
    const word = chapter.word_sentence
    paint(`<section class="screen builder">
      <h2>${round.done ? 'Sentence recalled' : 'Recall the sentence'}</h2>
      <p id="speech-note" class="subtitle" hidden></p>
      <div class="card meaning-prompt">${action('language', 'EN / עב', '', `aria-label="Switch meaning to ${round.language === 'en' ? 'Hebrew' : 'English'}" aria-pressed="${round.language === 'he'}"`)}
        <p lang="${round.language}" dir="${round.language === 'he' ? 'rtl' : 'ltr'}">${escape(word[round.language])}</p></div>
      ${round.done ? `<div class="builder-result" lang="fr">${escape(word.target_tiles.join(' '))}</div>` : `
      <div class="play-space">
      <div class="sentence-well builder-tray" role="group" aria-label="Your French sentence">
        ${round.chosen.map((index, slot) => action('builder-unplace',
          escape(round.bank.find((tile) => tile.index === index).text), 'tile',
          `data-index="${slot}" lang="fr"`)).join('')}
        ${round.chosen.length ? '' : '<p class="placeholder">Your sentence goes here</p>'}
      </div>
      <div class="tile-bank builder-bank" role="group" aria-label="French tile pool">${round.bank.map((tile) =>
        action('builder-place', escape(tile.text), 'tile',
          `data-index="${tile.index}" lang="fr" ${round.chosen.includes(tile.index) ? 'disabled' : ''}`)).join('')}</div>
      </div>`}
      <div class="builder-feedback" role="status">${explanationMarkup(round.feedback || 'Tap four chunks in order. Tap a placed chunk to undo.')}</div>
    </section>`, action(round.done ? 'builder-next' : 'builder-check', round.done ? 'Next · Word slide' : 'Check', 'primary') +
      (round.done ? listenButton() : ''))
  }

  function renderPattern() {
    const { round } = getState()
    const sentence = round.sentences[round.index]
    const choice = round.choices[round.candidate]
    const spoken = sentence.before + choice + sentence.after
    paint(`<section class="screen pattern">
      <p class="eyebrow">OPTIONAL · PATTERN PRACTICE · ${round.index + 1}/2</p>
      <div class="masthead"><h1>Complete the sentence</h1>${round.done ? listenButton(spoken, 'Hear the completed sentence') : ''}</div>
      <div class="instruction">${explanationMarkup('Read the sentence. Tap a word to fill the gap.')}</div>
      <p id="speech-note" class="subtitle" hidden></p>
      <div class="card pattern-sentence">
        <p lang="fr">${escape(sentence.before)}<span class="pattern-slot">${round.done ? escape(choice) : '<span aria-hidden="true">___</span><span class="sr-only">blank</span>'}</span>${escape(sentence.after)}</p>
        ${round.feedback ? `<div class="pattern-why">${explanationMarkup(sentence.why)}</div>` : ''}
      </div>
      <div class="pattern-choices" role="group" aria-label="Candidate words">${round.choices.map((candidate, index) =>
        action('pattern-choice', escape(candidate), '',
          `data-index="${index}" lang="fr" aria-pressed="${round.candidate === index}" ${round.done ? 'disabled' : ''}`)).join('')}</div>
      <div class="feedback" role="status">${explanationMarkup(round.feedback || 'One sentence at a time. You can skip this bonus round.')}</div>
    </section>`, action('pattern-skip', 'Skip to Busted!') +
      (round.done ? action('pattern-next', round.index === 0 ? 'Next sentence' : 'Next · Busted!', 'primary') : ''))
  }

  function renderMemory() {
    const { round } = getState()
    paint(`<section class="screen memory">
      <p class="eyebrow">OPTIONAL COOLDOWN</p>
      <h1>Memory flip</h1>
      <div class="memory-grid" role="group" aria-label="Six memory pairs">${round.cards.map((card, index) => {
        const matched = round.matched.includes(card.pair)
        const visible = matched || round.faceUp.includes(index)
        return action('memory-flip', visible ? escape(card.text) : '<span aria-hidden="true">?</span>',
          `memory-card ${matched ? 'matched' : ''}`,
          `data-index="${index}" aria-label="Card ${index + 1}${visible ? `: ${escape(card.text)}` : ': face down'}" aria-pressed="${visible}" ${matched ? 'disabled' : ''}`)
      }).join('')}</div>
      <div class="feedback" role="status">${explanationMarkup(round.feedback)}</div>
    </section>`, action('memory-skip', 'Skip') +
      (round.matched.length === 6 ? action('journey-finish', 'Next', 'primary') : ''))
  }

  function renderJourneyResults() {
    const { chapter } = getState()
    paint(`<section class="screen results"><p class="eyebrow">CHAPTER PRACTICE COMPLETE</p>
      <div class="masthead"><h1>Your key sentence</h1>${listenButton()}</div>
      <p id="speech-note" class="subtitle" hidden></p>
      <div class="card"><p class="result-sentence" lang="fr">${escape(keySentence())}</p>
      <p class="meaning">${escape(chapter.meaning)}</p></div>
      <div class="card rule-card">${explanationMarkup(chapter.micro_rule)}</div>
      <p class="subtitle">Your anchor is saved. Bonus exercises never block chapter completion.</p></section>`,
    action('retrieve', 'Check my memory', 'primary') + action('journey', 'Play again') + action('home', 'Chapters'))
  }

  function renderProofreader() {
    const { chapter, session, round, proofreaderStorageAvailable } = getState()
    const card = proofCard()
    const game = session.proofreader
    const error = card.errors.find((item) => item.token_index === round.selected)
    const context = `${card.rule_tag.replaceAll('_', ' ')} · ${card.errors.length
      ? `Find ${card.errors.length} trap${card.errors.length === 1 ? '' : 's'}`
      : 'Clean note — tap Valid'}`
    paint(`<section class="screen proofreader" data-type="proofreader">
      <p class="proof-context" title="${escape(context)}">${escape(context)}</p>
      <div class="round-top"><h1>Busted!</h1><small>Note ${round.index + 1}/${game.cards.length}</small>${round.done
        ? listenButton(card.tokens.map((token, index) => round.repairs[index] ?? token).join(' '), 'Hear the validated note') : ''}</div>
      <p id="speech-note" class="subtitle" hidden></p>
      <div class="proof-instruction">${explanationMarkup('Tap a trap, then repair it. ␠ means a space.')}</div>
      <div class="proof-note card" role="group" aria-label="French ${escape(card.note_type.replaceAll('_', ' '))}" lang="fr">
        ${card.tokens.map((token, index) => action('proof-token',
          escape(proofTokenText(round.repairs[index] ?? token)),
          `proof-token ${Object.hasOwn(round.repairs, index) ? 'repaired' : ''}`,
          `data-index="${index}" aria-pressed="${round.selected === index}" ${round.done || Object.hasOwn(round.repairs, index) ? 'disabled' : ''}`)).join('')}
      </div>
      <div class="proof-feedback" role="status">
        ${explanationMarkup(round.feedback || 'Find the traps, or choose No Bugs for a clean note.')}
        ${round.showClause ? `<div class="rule-clause highlight">${explanationMarkup(chapter.rule_clauses[card.rule_tag])}</div>
          <div class="proof-fix">${explanationMarkup(round.oneLine)}</div>` : ''}
      </div>
      <small class="proof-score">Streak: ${game.streak} · Points: ${game.points}${!proofreaderStorageAvailable ? ' · Reviews session-only' : ''}</small>
      <div class="repair-dock" role="group" aria-label="Repair choices" ${!error || round.done ? 'hidden' : ''}>
        ${error && !round.done ? error.fixes.map((fix, index) =>
          action('proof-fix', escape(proofTokenText(fix)), '', `data-index="${index}" lang="fr"`)).join('') : ''}
      </div>
    </section>`, round.done ? action('proof-next', 'Next', 'primary')
      : action('proof-valid', 'No Bugs · Valid') + action('proof-check', 'Check', 'primary'))
  }

  function renderArrange() {
    const { session } = getState()
    const { bits, cells } = session.grid
    const solved = arranged()
    const movable = adjacentCells(cells.indexOf(null))
    paint(`<section class="screen arrangement">
      <p class="eyebrow">OPTIONAL · SENTENCE PRACTICE</p>
      <h1>${session.journey ? 'Word slide' : 'Arrange the sentence'}</h1>
      <div class="instruction">${explanationMarkup('Tap any card to hear its French. Outlined cards slide into the empty cell. Read row by row; leave the empty cell last.')}</div>
      <p id="speech-note" class="subtitle" hidden></p>
      <div class="sentence-grid" role="group" aria-label="Sliding sentence puzzle">${cells.map((bit, cell) =>
        bit === null ? `<span class="empty-cell"><span class="sr-only">Empty cell, row ${Math.floor(cell / 3) + 1}, column ${cell % 3 + 1}</span></span>` :
          action('slide', escape(bits[bit]), 'grid-tile',
            `data-index="${cell}" data-bit="${bit}" data-movable="${!solved && movable.includes(cell)}" lang="fr" aria-label="${escape(bits[bit])}, row ${Math.floor(cell / 3) + 1}, column ${cell % 3 + 1}. Tap to hear${!solved && movable.includes(cell) ? ' and slide' : ''}."`)).join('')}</div>
      <div class="feedback" role="status">${explanationMarkup(solved
        ? `Sentence arranged. Say it aloud, then ${session.journey ? 'continue to pattern practice' : 'try recalling it'}.`
        : `Tap an outlined card, or skip to ${session.journey ? 'pattern practice' : 'recall'}. No timer or penalties.`)}</div>
    </section>`, (session.journey ? '' : action('peek', 'Show sentence · 2s', '', 'id="anchor"')) +
      action(session.journey ? 'slide-next' : 'start',
        session.journey ? (solved ? 'Next · Pattern practice' : 'Skip to pattern practice') : (solved ? 'Hide & recall' : 'Skip to recall'), 'primary'))
  }

  function renderPlay() {
    const { chapter, round } = getState()
    paint(`<section class="screen gameplay" data-type="recall">
        <div class="round-top"><h2>Recall the sentence</h2></div>
        <div class="instruction">${explanationMarkup('Tap chunks in the order you studied. Tap a placed chunk to undo.')}</div>
        <div class="play-space">
          <div class="sentence-well" aria-label="Your sentence">${round.chosen.length ? round.chosen.map((index, position) =>
            action('unplace', escape(chapter.anchor_chunks[index].text), 'tile',
              `data-index="${position}" lang="fr"`)).join('') : '<p class="placeholder">Your sentence goes here</p>'}</div>
          <div class="tile-bank" aria-label="Scrambled chunks">${round.bank.map((chunk) =>
            action('place', escape(chunk.text), 'tile', `data-index="${chunk.index}" lang="fr" ${round.chosen.includes(chunk.index) ? 'disabled' : ''}`)).join('')}</div>
        </div>
      <div class="feedback" role="status">${explanationMarkup(round.feedback || 'Need a reminder? Show the sentence for two seconds.')}</div>
    </section>`, action('peek', 'Show sentence · 2s', '', 'id="anchor"') + action('check', 'Check & reveal', 'primary'))
  }

  function renderResults() {
    const { chapter } = getState()
    paint(`<section class="screen results">
      <p class="eyebrow">SENTENCE REBUILT</p>
      <div class="masthead"><h1>Your key sentence</h1>${listenButton()}</div>
      <p id="speech-note" class="subtitle" hidden></p>
      <div class="play-space">
      <div class="card"><h2>${escape(chapter.title)}</h2>
        <p class="result-sentence" lang="fr">${escape(keySentence())}</p>
        <p class="meaning"><strong>Meaning:</strong> ${escape(chapter.meaning)}</p></div>
      <div class="card rule-card"><h2>The concept</h2>${explanationMarkup(chapter.micro_rule)}</div>
      <div class="subtitle">${explanationMarkup('Try recalling without tiles, then revisit after a break. No schedule, no timer.')}</div>
      </div><small>${escape(connectionText())}</small>
    </section>`, action('retrieve', 'Check my memory', 'primary') + action('journey', 'Play again') + action('home', 'Chapters'))
  }

  function renderRetrieval() {
    const { chapter, round } = getState()
    paint(`<section class="screen results retrieval">
      <p class="eyebrow">${round.correct ? 'SENTENCE CHECKED' : round.revealed ? 'REVIEW THE MODEL' : 'NO-TILE SENTENCE CHECK'}</p>
      <div class="masthead"><h1>${round.correct ? (round.usedReview ? 'Correct with review' : 'Recalled this time') : round.revealed ? 'Compare your sentence' : 'Check my memory'}</h1>${round.revealed ? listenButton() : ''}</div>
      <p id="speech-note" class="subtitle" hidden></p>
      <div class="card"><h2>${escape(chapter.title)}</h2>
        <p class="meaning"><strong>Meaning:</strong> ${escape(chapter.meaning)}</p>
        ${round.revealed ? `<p class="result-sentence" lang="fr">${escape(keySentence())}</p>` : ''}
        ${round.revealed && !round.correct && round.answer.trim()
          ? `<p class="attempt"><strong>Your attempt:</strong> <span lang="fr">${escape(round.answer)}</span></p>` : ''}
      </div>
      ${round.revealed
        ? `<div class="card rule-card">${explanationMarkup(chapter.micro_rule)}</div>
          <div class="subtitle">${explanationMarkup(round.correct
            ? (round.usedReview ? 'Try a fresh check without Rule or the model before stopping.'
              : 'Done for now? Try again after a break or tomorrow without help. This check does not prove lasting memory.')
            : 'Read or trace the model. Hide it and try again, or play games for more practice.')}</div>`
        : `<label for="recall-answer">Write the French sentence from memory</label>
          <textarea id="recall-answer" lang="fr" rows="3" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-describedby="recall-hint">${escape(round.answer)}</textarea>
          <div id="recall-hint" class="subtitle">${explanationMarkup('Picture the scene first. Words, accents and punctuation matter; capitals and spacing do not.')}</div>`}
      <div class="retrieval-feedback" role="status">${explanationMarkup(round.feedback)}</div>
    </section>`, round.revealed
      ? action('retrieve', 'Try again', 'primary') + action('journey', 'Play games') + action('home', 'Chapters')
      : action('start', 'Use chunks') + action('retrieve-check', 'Check', 'primary') + action('retrieve-reveal', 'Review model'))
  }

  return {
    renderHome,
    renderEntry,
    renderBuilder,
    renderPattern,
    renderMemory,
    renderJourneyResults,
    renderProofreader,
    renderArrange,
    renderPlay,
    renderResults,
    renderRetrieval,
  }
}
