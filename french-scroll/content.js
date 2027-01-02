export function createCards(chapters) {
  return chapters.flatMap((chapter) => [
    {
      kind: 'Sentence', chapter, french: chapter.anchor_chunks.map((chunk) => chunk.text).join(' '),
      meaning: chapter.meaning, rule: chapter.micro_rule,
      rule_french: chapter.micro_rule_french,
    },
    ...(chapter.vocabulary || []).map((word) => ({
      kind: 'Word in context', chapter, french: word.surface, meaning: word.meaning,
      context: chapter.anchor_chunks[word.chunk_index].text,
      rule: chapter.rule_clauses[chapter.anchor_chunks[word.chunk_index].rule_tag],
      rule_french: chapter.rule_french[chapter.anchor_chunks[word.chunk_index].rule_tag],
    })),
    ...chapter.anchor_chunks.map((chunk) => ({
      kind: 'One small rule', chapter, french: chunk.text,
      meaning: chunk.role, rule: chapter.rule_clauses[chunk.rule_tag],
      rule_french: chapter.rule_french[chunk.rule_tag],
    })),
    ...chapter.pattern_match.sentences.map((sentence, index) => ({
      kind: index === 0 ? 'Try with support' : 'Try from memory', chapter, sentence,
      choices: chapter.pattern_match.choices,
      rule: chapter.rule_clauses[chapter.pattern_match.rule_tag],
      rule_french: chapter.rule_french[chapter.pattern_match.rule_tag],
    })),
  ])
}

export function createTopicCards(topics) {
  return topics.flatMap((chapter) => [
    ...chapter.models.map((entry) => ({ kind: 'Sentence', chapter, ...entry })),
    ...chapter.words.map(([french, meaning]) => ({
      kind: 'Vocabulary', chapter, french, meaning,
      context: chapter.models.find((entry) => entry.french.includes(french))?.french,
    })),
    ...chapter.practices.map((sentence, index) => ({
      kind: index === 0 ? 'Try with support' : 'Try from memory', chapter, sentence, choices: sentence.choices,
    })),
  ])
}
