import { execFileSync } from 'node:child_process'
import { verbs, validateVerbs } from '../verb-patterns/content.js'
import { stories, validateStory } from '../branching-stories/content.js'
import { topics, validateTopics } from '../french-scroll/topics.js'
import { families, validateFamilies } from '../word-garden/content.js'

for (const directory of ['verb-patterns', 'branching-stories', 'word-garden']) {
  for (const file of ['app.js', 'content.js', 'sw.js']) {
    execFileSync(process.execPath, ['--check', `${directory}/${file}`], { stdio: 'inherit' })
  }
}
validateVerbs(verbs)
stories.forEach(validateStory)
validateTopics(topics)
validateFamilies(families)
for (const file of ['app.js', 'content.js', 'topics.js', 'sw.js']) {
  execFileSync(process.execPath, ['--check', `french-scroll/${file}`], { stdio: 'inherit' })
}
