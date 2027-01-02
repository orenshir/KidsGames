// Supplemental models fill curriculum topics not covered by the shared anchors.
import { explanationSpeech } from '../petit-ancrage/dom.js'

const topic = (id, title, standards, goal, models, words, practices, ruleFrench = []) => ({
  id: `topic-${id}`, title, standards, learning_goal: goal,
  models: models.map((entry, index) => ({ ...entry, rule_french: ruleFrench[index] || [] })),
  words, practices,
})
const model = (french, meaning, rule) => ({ french, meaning, rule })
const practice = (before, after, choices, valid_choice, why) => ({ before, after, choices, valid_choice, why })

export const curriculum = {
  phonemes: { grades: [6], label: 'French phonemes' },
  letters: { grades: [6, 7, 8], label: 'French letter patterns' },
  questions: { grades: [6, 7, 8], label: 'Common questions / a variety of questions' },
  people: { grades: [6, 7, 8], label: 'Descriptions of people / others' },
  items: { grades: [6, 8], label: 'Descriptions of items' },
  interests: { grades: [6, 8], label: 'Hobbies, topics of interest and personal interests' },
  preferences: { grades: [6, 7], label: 'Reasons for likes, dislikes and preferences' },
  states: { grades: [6, 8], label: 'Emotions and physical states' },
  events: { grades: [6], label: 'Basic information about events' },
  locations: { grades: [7], label: 'Locations and directions' },
  comparisons: { grades: [7, 8], label: 'Simple comparisons / comparisons and contrasts' },
  time: { grades: [8], label: 'Past, present and future time frames; time and frequency' },
  reasons: { grades: [8], label: 'Reasons for preferences, emotions and physical states' },
  opinions: { grades: [8], label: 'Beliefs and opinions' },
  culture: { grades: [6, 7, 8], label: 'Cultural aspects of communities' },
  stories: { grades: [6, 7, 8], label: 'Common elements of stories' },
  canada: { grades: [6, 7], label: 'Communities where French is spoken across Canada' },
  world: { grades: [8], label: 'Francophone communities around the world' },
}

export const topics = [
  topic('greetings', 'Greetings & introductions', ['questions', 'people'],
    'Greet someone and introduce yourself in a short exchange.',
    [
      model('Bonjour ! Je m’appelle Sam.', 'Hello! My name is Sam.', 'Use Bonjour to greet someone and Je m’appelle to give your name.'),
      model('Comment vous appelez-vous ?', 'What is your name?', 'Vous can address one person politely or more than one person; tu addresses one familiar person.'),
      model('Salut ! Comment ça va ?', 'Hi! How are you?', 'Salut is an informal greeting. Use Bonjour when you want a more neutral greeting.'),
    ],
    [['Bonjour', 'Hello'], ['Salut', 'Hi'], ['Au revoir', 'Goodbye'], ['Merci', 'Thank you'], ['S’il vous plaît', 'Please (polite or plural)']],
    [
      practice('Je ', ' Sam.', ['m’appelle', 't’appelles'], 'm’appelle', 'Use je m’appelle to give your own name.'),
      practice('Comment ', '-vous ?', ['vous appelez', 'tu appelles'], 'vous appelez', 'Keep vous appelez together when asking politely.'),
    ], [['Bonjour', 'Je m’appelle'], ['Vous', 'tu'], ['Salut', 'Bonjour']]),
  topic('people', 'People, family & agreement', ['people'],
    'Describe a person using family words and matching describing words.',
    [
      model('Ma sœur est petite. Mon frère est petit.', 'My sister is small. My brother is small.', 'The describing word changes to match the person: petite for sœur (sister), petit for frère (brother).'),
      model('Mes amis sont gentils.', 'My friends are kind.', 'Mes means my for more than one person or thing. Add s to gentil for a group of boys or a mixed group: gentils.'),
      model('Mon père est enseignant. Il aime les chiens.', 'My father is a teacher. He likes dogs.', 'Use il for he and elle for she, so you do not have to repeat the person’s name.'),
      model('Notre grand-mère aime ses petits-enfants.', 'Our grandmother loves her grandchildren.', 'Notre means our for one person or thing; ses means his or her for more than one. For a female friend, say mon amie: mon is easier to say before the vowel sound.'),
    ],
    [['la sœur', 'the sister'], ['le frère', 'the brother'], ['la mère', 'the mother'], ['le père', 'the father'], ['les amis', 'the friends'], ['la grand-mère', 'the grandmother'], ['gentil / gentille', 'kind'], ['grand / grande', 'tall']],
    [
      practice('Ma sœur est ', '.', ['petite', 'petit'], 'petite', 'Sœur means sister, so add e: petite.'),
      practice('Mes amis sont ', '.', ['gentils', 'gentil'], 'gentils', 'Amis means friends, more than one, so add s: gentils.'),
    ], [['petite', 'sœur', 'petit', 'frère'], ['Mes', 'gentil', 'gentils'], ['il', 'elle'], ['Notre', 'ses', 'mon amie', 'mon']]),
  topic('items', 'Things, colours & clothing', ['items'],
    'Describe familiar things with words for the, colours, and one or many.',
    [
      model('J’ai un sac bleu et une chemise bleue.', 'I have a blue bag and a blue shirt.', 'Un and une mean a. French words have a gender: sac uses un, while chemise uses une. Add e to bleu to match chemise.'),
      model('Les livres rouges sont sur la table.', 'The red books are on the table.', 'Le, la, l’ and les mean the. For more than one book, add s to livre and rouge. The s is often silent.'),
      model('Ce livre est petit. Cette table est grande.', 'This book is small. This table is large.', 'Ce and cette mean this: say ce livre but cette table. For more than one, use ces: ces livres (these books).'),
    ],
    [['un sac', 'a bag'], ['un livre', 'a book'], ['une table', 'a table'], ['une chemise', 'a shirt'], ['un pantalon', 'a pair of trousers'], ['des chaussures', 'shoes'], ['rouge', 'red'], ['bleu / bleue', 'blue'], ['vert / verte', 'green'], ['jaune', 'yellow'], ['noir / noire', 'black'], ['blanc / blanche', 'white']],
    [
      practice('Une chemise ', '.', ['bleue', 'bleu'], 'bleue', 'Chemise uses une, so add e: bleue.'),
      practice('Les livres sont ', '.', ['rouges', 'rouge'], 'rouges', 'Livres means books, more than one, so add s: rouges.'),
    ], [['Un', 'une', 'sac', 'un', 'chemise', 'bleu'], ['Le', 'la', 'l’', 'les', 'livre', 'rouge'], ['Ce', 'cette', 'ce livre', 'cette table', 'ces', 'ces livres']]),
  topic('hobbies', 'Hobbies & everyday activities', ['interests'],
    'Say what you do and what interests you with common present-tense verbs.',
    [
      model('Je joue au soccer. Nous écoutons de la musique.', 'I play soccer. We listen to music.', 'Jouer means to play; with je (I), change -er to -e: je joue. Écouter means to listen; with nous (we), change -er to -ons: nous écoutons.'),
      model('J’aime lire et dessiner.', 'I like reading and drawing.', 'After j’aime (I like), keep the activity word as it is: lire (to read), dessiner (to draw), jouer (to play). Et means and.'),
      model('Je fais du vélo. Tu fais de la natation.', 'I cycle. You swim.', 'Faire means to do. It has its own pattern: je fais (I do), tu fais (you do), nous faisons (we do), vous faites (you do).'),
    ],
    [['lire', 'to read'], ['dessiner', 'to draw'], ['danser', 'to dance'], ['chanter', 'to sing'], ['jouer', 'to play'], ['écouter', 'to listen'], ['la musique', 'music'], ['le soccer', 'soccer'], ['le vélo', 'cycling / bicycle'], ['la natation', 'swimming']],
    [
      practice('Nous ', ' de la musique.', ['écoutons', 'écoute'], 'écoutons', 'With nous (we), change -er in écouter to -ons: nous écoutons.'),
      practice('Vous ', ' du vélo.', ['faites', 'fais'], 'faites', 'With vous (you), use faites: vous faites du vélo.'),
    ], [['Jouer', 'je', 'je joue', 'Écouter', 'nous', 'nous écoutons'], ['j’aime', 'lire', 'dessiner', 'jouer', 'Et'], ['Faire', 'je fais', 'tu fais', 'nous faisons', 'vous faites']]),
  topic('verbs', 'Pronouns & common verbs', ['people', 'interests', 'states', 'time'],
    'Choose a common verb form that matches who is speaking.',
    [
      model('Je suis ici. Nous sommes au parc.', 'I am here. We are at the park.', 'Être: je suis, tu es, il/elle/on est, nous sommes, vous êtes, ils/elles sont.'),
      model('J’ai un livre. Nous avons des livres.', 'I have a book. We have books.', 'Avoir: j’ai, tu as, il/elle/on a, nous avons, vous avez, ils/elles ont. Je becomes j’ before a vowel sound.'),
      model('Je vais au parc. Nous allons à l’école.', 'I go to the park. We go to school.', 'Aller: je vais, tu vas, il/elle/on va, nous allons, vous allez, ils/elles vont.'),
      model('On joue ensemble. Ils jouent aussi.', 'We play together. They play too.', 'On can mean we and ils means they. The play word changes with who plays: on joue, but ils jouent.'),
    ],
    [['je / j’', 'I'], ['tu', 'you (familiar singular)'], ['il / elle', 'he / she; it'], ['on', 'one; we (informal)'], ['nous', 'we'], ['vous', 'you (polite singular or plural)'], ['ils / elles', 'they'], ['être', 'to be'], ['avoir', 'to have'], ['aller', 'to go']],
    [
      practice('Nous ', ' au parc.', ['sommes', 'sont'], 'sommes', 'Nous takes sommes, the nous form of être.'),
      practice('Ils ', ' des livres.', ['ont', 'avons'], 'ont', 'Ils takes ont, the ils form of avoir.'),
    ], [
      ['Être', 'je suis', 'tu es', 'il/elle/on est', 'nous sommes', 'vous êtes', 'ils/elles sont'],
      ['Avoir', 'j’ai', 'tu as', 'il/elle/on a', 'nous avons', 'vous avez', 'ils/elles ont', 'Je', 'j’'],
      ['Aller', 'je vais', 'tu vas', 'il/elle/on va', 'nous allons', 'vous allez', 'ils/elles vont'],
      ['On', 'ils', 'on joue', 'ils jouent'],
    ]),
  topic('preferences', 'Likes, dislikes & reasons', ['preferences'],
    'Give a degree of preference and explain why.',
    [
      model('J’adore le soccer parce que c’est amusant.', 'I love soccer because it is fun.', 'J’adore expresses a strong liking. Parce que introduces a reason; c’est means it is.'),
      model('Je n’aime pas courir, mais je préfère marcher.', 'I do not like running, but I prefer walking.', 'Put ne and pas around the liking word to say do not like. Before aime, ne becomes n’. Mais means but.'),
      model('Je déteste le bruit. J’aime le calme.', 'I hate noise. I like quiet.', 'Use j’aime, j’adore, je n’aime pas, je déteste or je préfère to express different preferences.'),
    ],
    [['aimer', 'to like / love'], ['adorer', 'to love / adore'], ['détester', 'to hate'], ['préférer', 'to prefer'], ['parce que', 'because'], ['mais', 'but'], ['amusant / amusante', 'fun'], ['calme', 'quiet / calm'], ['le bruit', 'noise']],
    [
      practice('J’aime lire ', ' c’est calme.', ['parce que', 'mais'], 'parce que', 'Parce que introduces the reason for liking reading.'),
      practice('Je ', 'aime pas le bruit.', ['n’', 'ne '], 'n’', 'Ne becomes n’ before the vowel sound in aime.'),
    ], [['J’adore', 'Parce que', 'c’est'], ['ne', 'pas', 'aime', 'n’', 'Mais'], ['j’aime', 'j’adore', 'je n’aime pas', 'je déteste', 'je préfère']]),
  topic('feelings', 'Feelings, needs & reasons', ['states', 'reasons'],
    'Describe how you feel and give a simple reason.',
    [
      model('Je suis triste parce que mon ami est loin.', 'I am sad because my friend is far away.', 'Use être with feelings such as triste or content. Parce que explains the feeling.'),
      model('J’ai soif parce qu’il fait chaud.', 'I am thirsty because it is hot.', 'French uses avoir for faim, soif, chaud and froid. Parce que becomes parce qu’ before il.'),
      model('J’ai mal à la tête. J’ai besoin de repos.', 'My head hurts. I need rest.', 'Use avoir mal à for pain and avoir besoin de for a need. Keep the body part or need after the expression.'),
    ],
    [['triste', 'sad'], ['content / contente', 'happy'], ['fatigué / fatiguée', 'tired'], ['faim', 'hunger'], ['soif', 'thirst'], ['chaud', 'hot'], ['froid', 'cold'], ['la tête', 'the head'], ['le dos', 'the back'], ['le repos', 'rest']],
    [
      practice('J’', ' soif.', ['ai', 'suis'], 'ai', 'French uses avoir, not être, to express thirst.'),
      practice('Je suis ', ' parce que je veux dormir.', ['fatigué', 'faim'], 'fatigué', 'Être combines with fatigué to describe feeling tired.'),
    ], [['être', 'triste', 'content', 'Parce que'], ['avoir', 'faim', 'soif', 'chaud', 'froid', 'Parce que', 'parce qu’', 'il'], ['avoir mal à', 'avoir besoin de']]),
  topic('questions', 'Questions & useful replies', ['questions'],
    'Recognize the question word that asks for the information you need.',
    [
      model('Qui est là ? Où est le parc ?', 'Who is there? Where is the park?', 'Qui asks about a person; où asks about a place.'),
      model('Quand joues-tu ? Pourquoi aimes-tu lire ?', 'When do you play? Why do you like reading?', 'Quand asks about time; pourquoi asks for a reason. A reply to pourquoi can begin with parce que.'),
      model('Comment ça va ? Combien de livres as-tu ?', 'How are you? How many books do you have?', 'Comment asks how; combien asks how many or how much.'),
      model('Quel livre préfères-tu ? Qu’est-ce que tu lis ?', 'Which book do you prefer? What are you reading?', 'Quel asks which: say quel livre (which book) but quelle table (which table). Qu’est-ce que asks what.'),
      model('Est-ce que tu aimes le soccer ?', 'Do you like soccer?', 'Est-ce que starts a question. Keep tu (you) before aimes (like). Begin an answer with oui (yes) or non (no).'),
    ],
    [['qui', 'who'], ['où', 'where'], ['quand', 'when'], ['pourquoi', 'why'], ['comment', 'how'], ['combien', 'how many / how much'], ['quel / quelle', 'which'], ['qu’est-ce que', 'what'], ['oui / non', 'yes / no']],
    [
      practice('', ' est le parc ?', ['Où', 'Qui'], 'Où', 'Où asks for a place, such as the location of a park.'),
      practice('', ' de livres as-tu ?', ['Combien', 'Quand'], 'Combien', 'Combien de asks how many books someone has.'),
    ], [['Qui', 'où'], ['Quand', 'pourquoi', 'parce que'], ['Comment', 'combien'], ['Quel', 'quel livre', 'quelle table', 'Qu’est-ce que'], ['Est-ce que', 'tu', 'aimes', 'oui', 'non']]),
  topic('locations', 'Places & directions', ['locations'],
    'Say where something is and understand a short direction.',
    [
      model('Le livre est sur la table, près de la porte.', 'The book is on the table, near the door.', 'Use sur, sous, devant, derrière or près de to show where something is.'),
      model('Va tout droit, puis tourne à gauche.', 'Go straight ahead, then turn left.', 'Short directions can begin with a verb: va, tourne. Puis tells you what to do next.'),
      model('Je vais au parc et à la bibliothèque.', 'I go to the park and to the library.', 'À + le becomes au; à + les becomes aux. Keep à la and à l’ unchanged.'),
    ],
    [['à gauche', 'to the left'], ['à droite', 'to the right'], ['tout droit', 'straight ahead'], ['sur', 'on'], ['sous', 'under'], ['devant', 'in front of'], ['derrière', 'behind'], ['près de', 'near'], ['le parc', 'the park'], ['la bibliothèque', 'the library'], ['l’école', 'the school']],
    [
      practice('Le livre est ', ' la table, pas dessous.', ['sur', 'sous'], 'sur', 'Sur means on; sous means under. Pas dessous confirms it is not underneath.'),
      practice('Je vais ', ' parc.', ['au', 'à le'], 'au', 'À and le combine to make au.'),
    ], [['sur', 'sous', 'devant', 'derrière', 'près de'], ['va', 'tourne', 'Puis'], ['À', 'le', 'au', 'à', 'les', 'aux', 'à la', 'à l’']]),
  topic('events', 'Events, dates & numbers', ['events', 'time'],
    'Find the date, time and place of a familiar event.',
    [
      model('Le concert est lundi à trois heures, au parc.', 'The concert is on Monday at three o’clock, at the park.', 'To describe an event, give what it is, when it happens and where it takes place. À introduces the time.'),
      model('Mon anniversaire est le deux juin.', 'My birthday is on June second.', 'For most dates, use le + number + month. Use le premier for the first day of a month.'),
      model('Nous avons deux billets pour le festival.', 'We have two tickets for the festival.', 'Numbers help communicate amounts, ages, dates and times. Use a meaningful number with the thing it counts.'),
    ],
    [['lundi / mardi / mercredi', 'Monday / Tuesday / Wednesday'], ['jeudi / vendredi', 'Thursday / Friday'], ['samedi / dimanche', 'Saturday / Sunday'], ['janvier / février / mars', 'January / February / March'], ['avril / mai / juin', 'April / May / June'], ['juillet / août / septembre', 'July / August / September'], ['octobre / novembre / décembre', 'October / November / December'], ['un / deux / trois / quatre / cinq', 'one / two / three / four / five'], ['six / sept / huit / neuf / dix', 'six / seven / eight / nine / ten'], ['onze / douze / treize / quatorze / quinze', 'eleven / twelve / thirteen / fourteen / fifteen'], ['seize / dix-sept / dix-huit / dix-neuf / vingt', 'sixteen / seventeen / eighteen / nineteen / twenty'], ['trente / quarante / cinquante / soixante', 'thirty / forty / fifty / sixty'], ['soixante-dix / quatre-vingts / quatre-vingt-dix / cent', 'seventy / eighty / ninety / one hundred'], ['un billet', 'a ticket'], ['un anniversaire', 'a birthday']],
    [
      practice('Le concert est ', ' trois heures.', ['à', 'sur'], 'à', 'À introduces a clock time.'),
      practice('Mon anniversaire est ', ' deux juin.', ['le', 'la'], 'le', 'Use le before the number in a date.'),
    ], [['À'], ['le', 'le premier'], []]),
  topic('frequency', 'Time & frequency', ['time'],
    'Tell when and how often an everyday activity happens.',
    [
      model('Je lis chaque jour. Parfois, je lis au parc.', 'I read every day. Sometimes, I read at the park.', 'Chaque jour means every day; parfois means sometimes. These expressions tell how often an action happens.'),
      model('Je joue souvent, mais je ne joue jamais la nuit.', 'I often play, but I never play at night.', 'Put ne and jamais around joue to say never play. Toujours means always, souvent means often, and parfois means sometimes.'),
      model('Hier, j’ai lu. Aujourd’hui, je lis. Demain, je vais lire.', 'Yesterday, I read. Today, I read. Tomorrow, I am going to read.', 'For yesterday, j’ai lu means I read. For today, je lis means I read. For a plan, je vais lire means I am going to read; keep lire as it is.'),
    ],
    [['hier', 'yesterday'], ['aujourd’hui', 'today'], ['demain', 'tomorrow'], ['chaque jour', 'every day'], ['toujours', 'always'], ['souvent', 'often'], ['parfois', 'sometimes'], ['jamais', 'never'], ['le matin', 'the morning'], ['le soir', 'the evening'], ['la nuit', 'the night']],
    [
      practice('Je ne joue ', ' la nuit.', ['jamais', 'toujours'], 'jamais', 'Ne… jamais expresses never.'),
      practice('Demain, je vais ', '.', ['lire', 'lu'], 'lire', 'After vais, keep lire (to read) just as it is.'),
    ], [['Chaque jour', 'parfois'], ['ne', 'jamais', 'joue', 'Toujours', 'souvent', 'parfois'], ['j’ai lu', 'je lis', 'je vais lire', 'lire']]),
  topic('comparisons', 'Compare & contrast', ['comparisons'],
    'Compare people and interests without needing to agree with someone else.',
    [
      model('Sarah est plus jeune que Nicole.', 'Sarah is younger than Nicole.', 'Put plus before jeune (young) and que after it to say younger than. Moins… que means less… than; aussi… que means as… as.'),
      model('Ce livre est aussi intéressant que ce film.', 'This book is as interesting as this film.', 'Aussi… que shows an equal degree; plus… que and moins… que show a difference.'),
      model('Elle joue au basketball, mais je joue au soccer.', 'She plays basketball, but I play soccer.', 'Mais contrasts two ideas. Aussi can add a similar idea: je joue aussi au soccer.'),
    ],
    [['plus… que', 'more… than'], ['moins… que', 'less… than'], ['aussi… que', 'as… as'], ['jeune', 'young'], ['intéressant / intéressante', 'interesting'], ['aussi', 'also / too'], ['mais', 'but']],
    [
      practice('Sarah est plus jeune ', ' Nicole.', ['que', 'de'], 'que', 'Que introduces the person you compare Sarah with.'),
      practice('Ce livre est ', ' intéressant que ce film.', ['aussi', 'beaucoup'], 'aussi', 'Aussi… que expresses an equal degree.'),
    ], [['plus', 'jeune', 'que', 'Moins… que', 'aussi… que'], ['Aussi… que', 'plus… que', 'moins… que'], ['Mais', 'Aussi', 'je joue aussi au soccer']]),
  topic('opinions', 'Beliefs & opinions', ['opinions'],
    'State an opinion and explain it respectfully.',
    [
      model('Je pense que ce livre est intéressant.', 'I think this book is interesting.', 'Je pense que introduces what you think; je crois que can introduce what you believe.'),
      model('À mon avis, le vélo est pratique.', 'In my opinion, cycling is practical.', 'À mon avis marks a personal opinion, not a fact everyone must agree with.'),
      model('Je ne suis pas d’accord parce que c’est loin.', 'I disagree because it is far away.', 'Je suis d’accord expresses agreement; je ne suis pas d’accord expresses disagreement. Give a reason with parce que.'),
    ],
    [['je pense que', 'I think that'], ['je crois que', 'I believe that'], ['à mon avis', 'in my opinion'], ['d’accord', 'in agreement'], ['pratique', 'practical'], ['loin', 'far away']],
    [
      practice('Je pense ', ' ce livre est intéressant.', ['que', 'à'], 'que', 'Use que to introduce the idea after je pense.'),
      practice('Je ne suis ', ' d’accord.', ['pas', 'plus que'], 'pas', 'Ne… pas surrounds suis to express disagreement.'),
    ], [['Je pense que', 'je crois que'], ['À mon avis'], ['Je suis d’accord', 'je ne suis pas d’accord', 'parce que']]),
  topic('food', 'Food & everyday culture', ['culture', 'preferences'],
    'Talk about familiar food and distinguish some from a general preference.',
    [
      model('Je mange du pain et de la soupe.', 'I eat some bread and some soup.', 'Du and de la can mean some: du pain is some bread, de la soupe is some soup. Use des for more than one item, like des pommes (some apples).'),
      model('J’aime les pommes, mais je ne mange pas de fromage.', 'I like apples, but I do not eat cheese.', 'Keep les when saying you like apples in general: j’aime les pommes. To say you do not eat cheese, du fromage becomes pas de fromage.'),
      model('Nous partageons un repas avec nos amis.', 'We share a meal with our friends.', 'Food and shared meals can be part of culture. A person’s preferences do not represent an entire community.'),
    ],
    [['le pain', 'bread'], ['la soupe', 'soup'], ['le fromage', 'cheese'], ['une pomme', 'an apple'], ['une banane', 'a banana'], ['l’eau', 'water'], ['le lait', 'milk'], ['un repas', 'a meal']],
    [
      practice('Je mange ', ' pain.', ['du', 'de la'], 'du', 'Use du with pain: du pain means some bread.'),
      practice('Je ne mange pas ', ' fromage.', ['de', 'du'], 'de', 'After ne… pas, du becomes de in this sentence.'),
    ], [['Du', 'de la', 'du pain', 'de la soupe', 'des', 'des pommes'], ['les', 'j’aime les pommes', 'du fromage', 'pas de fromage'], []]),
  topic('phonemes', 'French sounds: look & listen', ['phonemes', 'letters'],
    'Notice French sound contrasts with optional listening and written clues.',
    [
      model('Tu lis. Tout va bien.', 'You read. Everything is going well.', 'U in tu and ou in tout are different sounds. For u, round your lips while keeping your tongue forward; for ou, your tongue is farther back. Listening is optional.'),
      model('Le jeu est petit.', 'The game is small.', 'The e in le and eu in jeu are close but not identical in all accents. A short phrase gives more context than an isolated letter.'),
      model('Le poisson est dans la maison.', 'The fish is in the house.', 'Between vowel letters, single s often sounds like z, as in maison; ss keeps the s sound, as in poisson.'),
      model('Un enfant a du pain. Son ami arrive.', 'A child has some bread. His friend arrives.', 'In enfant and pain, the vowel sound comes through your nose; do not add a separate n sound. In un enfant and son ami, link the words with an n sound. Sounds vary across French-speaking accents.'),
      model('J’aime jouer. Oui, il joue avec lui.', 'I like playing. Yes, he plays with him.', 'A, e, é, è, i, o and u represent vowel sounds; au/eau, eu, oi, ou and ui form common vowel groups. Observe the spelling while hearing or reading the whole phrase.'),
      model('Le pain est bon. Le bain est chaud.', 'The bread is good. The bath is hot.', 'P and b use a similar lip position, but b uses your voice. T/d and f/v also contrast voiceless and voiced sounds. Read or listen to the whole words.'),
      model('Le chat joue avec le garçon.', 'The cat plays with the boy.', 'Ch often sounds like English sh. J and g before e/i sound like the middle consonant of measure. C before e/i and ç sound like s; c before a/o/u and qu often sound like k.'),
      model('Le vélo roule vite. Nous lisons ensemble.', 'The bicycle rolls quickly. We read together.', 'Notice the consonants v, r, l, n, m and s in whole words. French r differs from English r; native voices and accents vary. You can still use written clues without audio.'),
    ],
    [['tu / tout', 'you / everything'], ['le jeu', 'the game'], ['le poisson', 'the fish'], ['la maison', 'the house'], ['un enfant', 'a child'], ['le pain', 'bread'], ['son', 'his / her (before a masculine noun)'], ['lui', 'him (in avec lui)']],
    [
      practice('Le ', ' nage.', ['poisson', 'poison'], 'poisson', 'Poisson means fish. Its ss keeps the s sound between vowels.'),
      practice('', ' va bien.', ['Tout', 'Tu'], 'Tout', 'Tout means everything. Ou and u represent different sounds.'),
    ], [['tu', 'tout'], ['le', 'jeu'], ['maison', 'poisson'], ['enfant', 'pain', 'un enfant', 'son ami'], [], [], [], []]),
  topic('letter-patterns', 'Letter patterns, elision & liaison', ['letters'],
    'Connect common written letter groups to pronunciation without changing the spelling.',
    [
      model('L’eau est chaude. Paul porte un chapeau.', 'The water is warm. Paul wears a hat.', 'Au, aux and eau often share the o sound, as in chaud, chevaux and chapeau. Ô in hôte and os in dos can also have this sound; context matters.'),
      model('J’aime la montagne et le soleil.', 'I like the mountains and the sun.', 'Ai in aime, gn in montagne and -ille in fille are useful patterns. Not every word follows the same pattern: ville differs from fille.'),
      model('Nous jouons gentiment. Attention au vélo !', 'We play kindly. Watch out for the bike!', 'The ending -ment often sounds like man with a nasal vowel; -tion often sounds like sion. Many final consonants are silent: the s in dos is silent.'),
      model('Thomas voit huit amis.', 'Thomas sees eight friends.', 'Oi in voit sounds like wa; th in Thomas sounds like t; ui in huit is a vowel group. Read these as words, not as separate letters.'),
      model('Les amis arrivent à l’école.', 'The friends arrive at school.', 'Liaison can join les amis with a z sound without adding a written z. Elision removes a vowel before a vowel sound: la école becomes l’école.'),
      model('Le bateau est sur l’eau.', 'The boat is on the water.', 'Bateau and eau rhyme. You can notice shared endings visually and optionally compare their sounds; hearing is not needed to check spelling.'),
    ],
    [['l’eau', 'water'], ['chaud / chaude', 'warm / hot'], ['un chapeau', 'a hat'], ['la montagne', 'the mountains / mountain'], ['le soleil', 'the sun'], ['gentiment', 'kindly'], ['attention', 'watch out / attention'], ['un bateau', 'a boat']],
    [
      practice('Les ', ' arrivent.', ['amis', 'zamis'], 'amis', 'Liaison adds a sound, not a written z.'),
      practice('Je vais à ', '.', ['l’école', 'la école'], 'l’école', 'La loses its vowel before école: l’école.'),
    ], [
      ['Au', 'aux', 'eau', 'chaud', 'chevaux', 'chapeau', 'hôte', 'dos'],
      ['aime', 'montagne', 'fille', 'ville'],
      ['dos'], ['voit', 'Thomas', 'huit'],
      ['les amis', 'la école', 'l’école'], ['Bateau', 'eau'],
    ]),
  topic('culture', 'Celebrations, arts & respect', ['culture'],
    'Name cultural activities and ask about them without assuming everyone shares one tradition.',
    [
      model('Au festival, nous écoutons de la musique.', 'At the festival, we listen to music.', 'A festival can include music, food, dance and other activities. Ask what happens in a particular community instead of assuming.'),
      model('Cette chanson raconte une histoire.', 'This song tells a story.', 'Creative works can express culture through language, music, dance, stories and art. Different people may interpret a work differently.'),
      model('Je demande la permission avant de partager.', 'I ask permission before sharing.', 'Protocols, practices, rituals, traditions, land and history belong to specific communities. First Peoples regalia is culturally significant, not a costume. Learn from community-authored sources and respect permissions.'),
    ],
    [['un festival', 'a festival'], ['une célébration', 'a celebration'], ['la danse', 'dance'], ['une chanson', 'a song'], ['une tradition', 'a tradition'], ['l’histoire', 'history / the story'], ['le territoire', 'land / territory'], ['la permission', 'permission'], ['un vêtement', 'an item of clothing'], ['le protocole', 'protocol']],
    [
      practice('Nous ', ' de la musique au festival.', ['écoutons', 'mangeons'], 'écoutons', 'Écoutons means listen; mangeons means eat.'),
      practice('Je demande la ', ' avant de partager.', ['permission', 'chanson'], 'permission', 'Ask permission before sharing someone else’s work or cultural knowledge.'),
    ]),
  topic('canada', 'French-speaking communities in Canada', ['canada', 'culture'],
    'Recognize diverse French-speaking communities in Canada and respectful ways to learn about them.',
    [
      model('On parle français en Colombie-Britannique.', 'French is spoken in British Columbia.', 'The curriculum names Franco-Columbian, Franco-Albertan, Fransaskois, Acadian and Québécois communities. French is not spoken only in Québec.'),
      model('Des communautés métisses parlent aussi français.', 'Some Métis communities also speak French.', 'The curriculum names Métis communities in Baie-Saint-Paul (Manitoba), Fort Nelson (B.C.) and Île-à-la-Crosse (Saskatchewan). Communities have distinct languages, histories and identities.'),
      model('Je lis une histoire écrite par la communauté.', 'I read a story written by the community.', 'Explore connections between First Peoples communities and French through community-authored sources. French use does not replace Indigenous languages or make different communities interchangeable.'),
    ],
    [['les Franco-Colombiens', 'Franco-Columbians'], ['les Franco-Albertains', 'Franco-Albertans'], ['les Fransaskois', 'French-speaking people of Saskatchewan'], ['les Acadiens', 'Acadians'], ['les Québécois', 'people of Québec'], ['une communauté', 'a community'], ['une langue', 'a language']],
    [
      practice('On parle ', ' en Colombie-Britannique.', ['français', 'France'], 'français', 'Français names the language; France names a country.'),
      practice('Une communauté a son ', '.', ['histoire', 'hier'], 'histoire', 'Histoire names a story or history; hier means yesterday.'),
    ], [['Québécois', 'Québec'], ['Baie-Saint-Paul', 'Île-à-la-Crosse'], []]),
  topic('world', 'French-speaking communities worldwide', ['world', 'culture'],
    'Locate some places where French is spoken without treating a country as one uniform culture.',
    [
      model('On parle français au Sénégal et en Belgique.', 'French is spoken in Senegal and Belgium.', 'The Grade 8 curriculum gives Belgium, France, Haiti, Morocco, Côte d’Ivoire, Senegal, Switzerland and Vietnam as examples. French use varies within each place; other languages are spoken too.'),
      model('Je découvre une chanson du Maroc.', 'I discover a song from Morocco.', 'Explore celebrations, food, geography, history, population, land and traditions through specific, credited local works rather than stereotypes.'),
      model('Je vais en France. Mon ami va au Maroc.', 'I am going to France. My friend is going to Morocco.', 'For these country names, use en with France and au with Maroc. The word for to changes with the country name.'),
    ],
    [['la Belgique', 'Belgium'], ['la France', 'France'], ['Haïti', 'Haiti'], ['le Maroc', 'Morocco'], ['la Côte d’Ivoire', 'Côte d’Ivoire'], ['le Sénégal', 'Senegal'], ['la Suisse', 'Switzerland'], ['le Vietnam', 'Vietnam'], ['la géographie', 'geography'], ['la population', 'population']],
    [
      practice('Je vais ', ' France.', ['en', 'au'], 'en', 'Use en before France: en France means to France.'),
      practice('Mon ami va ', ' Maroc.', ['au', 'en'], 'au', 'Use au before Maroc: au Maroc means to Morocco.'),
    ], [['Côte d’Ivoire'], [], ['en', 'France', 'au', 'Maroc']]),
  topic('stories', 'Story: who, where & what happens', ['stories', 'questions', 'time'],
    'Follow a tiny original story and identify its character, setting, problem and ending.',
    [
      model('Mina est au parc. Elle cherche son livre.', 'Mina is at the park. She is looking for her book.', 'Mina is the character; the park is the setting. Looking for a missing book introduces the problem.'),
      model('D’abord, Mina regarde sous le banc. Le livre n’est pas là.', 'First, Mina looks under the bench. The book is not there.', 'D’abord introduces the first event. The problem is not solved yet; use details in the text.'),
      model('Puis, son ami trouve le livre dans un sac.', 'Then, her friend finds the book in a bag.', 'Puis introduces the next event. The friend’s action helps solve the problem.'),
      model('Enfin, Mina est contente. Elle va lire avec son ami.', 'Finally, Mina is happy. She is going to read with her friend.', 'Enfin signals the ending. Retell the character, place, problem and solution in your own short sentences. Stories may be oral, written or visual.'),
    ],
    [['un personnage', 'a character'], ['un lieu', 'a place / setting'], ['un problème', 'a problem'], ['la fin', 'the ending'], ['d’abord', 'first'], ['puis', 'then'], ['enfin', 'finally'], ['chercher', 'to look for'], ['trouver', 'to find'], ['un banc', 'a bench']],
    [
      practice('Mina cherche son ', '.', ['livre', 'vélo'], 'livre', 'The story says Mina is looking for her book, not her bicycle.'),
      practice('Son ami trouve le livre dans un ', '.', ['sac', 'banc'], 'sac', 'The text says the book is in a bag. Review the story to find the detail.'),
    ], [[], ['D’abord'], ['Puis'], ['Enfin']]),
]

export function validateTopics(items) {
  const ids = new Set()
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  for (const item of items) {
    const fail = (message) => { throw new Error(`French Scroll topic ${item.id}: ${message}`) }
    if (!text(item.id) || ids.has(item.id) || !text(item.title) || !text(item.learning_goal)) fail('provide a unique ID, title and objective')
    ids.add(item.id)
    if (!Array.isArray(item.standards) || !item.standards.length ||
      !item.standards.every((key) => Object.hasOwn(curriculum, key))) fail('provide known curriculum connections')
    if (!item.models.length || !item.models.every((entry) => ['french', 'meaning', 'rule'].every((key) => text(entry[key])))) fail('provide bilingual models and rules')
    for (const entry of item.models) {
      try { explanationSpeech(entry.rule, entry.rule_french) }
      catch { fail('provide exact French substrings for explanation speech') }
    }
    if (!item.words.length || !item.words.every((entry) => entry.length === 2 && entry.every(text))) fail('provide French vocabulary and meanings')
    if (item.practices.length !== 2) fail('provide supported and independent checks')
    for (const entry of item.practices) {
      const valid = Array.isArray(entry.valid_choice) ? entry.valid_choice : [entry.valid_choice]
      if (typeof entry.before !== 'string' || typeof entry.after !== 'string' || !text(entry.why) ||
        entry.choices.length !== 2 || !entry.choices.every(text) || !valid.length ||
        !valid.every((choice) => entry.choices.includes(choice))) fail('provide a valid two-choice check and feedback')
    }
  }
  for (const key of Object.keys(curriculum)) {
    if (!items.some((item) => item.standards.includes(key))) throw new Error(`French Scroll curriculum: missing ${key}`)
  }
  return items
}
