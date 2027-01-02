import { explanationSpeech } from './dom.js'

export function validateChapters(items) {
  const require = (valid, path, message) => {
    if (!valid) throw new Error(`${path}: ${message}`)
  }
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  const ids = new Set()
  require(Array.isArray(items) && items.length > 0, 'puzzles.json', 'provide at least one chapter')
  for (const [index, item] of items.entries()) {
    const path = `puzzles.json[${index}]`
    require(item && typeof item === 'object', path, 'provide a chapter object')
    for (const key of ['id', 'title', 'learning_goal', 'meaning', 'bc_strand', 'culture_note', 'micro_rule', 'contrast_example']) {
      require(text(item[key]), `${path}.${key}`, 'provide non-empty text')
    }
    require(!ids.has(item.id), `${path}.id`, 'chapter IDs must be unique')
    ids.add(item.id)
    require(item.rule_clauses && typeof item.rule_clauses === 'object' && !Array.isArray(item.rule_clauses),
      `${path}.rule_clauses`, 'provide keyed rule explanations')
    for (const [tag, clause] of Object.entries(item.rule_clauses)) {
      require(text(tag) && text(clause), `${path}.rule_clauses`, 'provide non-empty tags and explanations')
      try { explanationSpeech(clause, item.rule_french?.[tag]) }
      catch { throw new Error(`${path}.rule_french.${tag}: provide exact French substrings, or an empty array for English-only text`) }
    }
    try { explanationSpeech(item.micro_rule, item.micro_rule_french) }
    catch { throw new Error(`${path}.micro_rule_french: provide exact French substrings`) }
    const rule = (value, location) => require(text(value) && Object.hasOwn(item.rule_clauses, value),
      location, 'rule_tag must name a rule_clauses entry')
    require(Array.isArray(item.anchor_chunks) && item.anchor_chunks.length === 4,
      `${path}.anchor_chunks`, 'provide four chunks')
    item.anchor_chunks.forEach((chunk, slot) => {
      const location = `${path}.anchor_chunks[${slot}]`
      require(chunk && text(chunk.text) && text(chunk.role), location, 'provide text and role')
      rule(chunk.rule_tag, `${location}.rule_tag`)
    })
    if (item.vocabulary !== undefined) {
      require(Array.isArray(item.vocabulary), `${path}.vocabulary`, 'provide an array')
      const vocabularyIds = new Set()
      item.vocabulary.forEach((entry, slot) => {
        const location = `${path}.vocabulary[${slot}]`
        require(entry && text(entry.id) && !vocabularyIds.has(entry.id),
          `${location}.id`, 'provide a non-empty, unique vocabulary ID')
        vocabularyIds.add(entry.id)
        require(Number.isInteger(entry.chunk_index) && entry.chunk_index >= 0 &&
          entry.chunk_index < item.anchor_chunks.length,
        `${location}.chunk_index`, 'reference an existing anchor chunk')
        require(text(entry.surface) && item.anchor_chunks[entry.chunk_index].text.includes(entry.surface),
          `${location}.surface`, 'provide an exact substring of the referenced chunk')
        require(text(entry.meaning), `${location}.meaning`, 'provide a non-empty English meaning')
      })
    }
    require(Array.isArray(item.proofreader_cards) && item.proofreader_cards.length >= 2,
      `${path}.proofreader_cards`, 'provide at least two proofreader cards')
    const cardIds = new Set()
    item.proofreader_cards.forEach((card, slot) => {
      const location = `${path}.proofreader_cards[${slot}]`
      require(card && text(card.id) && !cardIds.has(card.id), location, 'provide a unique card ID')
      cardIds.add(card.id)
      rule(card.rule_tag, `${location}.rule_tag`)
      require(Number.isInteger(card.clause_index) &&
        Object.keys(item.rule_clauses)[card.clause_index] === card.rule_tag,
      `${location}.clause_index`, 'index must match rule_tag in rule_clauses insertion order')
      require(['text_msg', 'sign', 'teen_note'].includes(card.note_type),
        `${location}.note_type`, 'use text_msg, sign, or teen_note')
      require(Array.isArray(card.tokens) && card.tokens.length >= 2 && card.tokens.length <= 16 &&
        card.tokens.every(text), `${location}.tokens`, 'provide 2–16 non-empty word or punctuation tokens')
      require(Array.isArray(card.errors) && card.errors.length <= 2,
        `${location}.errors`, 'provide zero, one, or two errors')
      const errorIndices = new Set()
      card.errors.forEach((error, position) => {
        const errorPath = `${location}.errors[${position}]`
        require(error && Number.isInteger(error.token_index) && error.token_index >= 0 &&
          error.token_index < card.tokens.length && !errorIndices.has(error.token_index),
        `${errorPath}.token_index`, 'provide a unique index into tokens')
        errorIndices.add(error.token_index)
        require(Array.isArray(error.fixes) && error.fixes.length === 3 &&
          error.fixes.every(text) && new Set(error.fixes).size === 3,
        `${errorPath}.fixes`, 'provide three distinct repairs')
        require(error.fixes.includes(error.correct_fix) &&
          error.correct_fix !== card.tokens[error.token_index],
        `${errorPath}.correct_fix`, 'correct_fix must be a repair that changes the token')
        require(text(error.one_line_rule), `${errorPath}.one_line_rule`, 'provide a short repair explanation')
      })
      require(text(card.clean_explanation), `${location}.clean_explanation`, 'explain the correct note')
    })
    require(item.proofreader_cards.some((card) => card.errors.length === 0) &&
      item.proofreader_cards.some((card) => card.errors.length > 0),
    `${path}.proofreader_cards`, 'include a clean note and a sabotaged note')
    for (const key of ['word_sentence', 'pattern_match']) {
      const data = item[key]
      const location = `${path}.${key}`
      require(data && typeof data === 'object', location, 'provide exercise data')
      rule(data.rule_tag, `${location}.rule_tag`)
      require(Number.isInteger(data.clause_index) && Object.keys(item.rule_clauses)[data.clause_index] === data.rule_tag,
        `${location}.clause_index`, 'index must match rule_tag in rule_clauses insertion order')
    }
    const word = item.word_sentence
    require(text(word.en) && text(word.he), `${path}.word_sentence`, 'provide English and Hebrew meanings')
    require(Array.isArray(word.target_tiles) && word.target_tiles.length === 4 &&
      word.target_tiles.every((tile, slot) => tile === item.anchor_chunks[slot].text),
    `${path}.word_sentence.target_tiles`, 'provide the four exact anchor chunks in order')
    require(Array.isArray(word.distractor_tiles) && [1, 2].includes(word.distractor_tiles.length) &&
      word.distractor_tiles.every((tile) => text(tile) && !word.target_tiles.includes(tile)) &&
      new Set(word.distractor_tiles).size === word.distractor_tiles.length,
    `${path}.word_sentence.distractor_tiles`, 'provide one or two distinct near-miss chunks')
    const pattern = item.pattern_match
    require(Array.isArray(pattern.choices) && pattern.choices.length === 2 &&
      pattern.choices.every(text) && new Set(pattern.choices).size === 2,
    `${path}.pattern_match.choices`, 'provide two distinct candidate words')
    require(Array.isArray(pattern.sentences) && pattern.sentences.length === 2,
      `${path}.pattern_match.sentences`, 'provide exactly two sentences')
    pattern.sentences.forEach((sentence, slot) => {
      const valid = Array.isArray(sentence?.valid_choice) ? sentence.valid_choice : [sentence?.valid_choice]
      require(sentence && typeof sentence.before === 'string' && typeof sentence.after === 'string' &&
        text(sentence.before + sentence.after) && text(sentence.why) && valid.length > 0 &&
        new Set(valid).size === valid.length && valid.every((choice) => pattern.choices.includes(choice)),
      `${path}.pattern_match.sentences[${slot}]`, 'provide sentence parts, a reason, and valid candidate choices')
    })
    require(Array.isArray(item.memory_pairs) && item.memory_pairs.length === 6 &&
      item.memory_pairs.every((pair) => Array.isArray(pair) && pair.length === 2 && pair.every(text)) &&
      new Set(item.memory_pairs.flat()).size === 12,
    `${path}.memory_pairs`, 'provide six pairs with twelve distinct short texts')
  }
}
