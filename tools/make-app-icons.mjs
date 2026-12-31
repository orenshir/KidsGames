import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL })
try {
  const page = await browser.newPage()
  for (const app of [
    { directory: '', symbol: 'directory', background: '#132c33', foreground: '#f3c985' },
    { directory: 'word-families/', symbol: 'tree', background: '#174d46', foreground: '#fff0b3' },
    { directory: 'verb-patterns/', symbol: 'table', background: '#323b78', foreground: '#d9e3ff' },
    { directory: 'branching-stories/', symbol: 'paths', background: '#763c59', foreground: '#ffe0b3' },
  ]) {
    for (const size of [192, 512]) {
      const png = await page.evaluate(({ app, size }) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        const ctx = canvas.getContext('2d')
        ctx.scale(size / 512, size / 512)
        ctx.fillStyle = app.background
        ctx.fillRect(0, 0, 512, 512)
        ctx.strokeStyle = ctx.fillStyle = app.foreground
        ctx.lineWidth = 20
        ctx.lineCap = ctx.lineJoin = 'round'
        const line = (points) => {
          ctx.beginPath()
          points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
          ctx.stroke()
        }
        const dot = (x, y) => {
          ctx.beginPath()
          ctx.arc(x, y, 24, 0, Math.PI * 2)
          ctx.fill()
        }
        if (app.symbol === 'directory') {
          for (const x of [158, 282]) for (const y of [158, 282]) ctx.fillRect(x, y, 72, 72)
        } else if (app.symbol === 'tree') {
          line([[256, 354], [256, 252], [182, 190]])
          line([[256, 252], [330, 190]])
          line([[256, 252], [256, 154]])
          dot(182, 190)
          dot(330, 190)
          dot(256, 154)
          line([[214, 354], [298, 354]])
        } else if (app.symbol === 'table') {
          ctx.strokeRect(158, 158, 196, 196)
          line([[158, 224], [354, 224]])
          line([[158, 290], [354, 290]])
          line([[224, 158], [224, 354]])
          line([[258, 191], [268, 201], [292, 177]])
          line([[258, 257], [268, 267], [292, 243]])
          line([[258, 323], [268, 333], [292, 309]])
        } else {
          line([[256, 354], [256, 268], [182, 206], [182, 158]])
          line([[256, 268], [330, 206], [330, 158]])
          line([[158, 182], [182, 158], [206, 182]])
          line([[306, 182], [330, 158], [354, 182]])
        }
        return canvas.toDataURL('image/png').split(',')[1]
      }, { app, size })
      await writeFile(new URL(`../${app.directory}icon-${size}.png`, import.meta.url), Buffer.from(png, 'base64'))
    }
  }
} finally {
  await browser.close()
}
