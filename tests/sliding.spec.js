import { expect, test } from '@playwright/test'
import { anchorURL, chapters, fitsPhone, finishSession, solveGrid } from './helpers.js'

test.use({ baseURL: anchorURL })

for (const viewport of [{ width: 320, height: 640 }, { width: 480, height: 854 }]) {
  test(`optional sentence grid has eight pieces and solvable shuffles at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('./')
    for (const chapter of chapters) {
      await page.locator(`[data-id="${chapter.id}"]`).click()
      await fitsPhone(page)
      await page.locator('[data-action="arrange"]').click()
      await expect(page.locator('.sentence-grid > *')).toHaveCount(9)
      await expect(page.locator('.grid-tile')).toHaveCount(8)
      await expect(page.locator('.empty-cell')).toHaveCount(1)
      const board = await page.locator('.sentence-grid > *').evaluateAll((cells) =>
        cells.map((cell) => cell.dataset.bit === undefined ? null : Number(cell.dataset.bit)))
      const pieces = await page.locator('.grid-tile').evaluateAll((tiles) =>
        tiles.map((tile) => ({ index: Number(tile.dataset.bit), text: tile.textContent })))
      expect(pieces.sort((a, b) => a.index - b.index).map((piece) => piece.text).join(' '))
        .toBe(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))
      expect(board).not.toEqual([0, 1, 2, 3, 4, 5, 6, 7, null])
      const empty = board.indexOf(null)
      await expect(page.locator('.empty-cell')).toContainText(
        `Empty cell, row ${Math.floor(empty / 3) + 1}, column ${empty % 3 + 1}`)
      const numbers = board.filter((bit) => bit !== null)
      const inversions = numbers.reduce((sum, bit, index) =>
        sum + numbers.slice(index + 1).filter((other) => other < bit).length, 0)
      expect(inversions % 2).toBe(0)
      for (const tile of await page.locator('.grid-tile').all()) {
        const cell = Number(await tile.getAttribute('data-index'))
        const adjacent = Math.abs(Math.floor(cell / 3) - Math.floor(empty / 3)) + Math.abs(cell % 3 - empty % 3) === 1
        await expect(tile).toBeEnabled()
        await expect(tile).toHaveAttribute('data-movable', String(adjacent))
        expect((await tile.boundingBox()).height).toBeGreaterThanOrEqual(48)
      }
      await fitsPhone(page)
      const tile = page.locator('.grid-tile[data-movable="true"]').first()
      const movedBit = await tile.getAttribute('data-bit')
      const movedFrom = Number(await tile.getAttribute('data-index'))
      await tile.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator(`.grid-tile[data-index="${empty}"]`)).toHaveAttribute('data-bit', movedBit)
      await expect(page.locator(`.grid-tile[data-index="${empty}"]`)).toBeFocused()
      const moved = [...board]
      ;[moved[empty], moved[movedFrom]] = [moved[movedFrom], moved[empty]]
      await page.locator('#rule').click()
      await page.goBack()
      await expect(page.locator('.sentence-grid')).toBeVisible()
      await page.goBack()
      await expect(page.locator('[data-action="arrange"]')).toBeVisible()
      await page.goForward()
      expect(await page.locator('.sentence-grid > *').evaluateAll((cells) =>
        cells.map((cell) => cell.dataset.bit === undefined ? null : Number(cell.dataset.bit)))).toEqual(moved)
      await page.locator('#anchor').click()
      await expect(page.locator('#peek')).toHaveText(chapter.anchor_chunks.map((chunk) => chunk.text).join(' '))
      await page.getByRole('button', { name: 'Skip to recall', exact: true }).click()
      await expect(page.locator('#peek')).toBeHidden()
      await expect(page.locator('[data-action="check"]')).toBeVisible()
      expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
      await page.locator('#home').click()
    }
  })
}


test('solving the optional sentence grid leads to recall without awarding completion', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="arrange"]').click()
  await solveGrid(page, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  await expect(page.locator('.feedback')).toContainText('Sentence arranged')
  await expect(page.locator('[data-action="start"]')).toBeFocused()
  expect(await page.locator('.grid-tile').allTextContents()).toEqual(
    await page.locator('.grid-tile').evaluateAll((tiles) =>
      [...tiles].sort((a, b) => Number(a.dataset.bit) - Number(b.dataset.bit)).map((tile) => tile.textContent)))
  expect(await page.evaluate(() => localStorage.getItem('bc-french-anchor-progress-v1'))).toBeNull()
  await fitsPhone(page)
  await page.locator('[data-action="start"]').click()
  await finishSession(page, chapters[0])
  await expect(page.locator('.results')).toBeVisible()
})

test('guided word slide instructions and completion lead to pattern practice, not recall', async ({ page }) => {
  await page.goto('./')
  await page.locator('[data-id="time_frames"]').click()
  await page.locator('[data-action="journey"]').click()
  for (let index = 0; index < 4; index++) {
    await page.locator(`[data-action="builder-place"][data-index="${index}"]`).click()
  }
  await page.locator('[data-action="builder-check"]').click()
  await page.locator('[data-action="builder-next"]').click()
  await expect(page.locator('.feedback')).toContainText('skip to pattern practice')
  await solveGrid(page, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  await expect(page.locator('.feedback')).toContainText('continue to pattern practice')
  await expect(page.locator('#announcement')).toHaveText('Sentence arranged. Ready for pattern practice.')
  await expect(page.locator('[data-action="slide-next"]')).toBeFocused()
  await page.locator('[data-action="slide-next"]').click()
  await expect(page.locator('.pattern')).toBeVisible()
})

