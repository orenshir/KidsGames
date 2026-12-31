export const story = {
  id: 'afternoon', title: 'Un après-midi à Victoria', summary: 'Choose a friendly afternoon at a park or library in Victoria.',
  start_scene_id: 'start',
  scenes: [
    { id: 'start', sentences: [{ id: 'arrival', fr: "Aujourd'hui, je suis à Victoria avec mon amie Marie.", en: 'Today, I am in Victoria with my friend Marie.' }],
      choices: [
        { id: 'park', fr: 'Allons au parc !', en: "Let's go to the park!", next_scene_id: 'park' },
        { id: 'library', fr: 'Allons à la bibliothèque !', en: "Let's go to the library!", next_scene_id: 'library' },
      ] },
    { id: 'park', sentences: [{ id: 'friends', fr: 'Au parc, des amis jouent.', en: 'At the park, some friends are playing.' }, { id: 'music', fr: 'Marie aime la musique.', en: 'Marie likes music.' }],
      choices: [
        { id: 'play', fr: 'Je vais jouer avec mes amis.', en: "I'm going to play with my friends.", next_scene_id: 'game' },
        { id: 'walk', fr: 'Je préfère marcher avec Marie.', en: 'I prefer walking with Marie.', next_scene_id: 'walk' },
      ] },
    { id: 'library', sentences: [{ id: 'books', fr: 'À la bibliothèque, nous trouvons un livre sur les parcs.', en: 'At the library, we find a book about parks.' }],
      choices: [
        { id: 'read', fr: 'Nous lisons ensemble.', en: 'We read together.', next_scene_id: 'quiet' },
        { id: 'explore', fr: 'Nous allons voir un parc.', en: 'We go to see a park.', next_scene_id: 'walk' },
      ] },
    { id: 'game', sentences: [{ id: 'happy', fr: 'Je joue avec mes amis et je suis content.', en: 'I play with my friends and I am happy.' }],
      choices: [
        { id: 'rest', fr: 'Je fais une pause avec Marie.', en: 'I take a break with Marie.', next_scene_id: 'quiet' },
        { id: 'share', fr: 'Je raconte le jeu à Marie.', en: 'I tell Marie about the game.', next_scene_id: 'together' },
      ] },
    { id: 'walk', sentences: [{ id: 'walk', fr: 'Nous marchons près des grands arbres.', en: 'We walk near the tall trees.' }, { id: 'birds', fr: 'Nous écoutons les oiseaux.', en: 'We listen to the birds.' }],
      choices: [
        { id: 'sit', fr: 'Nous restons ici pour lire.', en: 'We stay here to read.', next_scene_id: 'quiet' },
        { id: 'talk', fr: 'Nous parlons de notre promenade.', en: 'We talk about our walk.', next_scene_id: 'together' },
      ] },
    { id: 'quiet', ending_label: 'A quiet moment', sentences: [{ id: 'end', fr: "Nous lisons ensemble. C'est un bel après-midi.", en: 'We read together. It is a lovely afternoon.' }], choices: [] },
    { id: 'together', ending_label: 'A story to share', sentences: [{ id: 'end', fr: 'Marie sourit. Demain, nous allons revenir ensemble.', en: 'Marie smiles. Tomorrow, we are going to come back together.' }], choices: [] },
  ],
}

export function validateStory(data) {
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  const require = (valid, path, message) => { if (!valid) throw new Error(`Story ${data?.id || '(unknown)'} ${path}: ${message}`) }
  require(data && text(data.id) && text(data.title) && text(data.summary) && text(data.credit),
    'metadata', 'provide ID, title, summary and credit')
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
