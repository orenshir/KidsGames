const family = (id, title, goal, standards, note, words, contexts) => ({
  id, title, goal, standards, note,
  words: words.map(([fr, en]) => ({ fr, en })),
  contexts: contexts.map(([index, before, after, meaning, why]) => ({ index, before, after, meaning, why })),
})

export const families = [
  family('colours', 'Colours', 'Describe a familiar object by its colour.', 'Grades 6 & 8: descriptions of items.',
    'These colour forms describe a masculine singular object, such as un sac. Some forms change with the noun: bleu → bleue, blanc → blanche.',
    [['rouge', 'red'], ['bleu', 'blue'], ['vert', 'green'], ['jaune', 'yellow'], ['noir', 'black'], ['blanc', 'white'], ['orange', 'orange'], ['rose', 'pink'], ['violet', 'purple'], ['gris', 'grey'], ['brun', 'brown']],
    [[1, 'Mon sac est ', '.', 'My bag is blue.', 'Bleu describes the colour of sac, a masculine singular noun.'],
      [5, 'Mon crayon est ', '.', 'My pencil is white.', 'Blanc describes crayon. With a feminine noun, the form is blanche.']]),
  family('months', 'Months', 'Say when an event takes place.', 'Grade 6: basic information about events; Grade 8: time.',
    'French month names start with a lowercase letter. Use en before a month to say when an event happens.',
    [['janvier', 'January'], ['février', 'February'], ['mars', 'March'], ['avril', 'April'], ['mai', 'May'], ['juin', 'June'], ['juillet', 'July'], ['août', 'August'], ['septembre', 'September'], ['octobre', 'October'], ['novembre', 'November'], ['décembre', 'December']],
    [[6, 'La fête est en ', '.', 'The party is in July.', 'En juillet tells when the party happens. Keep the accent in août when writing August.'],
      [11, 'Le concert est en ', '.', 'The concert is in December.', 'En décembre tells when the concert happens. French months are lowercase.']]),
  family('body', 'Body parts', 'Name body parts and describe where something hurts.', 'Grades 6 & 8: physical states.',
    'Learn each noun with its article. To say something hurts, use J’ai mal à la tête, au dos or aux pieds.',
    [['la tête', 'the head'], ['les yeux', 'the eyes'], ['le nez', 'the nose'], ['la bouche', 'the mouth'], ['les oreilles', 'the ears'], ['le bras', 'the arm'], ['la main', 'the hand'], ['la jambe', 'the leg'], ['le pied', 'the foot'], ['le dos', 'the back']],
    [[0, 'Je montre ', '.', 'I point to the head.', 'La tête names the head. To say your head hurts: J’ai mal à la tête.'],
      [8, 'Je montre ', '.', 'I point to the foot.', 'Le pied names one foot; les pieds names more than one.']]),
  family('days', 'Days & seasons', 'Say when an activity happens.', 'Grade 6: events; Grade 8: time and frequency.',
    'Day and season names are lowercase. Le lundi can describe something you do every Monday; lundi can mean this Monday.',
    [['lundi', 'Monday'], ['mardi', 'Tuesday'], ['mercredi', 'Wednesday'], ['jeudi', 'Thursday'], ['vendredi', 'Friday'], ['samedi', 'Saturday'], ['dimanche', 'Sunday'], ['le printemps', 'spring'], ['l’été', 'summer'], ['l’automne', 'autumn'], ['l’hiver', 'winter']],
    [[0, 'Je danse le ', '.', 'I dance on Mondays.', 'Le lundi expresses a repeated Monday activity.'],
      [5, 'Le match est ', '.', 'The match is on Saturday.', 'Samedi tells which day the match takes place.']]),
  family('food', 'Food & drinks', 'Express a food or drink preference.', 'Grades 6–8: likes, dislikes and preferences.',
    'J’aime means I like. Use le, la, l’ or les when naming food in a general preference.',
    [['le pain', 'bread'], ['le fromage', 'cheese'], ['les pommes', 'apples'], ['les carottes', 'carrots'], ['le riz', 'rice'], ['le poisson', 'fish'], ['le lait', 'milk'], ['l’eau', 'water'], ['les fraises', 'strawberries'], ['la soupe', 'soup']],
    [[2, 'J’aime ', '.', 'I like apples.', 'Les pommes names apples in general, not just one apple.'],
      [9, 'Je préfère ', '.', 'I prefer soup.', 'Je préfère expresses a preference. La soupe names soup in general.']]),
  family('clothes', 'Clothing', 'Identify clothing and describe what you wear.', 'Grades 6 & 8: descriptions of items.',
    'Learn clothing nouns with their articles. Je porte means I wear; les marks more than one item.',
    [['le pantalon', 'the trousers'], ['la chemise', 'the shirt'], ['le chandail', 'the sweater'], ['la jupe', 'the skirt'], ['la robe', 'the dress'], ['les chaussures', 'the shoes'], ['les chaussettes', 'the socks'], ['le manteau', 'the coat'], ['le chapeau', 'the hat'], ['les gants', 'the gloves']],
    [[7, 'Je porte ', '.', 'I wear the coat.', 'Le manteau is the coat. Je porte tells what you wear.'],
      [5, 'Je porte ', '.', 'I wear the shoes.', 'Les chaussures is plural: the shoes.']]),
  family('people', 'Family & people', 'Identify people in a familiar setting.', 'Grades 6–8: descriptions of people and others.',
    'Learn the noun and article together. These words describe family members or friends, not every possible family structure.',
    [['la mère', 'the mother'], ['le père', 'the father'], ['la sœur', 'the sister'], ['le frère', 'the brother'], ['la grand-mère', 'the grandmother'], ['le grand-père', 'the grandfather'], ['la cousine', 'the female cousin'], ['le cousin', 'the male cousin'], ['l’amie', 'the female friend'], ['l’ami', 'the male friend']],
    [[2, 'Voici ', '.', 'Here is the sister.', 'La sœur names the sister; le frère names the brother.'],
      [5, 'Voici ', '.', 'Here is the grandfather.', 'Grand-père names the grandfather; grand-mère names the grandmother.']]),
  family('animals', 'Animals', 'Name animals and express an interest.', 'Grades 6 & 8: topics of interest.',
    'Keep the article with each animal name. A word’s grammatical gender does not always tell you the animal’s sex.',
    [['le chat', 'the cat'], ['le chien', 'the dog'], ['le cheval', 'the horse'], ['le lapin', 'the rabbit'], ['l’oiseau', 'the bird'], ['le poisson', 'the fish'], ['la tortue', 'the turtle'], ['la vache', 'the cow'], ['le mouton', 'the sheep'], ['l’ours', 'the bear']],
    [[1, 'Je vois ', '.', 'I see the dog.', 'Le chien names the dog; le chat names the cat.'],
      [6, 'Je vois ', '.', 'I see the turtle.', 'La tortue names the turtle. Learn la with the noun.']]),
  family('school', 'School things', 'Identify everyday classroom objects.', 'Grades 6 & 8: descriptions of items.',
    'Use Voici to point out an object. Keep le, la or l’ with the noun to remember its grammatical gender.',
    [['le livre', 'the book'], ['le cahier', 'the notebook'], ['le crayon', 'the pencil'], ['le stylo', 'the pen'], ['la gomme', 'the eraser'], ['la règle', 'the ruler'], ['le sac', 'the bag'], ['la table', 'the table'], ['la chaise', 'the chair'], ['le tableau', 'the board']],
    [[2, 'Voici ', '.', 'Here is the pencil.', 'Le crayon is the pencil; le stylo is the pen.'],
      [4, 'Voici ', '.', 'Here is the eraser.', 'La gomme names the eraser in this classroom context.']]),
  family('places', 'Places & directions', 'Identify where someone goes and give a direction.', 'Grade 7: locations and directions.',
    'Au means à + le; à la stays separate. Use à gauche or à droite to give a direction.',
    [['le parc', 'the park'], ['l’école', 'the school'], ['la maison', 'the house'], ['la bibliothèque', 'the library'], ['le magasin', 'the shop'], ['la piscine', 'the swimming pool'], ['à gauche', 'to the left'], ['à droite', 'to the right'], ['tout droit', 'straight ahead'], ['près de', 'near']],
    [[6, 'Tourne ', '.', 'Turn to the left.', 'À gauche tells someone to turn left; à droite means right.'],
      [8, 'Va ', '.', 'Go straight ahead.', 'Tout droit means straight ahead, not to the right.']]),
  family('activities', 'Activities', 'Express a personal interest.', 'Grades 6 & 8: hobbies and personal interests.',
    'After J’aime, keep the activity verb in its infinitive form. Connect a word to an action you enjoy.',
    [['lire', 'to read'], ['dessiner', 'to draw'], ['chanter', 'to sing'], ['danser', 'to dance'], ['nager', 'to swim'], ['courir', 'to run'], ['jouer', 'to play'], ['cuisiner', 'to cook'], ['écouter', 'to listen'], ['marcher', 'to walk']],
    [[0, 'J’aime ', '.', 'I like to read.', 'After J’aime, use lire, not a conjugated verb form.'],
      [1, 'J’aime ', '.', 'I like to draw.', 'Dessiner names the activity of drawing. Keep the infinitive after J’aime.']]),
  family('weather', 'Weather & feelings', 'Describe weather and how someone feels.', 'Grades 6 & 8: physical states and emotions; Grade 6: events.',
    'Weather expressions often use il, not je. Feelings and physical states use different models: Je suis triste, but J’ai froid.',
    [['Il fait chaud.', 'It is hot.'], ['Il fait froid.', 'It is cold.'], ['Il pleut.', 'It is raining.'], ['Il neige.', 'It is snowing.'], ['Il fait beau.', 'The weather is nice.'], ['J’ai faim.', 'I am hungry.'], ['J’ai soif.', 'I am thirsty.'], ['Je suis triste.', 'I am sad.'], ['Je suis contente.', 'I am happy (female speaker).'], ['Je suis content.', 'I am happy (male speaker).']],
    [[5, '', '', 'I am hungry.', 'French uses avoir for hunger: J’ai faim, not Je suis faim.'],
      [2, '', '', 'It is raining.', 'Il pleut describes rain. Il is part of the weather expression.']]),
]

export const normalize = (text) => text.normalize('NFC').toLocaleLowerCase('fr')
  .replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()

export function validateFamilies(data) {
  const fail = (path, message) => { throw new Error(`Word Garden ${path}: ${message}`) }
  if (!Array.isArray(data) || !data.length) fail('families', 'expected a nonempty array')
  const ids = new Set()
  data.forEach((item, i) => {
    const path = `families[${i}]`
    if (!item || typeof item !== 'object') fail(path, 'expected a family')
    for (const key of ['id', 'title', 'goal', 'standards', 'note']) {
      if (typeof item[key] !== 'string' || !item[key].trim()) fail(`${path}.${key}`, 'expected text')
    }
    if (ids.has(item.id)) fail(`${path}.id`, 'duplicate ID')
    ids.add(item.id)
    if (!Array.isArray(item.words) || item.words.length < 3) fail(`${path}.words`, 'expected at least three words')
    for (const key of ['fr', 'en']) {
      const seen = new Set()
      item.words.forEach((word, j) => {
        if (!word || typeof word !== 'object') fail(`${path}.words[${j}]`, 'expected a word')
        if (typeof word[key] !== 'string' || !word[key].trim()) fail(`${path}.words[${j}].${key}`, 'expected text')
        const value = normalize(word[key])
        if (seen.has(value)) fail(`${path}.words[${j}].${key}`, 'duplicate in family')
        seen.add(value)
      })
    }
    if (!Array.isArray(item.contexts) || item.contexts.length < 2) fail(`${path}.contexts`, 'expected at least two transfer prompts')
    item.contexts.forEach((context, j) => {
      const location = `${path}.contexts[${j}]`
      if (!context || typeof context !== 'object') fail(location, 'expected a transfer prompt')
      if (!Number.isInteger(context.index) || !item.words[context.index]) fail(location, 'invalid word index')
      for (const key of ['before', 'after', 'meaning', 'why']) {
        if (typeof context[key] !== 'string' || (['meaning', 'why'].includes(key) && !context[key].trim())) fail(`${location}.${key}`, 'invalid text')
      }
    })
  })
}

export function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
