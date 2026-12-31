export const items = [
  { id: 'garden', surface: 'jardiner', meaning: 'to garden', example: { fr: "J'aime jardiner.", en: 'I like gardening.' },
    morphemes: [{ text: 'jardin', kind: 'base', explanation: 'Jardin means “garden”.' }, { text: 'er', kind: 'ending', explanation: 'Here -er makes the action “to garden”.' }], word_family_ids: ['gardening', 'gardener'] },
  { id: 'gardening', surface: 'jardinage', meaning: 'gardening', example: { fr: "J'aime le jardinage.", en: 'I like gardening.' },
    morphemes: [{ text: 'jardin', kind: 'base', explanation: 'Jardin means “garden”.' }, { text: 'age', kind: 'ending', explanation: 'Here -age names the activity.' }], word_family_ids: ['garden', 'gardener'] },
  { id: 'gardener', surface: 'jardinier', meaning: 'a gardener', example: { fr: 'Le jardinier plante une fleur.', en: 'The gardener plants a flower.' },
    morphemes: [{ text: 'jardin', kind: 'base', explanation: 'Jardin means “garden”.' }, { text: 'ier', kind: 'ending', explanation: 'Here -ier names a person who works in a garden.' }], word_family_ids: ['garden', 'gardening'] },
  { id: 'milkman', surface: 'laitier', meaning: 'a milkman', example: { fr: 'Le laitier apporte du lait.', en: 'The milkman brings milk.' },
    morphemes: [{ text: 'lait', kind: 'base', explanation: 'Lait means “milk”.' }, { text: 'ier', kind: 'ending', explanation: 'Here -ier names a person who delivers milk.' }], word_family_ids: ['dairy', 'milk-product'] },
  { id: 'dairy', surface: 'laiterie', meaning: 'a dairy', example: { fr: "La laiterie est près d'ici.", en: 'The dairy is near here.' },
    morphemes: [{ text: 'lait', kind: 'base', explanation: 'Lait means “milk”.' }, { text: 'erie', kind: 'ending', explanation: 'Here -erie names a place connected with milk.' }], word_family_ids: ['milkman', 'milk-product'] },
  { id: 'milk-product', surface: 'laitage', meaning: 'a dairy product', example: { fr: 'Je mange un laitage.', en: 'I eat a dairy product.' },
    morphemes: [{ text: 'lait', kind: 'base', explanation: 'Lait means “milk”.' }, { text: 'age', kind: 'ending', explanation: 'Here -age helps name a milk product.' }], word_family_ids: ['milkman', 'dairy'] },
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
