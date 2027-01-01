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
}

export const parkStory = {
  id: 'park', title: 'Une promenade au parc', summary: 'Help Léa choose what to do in the park.',
  credit: 'An original story written for French Paths.',
  model: 'Au parc means “at the park”. Use the English support to explore the choices.',
  sentences: [
    { id: 'park', fr: 'Léa arrive au parc.', en: 'Léa arrives at the park.' },
    { id: 'choice', fr: 'Elle voit un chien et un arbre.', en: 'She sees a dog and a tree.',
      choices: [
        { fr: 'Elle regarde le chien.', en: 'She looks at the dog.', next: 'dog' },
        { fr: "Elle regarde l’arbre.", en: 'She looks at the tree.', next: 'tree' },
      ] },
    { id: 'dog', fr: 'Le chien joue avec une balle.', en: 'The dog plays with a ball.', next: 'dog-end' },
    { id: 'dog-end', fr: 'Léa lance la balle au chien.', en: 'Léa throws the ball to the dog.', next: null },
    { id: 'tree', fr: 'Un oiseau chante dans l’arbre.', en: 'A bird sings in the tree.', next: 'tree-end' },
    { id: 'tree-end', fr: 'Léa écoute le petit oiseau.', en: 'Léa listens to the little bird.', next: null },
  ],
}

export const picnicStory = {
  id: 'picnic', title: 'Un pique-nique', summary: 'Help Sam choose a snack for a picnic.',
  credit: 'An original story written for French Paths.',
  model: 'Une pomme means “an apple”. Use the English support to explore the choices.',
  sentences: [
    { id: 'start', fr: 'Sam prépare un pique-nique.', en: 'Sam prepares a picnic.' },
    { id: 'choice', fr: 'Sam voit une pomme et du fromage.', en: 'Sam sees an apple and some cheese.',
      choices: [
        { fr: 'Sam choisit la pomme.', en: 'Sam chooses the apple.', next: 'apple' },
        { fr: 'Sam choisit le fromage.', en: 'Sam chooses the cheese.', next: 'cheese' },
      ] },
    { id: 'apple', fr: 'Sam partage la pomme avec Léa.', en: 'Sam shares the apple with Léa.', next: null },
    { id: 'cheese', fr: 'Sam partage le fromage avec Léa.', en: 'Sam shares the cheese with Léa.', next: null },
  ],
}

export const stories = [story, parkStory, picnicStory]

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
  for (const sentence of data.sentences) {
    if ('next' in sentence) {
      require(sentence.next === null || ids.has(sentence.next), `sentences.${sentence.id}.next`, 'provide a valid destination')
    }
    if ('choices' in sentence) {
      require(Array.isArray(sentence.choices) && sentence.choices.length >= 2,
        `sentences.${sentence.id}.choices`, 'provide at least two choices')
      for (const choice of sentence.choices) {
        require(choice && text(choice.fr) && text(choice.en) && ids.has(choice.next),
          `sentences.${sentence.id}.choices`, 'provide translated choices and valid destinations')
      }
    }
  }
}
