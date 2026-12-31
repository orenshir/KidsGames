import { execFileSync } from 'node:child_process'
import { items, validateItems } from '../word-families/content.js'
import { verbs, validateVerbs } from '../verb-patterns/content.js'
import { story, validateStory } from '../branching-stories/content.js'

for (const directory of ['word-families', 'verb-patterns', 'branching-stories']) {
  for (const file of ['app.js', 'content.js', 'sw.js']) {
    execFileSync(process.execPath, ['--check', `${directory}/${file}`], { stdio: 'inherit' })
  }
}
validateItems(items)
validateVerbs(verbs)
validateStory(story)
