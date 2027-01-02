export const wordPattern = /\p{L}+(?:[’'-]\p{L}+)*/gu
export const normalize = (text) => text.normalize('NFC').toLocaleLowerCase('fr')
  .replace(/[’‘]/g, "'").replace(/[.,!?;:«»“”"]/g, '').replace(/\s+/g, ' ').trim()
const chunk = (fr, en, meanings) => ({
  fr, en, words: (fr.match(wordPattern) || []).map((word, index) => ({
    fr: word, en: meanings[index].split('|')[0], answers: meanings[index].split('|'),
  })),
})
const line = (id, fr, en, chunks) => ({ id, fr, en, chunks })

export const story = {
  id: 'fox-grapes', title: 'Le renard et les raisins', summary: 'A hungry fox spots some grapes high above him.',
  credit: 'A modern adaptation of a fable by Jean de La Fontaine and its English translation by Elizur Wright.',
  model: 'Voit means “sees”: it tells what the fox does. Tap a word or phrase for its meaning here.',
  sentences: [
    line('sees', 'Un renard voit des raisins.', 'A fox sees some grapes.', [
      chunk('Un renard', 'A fox', ['a|an', 'fox']),
      chunk('voit', 'sees', ['sees|see']),
      chunk('des raisins.', 'some grapes.', ['some', 'grapes']),
    ]),
    line('hungry', 'Il a faim et il veut les manger.', 'He is hungry and wants to eat them.', [
      chunk('Il a faim', 'He is hungry', ['he', 'has|have', 'hunger|hungry']),
      chunk('et il veut', 'and wants', ['and', 'he', 'wants|wants to']),
      chunk('les manger.', 'to eat them.', ['them', 'eat|to eat']),
    ]),
    line('far', 'Mais les raisins sont trop loin.', 'But the grapes are too far away.', [
      chunk('Mais les raisins', 'But the grapes', ['but', 'the', 'grapes']),
      chunk('sont trop loin.', 'are too far away.', ['are', 'too', 'far|far away']),
    ]),
    line('jumps', 'Le renard saute pour les attraper.', 'The fox jumps to reach them.', [
      chunk('Le renard', 'The fox', ['the', 'fox']),
      chunk('saute', 'jumps', ['jumps|jump']),
      chunk('pour les attraper.', 'to reach them.', ['to|in order to', 'them', 'reach|to reach|catch|to catch']),
    ]),
    line('cannot-reach', "Il n'arrive pas à les attraper.", "He can't reach them.", [
      chunk("Il n'arrive pas", "He can't", ['he', "does not manage|doesn't manage", 'not']),
      chunk('à les attraper.', 'reach them.', ['to', 'them', 'reach|to reach|catch|to catch']),
    ]),
    line('green', '« Les raisins sont trop verts », dit-il.', '“The grapes are too green,” he says.', [
      chunk('« Les raisins', '“The grapes', ['the', 'grapes']),
      chunk('sont trop verts »,', 'are too green,”', ['are', 'too', 'green|unripe']),
      chunk('dit-il.', 'he says.', ['he says|says he']),
    ]),
    line('leaves', 'Puis, le renard repart.', 'Then the fox leaves.', [
      chunk('Puis,', 'Then', ['then']),
      chunk('le renard', 'the fox', ['the', 'fox']),
      chunk('repart.', 'leaves.', ['leaves|leaves again|goes away']),
    ]),
  ],
}

export const parkStory = {
  id: 'park', title: 'Une promenade au parc', summary: 'Léa meets a dog and hears a bird in the park.',
  credit: 'An original story written for French Paths.',
  model: 'Au parc means “at the park”. Tap a word or phrase for its meaning here.',
  sentences: [
    line('park', 'Léa arrive au parc.', 'Léa arrives at the park.', [
      chunk('Léa arrive', 'Léa arrives', ['Léa|Lea', 'arrives|arrive']),
      chunk('au parc.', 'at the park.', ['at the|to the', 'park']),
    ]),
    line('sees', 'Elle voit un chien et un arbre.', 'She sees a dog and a tree.', [
      chunk('Elle voit', 'She sees', ['she', 'sees|see']),
      chunk('un chien', 'a dog', ['a|an', 'dog']),
      chunk('et un arbre.', 'and a tree.', ['and', 'a|an', 'tree']),
    ]),
    line('dog', 'Le chien joue avec une balle.', 'The dog plays with a ball.', [
      chunk('Le chien joue', 'The dog plays', ['the', 'dog', 'plays|play']),
      chunk('avec une balle.', 'with a ball.', ['with', 'a|an', 'ball']),
    ]),
    line('ball', 'Léa lance la balle au chien.', 'Léa throws the ball to the dog.', [
      chunk('Léa lance la balle', 'Léa throws the ball', ['Léa|Lea', 'throws|throw', 'the', 'ball']),
      chunk('au chien.', 'to the dog.', ['to the', 'dog']),
    ]),
    line('bird', 'Un oiseau chante dans l’arbre.', 'A bird sings in the tree.', [
      chunk('Un oiseau chante', 'A bird sings', ['a|an', 'bird', 'sings|sing']),
      chunk('dans l’arbre.', 'in the tree.', ['in', 'the tree']),
    ]),
    line('listens', 'Léa écoute le petit oiseau.', 'Léa listens to the little bird.', [
      chunk('Léa écoute', 'Léa listens to', ['Léa|Lea', 'listens to|listen to']),
      chunk('le petit oiseau.', 'the little bird.', ['the', 'little|small', 'bird']),
    ]),
  ],
}

export const picnicStory = {
  id: 'picnic', title: 'Un pique-nique', summary: 'Sam shares a picnic with Léa.',
  credit: 'An original story written for French Paths.',
  model: 'Une pomme means “an apple”. Tap a word or phrase for its meaning here.',
  sentences: [
    line('start', 'Sam prépare un pique-nique.', 'Sam prepares a picnic.', [
      chunk('Sam prépare', 'Sam prepares', ['Sam', 'prepares|prepare']),
      chunk('un pique-nique.', 'a picnic.', ['a|an', 'picnic']),
    ]),
    line('sees', 'Sam voit une pomme et du fromage.', 'Sam sees an apple and some cheese.', [
      chunk('Sam voit', 'Sam sees', ['Sam', 'sees|see']),
      chunk('une pomme', 'an apple', ['a|an', 'apple']),
      chunk('et du fromage.', 'and some cheese.', ['and', 'some', 'cheese']),
    ]),
    line('apple', 'Sam partage la pomme avec Léa.', 'Sam shares the apple with Léa.', [
      chunk('Sam partage', 'Sam shares', ['Sam', 'shares|share']),
      chunk('la pomme', 'the apple', ['the', 'apple']),
      chunk('avec Léa.', 'with Léa.', ['with', 'Léa|Lea']),
    ]),
    line('cheese', 'Sam partage le fromage avec Léa.', 'Sam shares the cheese with Léa.', [
      chunk('Sam partage', 'Sam shares', ['Sam', 'shares|share']),
      chunk('le fromage', 'the cheese', ['the', 'cheese']),
      chunk('avec Léa.', 'with Léa.', ['with', 'Léa|Lea']),
    ]),
  ],
}

export const stories = [story, parkStory, picnicStory]
export const unitKey = (unit) => `${normalize(unit.fr)}:${normalize(unit.en)}`
export const sentenceUnits = (sentence) => sentence.chunks.flatMap((part) => [part, ...part.words])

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
    require(!('choices' in sentence) && !('next' in sentence), `sentences.${sentence.id}`, 'stories must be linear')
    require(Array.isArray(sentence.chunks) && sentence.chunks.length > 0,
      `sentences.${sentence.id}.chunks`, 'provide contextual translations')
    require(sentence.chunks.map((part) => part.fr).join(' ') === sentence.fr &&
      sentence.chunks.map((part) => part.en).join(' ') === sentence.en,
    `sentences.${sentence.id}.chunks`, 'chunks must reconstruct both sentences exactly')
    for (const part of sentence.chunks) {
      require(text(part.fr) && text(part.en) && Array.isArray(part.words),
        `sentences.${sentence.id}.chunks`, 'provide French, English and word meanings')
      require(JSON.stringify(part.words.map((word) => word.fr)) === JSON.stringify(part.fr.match(wordPattern)),
        `sentences.${sentence.id}.words`, 'provide every word in order')
      require(part.words.every((word) => text(word.en) && Array.isArray(word.answers) &&
        word.answers.length > 0 && word.answers.every(text) && word.answers.includes(word.en)),
      `sentences.${sentence.id}.words`, 'provide contextual meanings and accepted answers')
    }
  }
}
