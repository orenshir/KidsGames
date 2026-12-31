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

export function validateVerbs(data) {
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  const require = (valid, path, message) => { if (!valid) throw new Error(`Verb Patterns ${path}: ${message}`) }
  require(Array.isArray(data) && data.length > 0, 'verbs', 'provide verbs')
  const ids = new Set()
  data.forEach((verb, index) => {
    const path = `verbs[${index}]`
    require(verb && text(verb.id) && !ids.has(verb.id), `${path}.id`, 'provide a unique ID')
    ids.add(verb.id)
    require(text(verb.infinitive) && text(verb.meaning), path, 'provide an infinitive and English meaning')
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
        if (form.segments !== undefined) require(Array.isArray(form.segments) && form.segments.length > 0 &&
          form.segments.every((part) => part && text(part.text) && text(part.label)) &&
          form.segments.map((part) => part.text).join('') === form.answer,
        `${location}.forms[${row}].segments`, 'label segments that reconstruct the exact answer')
      })
    })
  })
}
