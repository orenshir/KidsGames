import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'

const root = resolve('.')
const base = '/KidsGames/'
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.md': 'text/plain' }
const port = Number(process.env.PORT || 4173)
createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost')
    if (url.pathname === '/' || url.pathname === '/KidsGames') {
      response.writeHead(302, { location: base }).end()
      return
    }
    if (!url.pathname.startsWith(base)) { response.writeHead(404).end(); return }
    let file = resolve(root, decodeURIComponent(url.pathname.slice(base.length)) || 'index.html')
    if (!file.startsWith(`${root}${sep}`)) { response.writeHead(403).end(); return }
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        response.writeHead(302, { location: `${url.pathname}/${url.search}` }).end()
        return
      }
      file = resolve(file, 'index.html')
    }
    if (!(await stat(file)).isFile()) { response.writeHead(404).end(); return }
    response.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' })
    response.end(await readFile(file))
  } catch { response.writeHead(404).end('Not found') }
}).listen(port, '127.0.0.1', () => console.log(`Static PWA: http://127.0.0.1:${port}${base}`))
