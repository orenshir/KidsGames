export const story = {
  id: 'fox-grapes', title: 'Le renard et les raisins', summary: 'A hungry fox spots some grapes high above him.',
  credit: 'A modern adaptation of a fable by Jean de La Fontaine and its English translation by Elizur Wright.',
  model: 'In the first sentence, voit means “sees”: it tells what the fox does.',
  sentences: [
    { id: 'sees', fr: 'Un renard voit des raisins.', en: 'A fox sees some grapes.' },
    { id: 'hungry', fr: 'Il a faim et il veut les manger.', en: 'He is hungry and wants to eat them.' },
    { id: 'far', fr: 'Mais les raisins sont trop loin.', en: 'But the grapes are too far away.' },
    { id: 'jumps', fr: 'Le renard saute pour les attraper.', en: 'The fox jumps to reach them.' },
    { id: 'cannot-reach', fr: "Il n'arrive pas à les attraper.", en: "He can't reach them." },
    { id: 'green', fr: '« Les raisins sont trop verts », dit-il.', en: '“The grapes are too green,” he says.' },
    { id: 'leaves', fr: 'Puis, le renard repart.', en: 'Then the fox leaves.' },
  ],
  question: {
    prompt: "Why can't the fox reach the grapes?",
    choices: [
      { id: 'near', fr: 'Les raisins sont tout près.', correct: false,
        feedback: 'Tout près means “very close”. Review where the grapes are and try again.' },
      { id: 'far', fr: 'Les raisins sont trop loin.', correct: true,
        feedback: 'Yes! Trop loin means “too far away”. The grapes are beyond his reach.' },
    ],
  },
}

export function validateStory(data) {
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  const require = (valid, path, message) => { if (!valid) throw new Error(`Story ${data?.id || '(unknown)'} ${path}: ${message}`) }
  require(data && text(data.id) && text(data.title) && text(data.summary) && text(data.credit) && text(data.model),
    'metadata', 'provide ID, title, summary, credit and model')
  require(Array.isArray(data.sentences) && data.sentences.length > 0, 'sentences', 'provide sentences')
  const ids = new Set()
  for (const sentence of data.sentences) {
    require(sentence && text(sentence.id) && !ids.has(sentence.id), 'sentences.id', 'provide unique sentence IDs')
    ids.add(sentence.id)
    require(text(sentence.fr) && text(sentence.en), `sentences.${sentence.id}`, 'provide French and English translations')
  }
  require(data.question && text(data.question.prompt), 'question.prompt', 'provide a question')
  require(Array.isArray(data.question.choices) && data.question.choices.length === 2, 'question.choices', 'provide two choices')
  ids.clear()
  for (const choice of data.question.choices) {
    require(choice && text(choice.id) && !ids.has(choice.id), 'question.choices.id', 'provide unique choice IDs')
    ids.add(choice.id)
    require(text(choice.fr) && text(choice.feedback) && typeof choice.correct === 'boolean',
      `question.choices.${choice.id}`, 'provide French, feedback and correctness')
  }
  require(data.question.choices.filter((choice) => choice.correct).length === 1,
    'question.choices', 'provide exactly one correct choice')
}
