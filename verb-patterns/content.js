export const verbs = [{
  id: 'jouer', infinitive: 'jouer', meaning: 'to play',
  tenses: [{
    id: 'present', label: 'Present · now or regularly',
    construction_note: 'Keep the regular stem jou- and use the ending for each subject. Read the whole form aloud.',
    forms: [
      { subject_id: 'je', subject: 'je', answer: 'joue', segments: [{ text: 'jou', label: 'stem' }, { text: 'e', label: 'ending' }] },
      { subject_id: 'tu', subject: 'tu', answer: 'joues', segments: [{ text: 'jou', label: 'stem' }, { text: 'es', label: 'ending' }] },
      { subject_id: 'il', subject: 'il / elle / on', answer: 'joue', segments: [{ text: 'jou', label: 'stem' }, { text: 'e', label: 'ending' }] },
      { subject_id: 'nous', subject: 'nous', answer: 'jouons', segments: [{ text: 'jou', label: 'stem' }, { text: 'ons', label: 'ending' }] },
      { subject_id: 'vous', subject: 'vous', answer: 'jouez', segments: [{ text: 'jou', label: 'stem' }, { text: 'ez', label: 'ending' }] },
      { subject_id: 'ils', subject: 'ils / elles', answer: 'jouent', segments: [{ text: 'jou', label: 'stem' }, { text: 'ent', label: 'ending' }] },
    ],
  }],
}, {
  id: 'etre', infinitive: 'être', meaning: 'to be',
  tenses: [{
    id: 'present', label: 'Present · now or regularly',
    construction_note: 'Être is irregular: learn each whole form with its subject.',
    forms: [
      { subject_id: 'je', subject: 'je', answer: 'suis' },
      { subject_id: 'tu', subject: 'tu', answer: 'es' },
      { subject_id: 'il', subject: 'il / elle / on', answer: 'est' },
      { subject_id: 'nous', subject: 'nous', answer: 'sommes' },
      { subject_id: 'vous', subject: 'vous', answer: 'êtes' },
      { subject_id: 'ils', subject: 'ils / elles', answer: 'sont' },
    ],
  }],
}, {
  id: 'aller', infinitive: 'aller', meaning: 'to go',
  tenses: [{
    id: 'present', label: 'Present · now or regularly',
    construction_note: 'Aller is irregular: learn each whole form with its subject.',
    forms: [
      { subject_id: 'je', subject: 'je', answer: 'vais' },
      { subject_id: 'tu', subject: 'tu', answer: 'vas' },
      { subject_id: 'il', subject: 'il / elle / on', answer: 'va' },
      { subject_id: 'nous', subject: 'nous', answer: 'allons' },
      { subject_id: 'vous', subject: 'vous', answer: 'allez' },
      { subject_id: 'ils', subject: 'ils / elles', answer: 'vont' },
    ],
  }],
}]

verbs.push({
  id: 'avoir', infinitive: 'avoir', meaning: 'to have',
  tenses: [{
    id: 'present', label: 'Present · now or regularly',
    construction_note: 'Avoir is irregular. Learn each whole form; avoir faim means to be hungry, not to have an object.',
    forms: ['ai', 'as', 'a', 'avons', 'avez', 'ont'].map((answer, index) => ({
      subject_id: ['je', 'tu', 'il', 'nous', 'vous', 'ils'][index],
      subject: ['je', 'tu', 'il / elle / on', 'nous', 'vous', 'ils / elles'][index], answer,
    })),
  }],
}, {
  id: 'aimer', infinitive: 'aimer', meaning: 'to like',
  tenses: [{
    id: 'present', label: 'Present · now or regularly',
    construction_note: 'Like jouer, aimer keeps its stem and changes the ending to match the subject.',
    forms: ['e', 'es', 'e', 'ons', 'ez', 'ent'].map((ending, index) => ({
      subject_id: ['je', 'tu', 'il', 'nous', 'vous', 'ils'][index],
      subject: ['je', 'tu', 'il / elle / on', 'nous', 'vous', 'ils / elles'][index],
      answer: `aim${ending}`,
      segments: [{ text: 'aim', label: 'stem' }, { text: ending, label: 'ending' }],
    })),
  }],
})

verbs.push({
  id: 'faire', infinitive: 'faire', meaning: 'to do / to make',
  tenses: [{
    id: 'present', label: 'Present · now or regularly',
    construction_note: 'Faire is irregular. Learn each whole form with its subject; faire du vélo means to ride a bike.',
    forms: ['fais', 'fais', 'fait', 'faisons', 'faites', 'font'].map((answer, index) => ({
      subject_id: ['je', 'tu', 'il', 'nous', 'vous', 'ils'][index],
      subject: ['je', 'tu', 'il / elle / on', 'nous', 'vous', 'ils / elles'][index], answer,
    })),
  }],
})

const examples = [
  { context: 'au parc', meanings: ['I play at the park.', 'You play at the park.', 'She plays at the park.', 'We play at the park.', 'You play at the park.', 'They play at the park.'],
    family: [{ fr: 'le jeu', en: 'the game' }, { fr: 'le joueur', en: 'the player (masculine)' }, { fr: 'la joueuse', en: 'the player (feminine)' }],
    note: 'Jouer names the action; joueur and joueuse name a person who plays. Related words are not conjugated forms.' },
  { context: 'à la maison', meanings: ['I am at home.', 'You are at home.', 'She is at home.', 'We are at home.', 'You are at home.', 'They are at home.'],
    family: [], note: 'Suis, es, est, sommes, êtes and sont are forms of the same verb, être, not separate word-family nouns.' },
  { context: 'au parc', meanings: ['I go to the park.', 'You go to the park.', 'She goes to the park.', 'We go to the park.', 'You go to the park.', 'They go to the park.'],
    family: [], note: 'Aller ends in -er but is irregular. Do not copy the regular jouer endings onto it.' },
  { context: 'faim', meanings: ['I am hungry.', 'You are hungry.', 'She is hungry.', 'We are hungry.', 'You are hungry.', 'They are hungry.'],
    family: [], note: 'French uses avoir faim for being hungry. Translate the meaning of the expression, not each word separately.' },
  { context: 'la musique', meanings: ['I like music.', 'You like music.', 'She likes music.', 'We like music.', 'You like music.', 'They like music.'],
    family: [{ fr: 'un ami', en: 'a friend (masculine)' }, { fr: 'une amie', en: 'a friend (feminine)' }],
    note: 'Aimer expresses liking. Ami and amie are related nouns, not conjugated forms of aimer.' },
  { context: 'du vélo', meanings: ['I ride a bike.', 'You ride a bike.', 'She rides a bike.', 'We ride a bike.', 'You ride a bike.', 'They ride a bike.'],
    family: [], note: 'Faire du vélo names an activity. Translate the whole expression, not faire on its own.' },
]
verbs.forEach((verb, index) => {
  const example = examples[index]
  verb.family = example.family
  verb.family_note = example.note
  verb.tenses[0].forms.forEach((form, row) => {
    form.chunks = [[['avoir', 'aimer'].includes(verb.id) ? "J'" : 'Je', 'Tu', 'Elle', 'Nous', 'Vous', 'Elles'][row], form.answer, example.context, '.']
    form.meaning = example.meanings[row]
  })
})

export const sentence = (chunks) => chunks.join(' ').replace(/(['’]) /g, '$1').replace(/ \./g, '.')

export function validateVerbs(data) {
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  const require = (valid, path, message) => { if (!valid) throw new Error(`Verb Memory ${path}: ${message}`) }
  require(Array.isArray(data) && data.length > 0, 'verbs', 'provide verbs')
  const ids = new Set()
  data.forEach((verb, index) => {
    const path = `verbs[${index}]`
    require(verb && text(verb.id) && !ids.has(verb.id), `${path}.id`, 'provide a unique ID')
    ids.add(verb.id)
    require(text(verb.infinitive) && text(verb.meaning), path, 'provide an infinitive and English meaning')
    require(text(verb.family_note) && Array.isArray(verb.family) &&
      verb.family.every((word) => text(word?.fr) && text(word?.en)), `${path}.family`, 'provide translated family clues and a note')
    require(Array.isArray(verb.tenses) && verb.tenses.length > 0, `${path}.tenses`, 'provide authored tenses')
    const tenseIds = new Set()
    verb.tenses.forEach((tense, slot) => {
      const location = `${path}.tenses[${slot}]`
      require(tense && text(tense.id) && !tenseIds.has(tense.id), location, 'provide a unique tense ID')
      tenseIds.add(tense.id)
      require(text(tense.label) && text(tense.construction_note), location, 'explain the tense')
      const subjects = ['je', 'tu', 'il', 'nous', 'vous', 'ils']
      require(Array.isArray(tense.forms) && tense.forms.length === 6, `${location}.forms`, 'provide six ordered forms')
      tense.forms.forEach((form, row) => {
        require(form && form.subject_id === subjects[row] && text(form.subject) && text(form.answer),
          `${location}.forms[${row}]`, 'provide the ordered subject and complete answer')
        require(text(form.meaning) && Array.isArray(form.chunks) && form.chunks.length === 4 &&
          form.chunks.every(text) && form.chunks[1] === form.answer && form.chunks[3] === '.',
        `${location}.forms[${row}].chunks`, 'provide four exact sentence chunks and an English meaning')
        if (form.segments !== undefined) require(Array.isArray(form.segments) && form.segments.length > 0 &&
          form.segments.every((part) => part && text(part.text) && text(part.label)) &&
          form.segments.map((part) => part.text).join('') === form.answer,
        `${location}.forms[${row}].segments`, 'label segments that reconstruct the exact answer')
      })
      require(new Set(tense.forms.map((form) => form.answer)).size > 1,
        `${location}.forms`, 'provide distinct forms for the variation choices')
    })
  })
}
