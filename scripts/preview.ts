#!/usr/bin/env bun
// Serve the built site (_site/) at http://localhost:4000, as GitHub Pages would.
//
//   bun scripts/preview.ts [port]

import { stat } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(import.meta.dir, '..', '_site')
const port = Number(process.argv[2] ?? process.env.PORT ?? 4000)

if (!(await Bun.file(path.join(root, 'index.html')).exists())) {
  console.error('_site/ is not built; run `mise run build`')
  process.exit(1)
}

const notFound = () => new Response('404 Not Found\n', { status: 404 })

Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(request) {
    const url = new URL(request.url)
    let file: string
    try {
      file = path.join(root, decodeURIComponent(url.pathname))
    } catch {
      return new Response('400 Bad Request\n', { status: 400 })
    }
    if (file !== root && !file.startsWith(root + path.sep)) return notFound()

    const info = await stat(file).catch(() => null)
    if (info?.isDirectory()) {
      // like GitHub Pages: /by -> /by/, /by/ -> /by/index.html
      if (!url.pathname.endsWith('/')) return Response.redirect(`${url.pathname}/`, 301)
      file = path.join(file, 'index.html')
    }
    const body = Bun.file(file)
    return (await body.exists()) ? new Response(body) : notFound()
  },
})

console.log(`Serving _site/ at http://localhost:${port}/ (Ctrl+C to stop)`)
