import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const svg = await readFile(new URL('../french-scroll/icon.svg', import.meta.url))
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL })
try {
  const page = await browser.newPage()
  for (const size of [192, 512]) {
    const png = await page.evaluate(async ({ source, size }) => {
      const image = new Image()
      image.src = `data:image/svg+xml;base64,${source}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      canvas.getContext('2d').drawImage(image, 0, 0, size, size)
      return canvas.toDataURL('image/png').split(',')[1]
    }, { source: svg.toString('base64'), size })
    await writeFile(new URL(`../french-scroll/icon-${size}.png`, import.meta.url), Buffer.from(png, 'base64'))
  }
} finally {
  await browser.close()
}
