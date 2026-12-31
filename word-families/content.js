export const items = [
  { id: 'walk', surface: 'marcher', meaning: 'to walk', example: { fr: "J'aime marcher.", en: 'I like walking.' },
    morphemes: [{ text: 'march', kind: 'stem', explanation: 'The regular stem carries the action.' }, { text: 'er', kind: 'ending', explanation: 'The infinitive ending names the action.' }], word_family_ids: ['walking'] },
  { id: 'walking', surface: 'je marche', meaning: 'I walk', example: { fr: 'Je marche avec Paul.', en: 'I walk with Paul.' }, word_family_ids: ['walk'] },
  { id: 'play', surface: 'jouer', meaning: 'to play', example: { fr: 'Je vais jouer.', en: "I'm going to play." },
    morphemes: [{ text: 'jou', kind: 'stem', explanation: 'The regular stem carries the action.' }, { text: 'er', kind: 'ending', explanation: 'The infinitive ending names the action.' }] },
  { id: 'hungry', surface: "J'ai faim", meaning: "I'm hungry", example: { fr: "J'ai faim, mais je suis content.", en: "I'm hungry, but I'm happy." } },
  { id: 'thirsty', surface: "j'ai soif", meaning: "I'm thirsty", example: { fr: "Après la danse, j'ai soif.", en: "After dancing, I'm thirsty." } },
  { id: 'yesterday', surface: 'hier', meaning: 'yesterday', example: { fr: "Hier, j'ai joué.", en: 'Yesterday, I played.' }, contrast_pair_ids: ['tomorrow'] },
  { id: 'tomorrow', surface: 'demain', meaning: 'tomorrow', example: { fr: 'Demain, je vais jouer.', en: "Tomorrow, I'm going to play." }, contrast_pair_ids: ['yesterday'] },
  { id: 'because', surface: 'parce que', meaning: 'because', example: { fr: "Je danse parce que c'est amusant.", en: "I dance because it's fun." } },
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
    if (item.morphemes !== undefined) {
      require(Array.isArray(item.morphemes) && item.morphemes.length > 0 &&
        item.morphemes.every((part) => part && text(part.text) && text(part.kind) && text(part.explanation)) &&
        item.morphemes.map((part) => part.text).join('') === item.surface,
      `${path}.morphemes`, 'label segments that reconstruct the exact surface')
    }
  })
  data.forEach((item, index) => {
    for (const field of ['word_family_ids', 'contrast_pair_ids']) {
      if (item[field] !== undefined) require(Array.isArray(item[field]) &&
        new Set(item[field]).size === item[field].length &&
        item[field].every((id) => ids.has(id) && id !== item.id),
      `items[${index}].${field}`, 'reference distinct other items')
    }
  })
}
