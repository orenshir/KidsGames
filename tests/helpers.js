import { readFileSync } from 'node:fs'
import { expect } from '@playwright/test'

export const chapters = JSON.parse(readFileSync(new URL('../petit-ancrage/puzzles.json', import.meta.url), 'utf8'))

export const anchorURL = 'http://127.0.0.1:4173/KidsGames/petit-ancrage/'

export async function fitsPhone(page) {
  const problems = await page.evaluate(() => {
    const phone = document.querySelector('#app').getBoundingClientRect()
    const issues = []
    if (document.documentElement.scrollWidth > innerWidth) issues.push('horizontal page scroll')
    if (document.documentElement.scrollHeight > innerHeight) issues.push('vertical page scroll')
    for (const element of document.querySelectorAll('#view, .screen, .play-space, .chapter-grid')) {
      if (element.scrollWidth > element.clientWidth + 1) {
        issues.push(`horizontal overflow: ${element.className || element.id}`)
      }
    }
    const view = document.querySelector('#view')
    if (view.scrollHeight > view.clientHeight + 1 && !['auto', 'scroll'].includes(getComputedStyle(view).overflowY)) {
      issues.push('view cannot scroll to larger text')
    }
    for (const element of document.querySelectorAll('#app button, #view p, #view h1, #view h2')) {
      const rect = element.getBoundingClientRect()
      if (!rect.width || !rect.height || element.closest('dialog:not([open])')) continue
      const scrollsInDrawer = element.closest('#drawer-content')
      const scrollsInView = element.closest('#view')
      if (rect.left < phone.left - 1 || rect.right > phone.right + 1 ||
          (!scrollsInDrawer && !scrollsInView && (rect.top < phone.top - 1 || rect.bottom > phone.bottom + 1))) {
        issues.push(`outside phone: ${element.textContent}`)
      }
      if (scrollsInView && element.scrollHeight > element.clientHeight + 1) {
        issues.push(`clipped text: ${element.textContent}`)
      }
    }
    const header = document.querySelector('header').getBoundingClientRect()
    if (header.height > 48) issues.push('header taller than 48px')
    for (const button of document.querySelectorAll('.thumb-zone button')) {
      if (button.getBoundingClientRect().height < 52) issues.push('thumb button shorter than 52px')
    }
    return issues
  })
  expect(problems).toEqual([])
}

export async function solveStep(page, chapter) {
  for (let chunk = 0; chunk < chapter.anchor_chunks.length; chunk++) {
    await page.locator(`[data-action="place"][data-index="${chunk}"]`).click()
  }
  await page.locator('[data-action="check"]').click()
  await expect(page.locator('.results')).toBeVisible()
}

export async function finishSession(page, chapter) {
  await solveStep(page, chapter)
  await fitsPhone(page)
}

export async function solveGrid(page, target, bits) {
  const board = await page.locator('.sentence-grid > *').evaluateAll((cells) =>
    cells.map((cell) => cell.dataset.bit === undefined ? 8 : Number(cell.dataset.bit)))
  const distance = (cells) => cells.reduce((sum, bit, cell) => {
    if (bit === 8) return sum
    const goal = target.indexOf(bit)
    return sum + Math.abs(Math.floor(goal / 3) - Math.floor(cell / 3)) + Math.abs(goal % 3 - cell % 3)
  }, 0)
  const queue = [{ cells: board, moves: [], cost: distance(board) }]
  const visited = new Map([[board.join(), 0]])
  let solution
  while (queue.length && visited.size < 200000) {
    queue.sort((a, b) => b.cost - a.cost)
    const current = queue.pop()
    if (!distance(current.cells)) { solution = current.moves; break }
    const empty = current.cells.indexOf(8)
    for (let cell = 0; cell < 9; cell++) {
      if (Math.abs(Math.floor(cell / 3) - Math.floor(empty / 3)) + Math.abs(cell % 3 - empty % 3) !== 1) continue
      const next = [...current.cells]
      ;[next[cell], next[empty]] = [next[empty], next[cell]]
      const moves = [...current.moves, cell]
      if (bits && next[8] === 8 && next.slice(0, 8).every((bit, index) => bits[bit] === bits[index]) &&
          next.join() !== target.join()) continue
      if ((visited.get(next.join()) ?? Infinity) <= moves.length) continue
      visited.set(next.join(), moves.length)
      queue.push({ cells: next, moves, cost: moves.length + distance(next) })
    }
  }
  expect(solution).toBeDefined()
  for (const cell of solution) await page.locator(`[data-action="slide"][data-index="${cell}"]`).click()
}
