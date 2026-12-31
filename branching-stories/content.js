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
  require(data && text(data.id) && text(data.title) && text(data.summary), 'metadata', 'provide ID, title and summary')
  require(Array.isArray(data.scenes) && data.scenes.length > 0, 'scenes', 'provide scenes')
  const scenes = new Map()
  for (const scene of data.scenes) {
    require(scene && text(scene.id) && !scenes.has(scene.id), 'scene.id', 'provide unique scene IDs')
    scenes.set(scene.id, scene)
    const path = `scene ${scene.id}`
    require(Array.isArray(scene.sentences) && scene.sentences.length >= 1 && scene.sentences.length <= 2,
      `${path}.sentences`, 'provide one or two display sentences')
    require(Array.isArray(scene.choices), `${path}.choices`, 'provide an array')
    require(scene.ending_label === undefined ? scene.choices.length === 2 : text(scene.ending_label) && scene.choices.length === 0,
      `${path}.choices`, 'provide two choices or a labelled ending with no choices')
    const ids = new Set()
    for (const [field, entries] of [['sentences', scene.sentences], ['choices', scene.choices]]) {
      for (const entry of entries) {
        require(entry && text(entry.id) && !ids.has(entry.id), `${path}.${field}.id`, 'provide unique sentence and choice IDs within the scene')
        ids.add(entry.id)
        require(text(entry.fr) && text(entry.en), `${path}.${field}.${entry.id}`, 'provide French and English translations')
      }
    }
  }
  require(scenes.has(data.start_scene_id), 'start_scene_id', 'reference an existing scene')
  for (const scene of data.scenes) {
    for (const choice of scene.choices) require(scenes.has(choice.next_scene_id),
      `scene ${scene.id}.choices.${choice.id}.next_scene_id`, 'reference an existing scene')
  }
  const visited = new Set()
  const active = new Set()
  function visit(id) {
    require(!active.has(id), `scene ${id}`, 'cycles are not allowed')
    if (visited.has(id)) return
    active.add(id)
    for (const choice of scenes.get(id).choices) visit(choice.next_scene_id)
    active.delete(id)
    visited.add(id)
  }
  visit(data.start_scene_id)
  require(visited.size === scenes.size, 'scenes', `unreachable scenes: ${[...scenes.keys()].filter((id) => !visited.has(id)).join(', ')}`)
}
