export const story = {
  id: 'garden', title: "Le jardin de l'école", summary: 'Two friends help the flowers in their school garden.',
  credit: 'An original story and English translation written for French Paths.',
  model: 'In the first sentence, arrivent means “arrive”: it tells what Léa and Malik do.',
  sentences: [
    { id: 'arrival', fr: "Léa et Malik arrivent à l'école.", en: 'Léa and Malik arrive at school.' },
    { id: 'thirsty', fr: 'Dans le jardin, les fleurs ont soif.', en: 'In the garden, the flowers are thirsty.' },
    { id: 'water', fr: "Léa cherche de l'eau.", en: 'Léa looks for water.' },
    { id: 'can', fr: 'Malik trouve un arrosoir.', en: 'Malik finds a watering can.' },
    { id: 'help', fr: 'Ensemble, ils arrosent les fleurs.', en: 'Together, they water the flowers.' },
    { id: 'bee', fr: 'Une petite abeille arrive dans le jardin.', en: 'A little bee arrives in the garden.' },
    { id: 'smile', fr: 'Léa sourit : le jardin aide les abeilles.', en: 'Léa smiles: the garden helps the bees.' },
  ],
  question: {
    prompt: 'What do Léa and Malik do together to help the flowers?',
    choices: [
      { id: 'look', fr: 'Ils regardent les fleurs.', correct: false,
        feedback: 'Regardent means “look at”. Review the story and try again: the flowers need water.' },
      { id: 'water', fr: 'Ils arrosent les fleurs.', correct: true,
        feedback: 'Yes! Ils arrosent means “they water”. Together they give the flowers water.' },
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
