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
      if (element.scrollHeight > element.clientHeight + 1) issues.push(`overflow: ${element.className || element.id}`)
    }
    for (const element of document.querySelectorAll('#app button, #view p, #view h1, #view h2')) {
      const rect = element.getBoundingClientRect()
      if (!rect.width || !rect.height || element.closest('dialog:not([open])')) continue
      const scrollsInDrawer = element.closest('#drawer-content')
      if (rect.left < phone.left - 1 || rect.right > phone.right + 1 ||
          (!scrollsInDrawer && (rect.top < phone.top - 1 || rect.bottom > phone.bottom + 1))) {
        issues.push(`outside phone: ${element.textContent}`)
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
