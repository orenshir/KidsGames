export const items = [
  { id: 'walk', surface: 'marcher', meaning: 'to walk', example: { fr: "J'aime marcher.", en: 'I like walking.' },
    morphemes: [{ text: 'march', kind: 'stem', explanation: 'The stem carries the walking action.' }, { text: 'er', kind: 'ending', explanation: 'Use -er for the infinitive: “to walk”.' }], word_family_ids: ['walking', 'we-walk'] },
  { id: 'walking', surface: 'je marche', meaning: 'I walk', example: { fr: 'Je marche avec Paul.', en: 'I walk with Paul.' },
    morphemes: [{ text: 'je ', kind: 'subject', explanation: 'je means “I”.' }, { text: 'march', kind: 'stem', explanation: 'Keep the same walking stem.' }, { text: 'e', kind: 'ending', explanation: 'Use -e with je in the present.' }], word_family_ids: ['walk', 'we-walk'] },
  { id: 'we-walk', surface: 'nous marchons', meaning: 'we walk', example: { fr: 'Nous marchons au parc.', en: 'We walk in the park.' },
    morphemes: [{ text: 'nous ', kind: 'subject', explanation: 'nous means “we”.' }, { text: 'march', kind: 'stem', explanation: 'Keep the same walking stem.' }, { text: 'ons', kind: 'ending', explanation: 'Use -ons with nous in the present.' }], word_family_ids: ['walk', 'walking'] },
  { id: 'play', surface: 'jouer', meaning: 'to play', example: { fr: 'Je vais jouer.', en: "I'm going to play." },
    morphemes: [{ text: 'jou', kind: 'stem', explanation: 'The stem carries the playing action.' }, { text: 'er', kind: 'ending', explanation: 'Use -er for the infinitive: “to play”.' }], word_family_ids: ['playing', 'we-play'] },
  { id: 'playing', surface: 'je joue', meaning: 'I play', example: { fr: 'Je joue avec Paul.', en: 'I play with Paul.' },
    morphemes: [{ text: 'je ', kind: 'subject', explanation: 'je means “I”.' }, { text: 'jou', kind: 'stem', explanation: 'Keep the same playing stem.' }, { text: 'e', kind: 'ending', explanation: 'Use -e with je in the present.' }], word_family_ids: ['play', 'we-play'] },
  { id: 'we-play', surface: 'nous jouons', meaning: 'we play', example: { fr: 'Nous jouons au parc.', en: 'We play in the park.' },
    morphemes: [{ text: 'nous ', kind: 'subject', explanation: 'nous means “we”.' }, { text: 'jou', kind: 'stem', explanation: 'Keep the same playing stem.' }, { text: 'ons', kind: 'ending', explanation: 'Use -ons with nous in the present.' }], word_family_ids: ['play', 'playing'] },
]

export function validateItems(data) {
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  const require = (valid, path, message) => { if (!valid) throw new Error(`Word Families ${path}: ${message}`) }
  require(Array.isArray(data) && data.length > 0, 'items', 'provide vocabulary items')
  const ids = new Set()
  data.forEach((item, index) => {
    const path = `items[${index}]`
    require(item && text(item.id) && !ids.has(item.id), `${path}.id`, 'provide a unique ID')
    ids.add(item.id)
    require(text(item.surface) && text(item.meaning) && text(item.example?.fr) && text(item.example?.en),
      path, 'provide French, English and a translated example')
    require(Array.isArray(item.morphemes) && item.morphemes.length > 0 &&
      item.morphemes.every((part) => part && text(part.text) && text(part.kind) && text(part.explanation)) &&
      item.morphemes.map((part) => part.text).join('') === item.surface,
    `${path}.morphemes`, 'label segments that reconstruct the exact surface')
  })
  data.forEach((item, index) => {
    require(Array.isArray(item.word_family_ids) && item.word_family_ids.length === 2,
      `items[${index}].word_family_ids`, 'provide two related forms for the family challenge')
    for (const field of ['word_family_ids', 'contrast_pair_ids']) {
      if (item[field] !== undefined) require(Array.isArray(item[field]) &&
        new Set(item[field]).size === item[field].length &&
        item[field].every((id) => ids.has(id) && id !== item.id),
      `items[${index}].${field}`, 'reference distinct other items')
    }
    const family = [item, ...item.word_family_ids.map((id) => data.find((entry) => entry.id === id))]
    require(new Set(family.map((entry) => entry.surface)).size === family.length &&
      new Set(family.map((entry) => entry.meaning)).size === family.length,
    `items[${index}].word_family_ids`, 'family choices need distinct French forms and meanings')
  })
}
