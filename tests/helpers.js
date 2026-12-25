import { readFileSync } from 'node:fs'
import { expect } from '@playwright/test'

export const chapters = JSON.parse(readFileSync(new URL('../puzzles.json', import.meta.url), 'utf8'))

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
      if (rect.left < phone.left - 1 || rect.right > phone.right + 1 || rect.top < phone.top - 1 || rect.bottom > phone.bottom + 1) {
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

export async function solveStep(page, chapter, onBroken = async () => {}) {
  const game = page.locator('.gameplay')
  const type = await game.getAttribute('data-type')
  const index = Number(await game.getAttribute('data-step'))
  if (type === 'lock' || type === 'boss') {
    for (let chunk = 0; chunk < chapter.anchor_chunks.length; chunk++) {
      await page.locator(`[data-action="place"][data-index="${chunk}"]`).click()
    }
    await page.getByRole('button', { name: 'Check', exact: true }).click()
  } else if (type === 'mutate') {
    const answers = chapter.mutator_rounds[index - 1].answers
    for (let bar = 0; bar < answers.length; bar++) {
      const button = page.locator(`[data-action="cycle"][data-index="${bar}"]`)
      for (let tries = 0; tries < 3 && !await button.isDisabled(); tries++) await button.click()
      await expect(button.locator('span')).toHaveText(answers[bar])
    }
    await page.getByRole('button', { name: 'Check', exact: true }).click()
  } else {
    const message = await page.locator('.message.active p').textContent()
    const card = chapter.busted_cards.find((item) => item.chunks.join(' ') === message)
    expect(card).toBeTruthy()
    await page.getByRole('button', { name: card.valid ? 'VALID' : 'BUSTED', exact: true }).click()
    if (!card.valid) {
      await onBroken()
      await page.locator(`[data-action="broken"][data-index="${card.broken_index}"]`).click()
    }
  }
  await expect(page.locator('[data-action="next"]')).toBeVisible()
}

export async function finishSession(page, chapter) {
  for (let index = 0; index < 9; index++) {
    await solveStep(page, chapter)
    await fitsPhone(page)
    await page.locator('[data-action="next"]').click()
  }
}
