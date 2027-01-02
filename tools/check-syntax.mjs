import { readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const roots = [
  '.', 'petit-ancrage', 'french-scroll', 'verb-patterns',
  'branching-stories', 'tests', 'tools',
]
const skippedDirectories = new Set(['node_modules', '.git'])
const files = new Set()

function collect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!skippedDirectories.has(entry.name)) collect(join(directory, entry.name))
    } else if (/\.(?:js|mjs)$/.test(entry.name)) {
      files.add(join(directory, entry.name))
    }
  }
}

for (const root of roots) {
  collect(root)
}

for (const file of [...files].sort()) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' })
}
