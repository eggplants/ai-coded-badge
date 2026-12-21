import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { renderBadges } from '../src/badges.ts'
import { loadCatalog, parseCatalog } from '../src/catalog.ts'
import { buildSite } from '../src/site.ts'
import { expectWellFormed } from './xml.ts'

const root = path.resolve(import.meta.dir, '..')
const assetsDir = path.join(root, 'site')

const catalog = parseCatalog(`
labels:
  - { id: by, text: Coded By }
  - { id: with, text: Coded With }
groups:
  - title: Coding agents
    services:
      - id: claude-code
        name: Claude Code
        vendor: Anthropic
        color: '#D97757'
      - id: q-a
        name: Q&A <Beta>
        vendor: Q&A Inc
        color: '#FFE432'
  - title: Models
    services:
      - id: claude
        name: Claude
        vendor: Anthropic
        color: '#D97757'
        logo: '<svg viewBox="0 0 24 24"><path d="M0 0h24v24z"/></svg>'
        models:
          - { id: claude-opus-5-5, name: Claude Opus 5.5 }
      - id: same
        name: Same
        vendor: Same
        color: '#000000'
        models:
          - { id: same-1, name: Same 1 }
`)

const outDir = await mkdtemp(path.join(os.tmpdir(), 'ai-coded-badge-'))
afterAll(() => rm(outDir, { recursive: true, force: true }))

const files = async () =>
  (await readdir(outDir, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => path.relative(outDir, path.join(entry.parentPath, entry.name)))
    .toSorted()

describe('renderBadges', () => {
  test('makes a badge per label for each service and model, whatever the group', () => {
    const badges = renderBadges(catalog)
    expect(badges.map(badge => [badge.path, badge.title])).toEqual([
      ['by/claude-code.svg', 'Coded By Claude Code'],
      ['by/q-a.svg', 'Coded By Q&A <Beta>'],
      ['by/claude.svg', 'Coded By Claude'],
      ['by/claude/claude-opus-5-5.svg', 'Coded By Claude Opus 5.5'],
      ['by/same.svg', 'Coded By Same'],
      ['by/same/same-1.svg', 'Coded By Same 1'],
      ['with/claude-code.svg', 'Coded With Claude Code'],
      ['with/q-a.svg', 'Coded With Q&A <Beta>'],
      ['with/claude.svg', 'Coded With Claude'],
      ['with/claude/claude-opus-5-5.svg', 'Coded With Claude Opus 5.5'],
      ['with/same.svg', 'Coded With Same'],
      ['with/same/same-1.svg', 'Coded With Same 1'],
    ])
  })

  test('makes well-formed badges at distinct paths from badges.yaml', async () => {
    const badges = renderBadges(await loadCatalog(path.join(root, 'badges.yaml')))
    expect(new Set(badges.map(badge => badge.path)).size).toBe(badges.length)
    for (const badge of badges) expectWellFormed(badge.svg)
  })
})

describe('buildSite', () => {
  test('writes the badges, the top page and its assets', async () => {
    const badges = await buildSite({
      catalog,
      outDir,
      assetsDir,
      siteUrl: 'https://example.com/badges',
      repository: 'https://github.com/example/badges',
    })
    expect(await files()).toEqual(
      [...badges.map(badge => badge.path), 'index.html', 'site.css', 'site.js'].toSorted(),
    )
    expect(await Bun.file(path.join(outDir, 'with/claude/claude-opus-5-5.svg')).text()).toContain(
      '>Claude Opus 5.5</text>',
    )

    const page = await Bun.file(path.join(outDir, 'index.html')).text()
    // the snippets are made from data-base, which ends with a slash
    expect(page).toContain('<html lang="en" data-base="https://example.com/badges/">')
    expect(page).toContain('![Coded By Claude Code](https://example.com/badges/by/claude-code.svg)')
    for (const badge of badges) {
      expect(page).toContain(`<a class="badge" href="${badge.path}"><img src="${badge.path}" `)
    }
    expect(page).toContain(
      '<a class="badge" href="by/claude.svg"><img src="by/claude.svg" alt="Coded By Claude" width="128" height="20" loading="lazy"></a>',
    )
    expect(page).toContain('href="https://github.com/example/badges"')
    // names are escaped
    expect(page).toContain('alt="Coded By Q&amp;A &lt;Beta&gt;"')
    expect(page).not.toContain('<Beta>')
  })

  test('lists each group under its title', async () => {
    const page = await Bun.file(path.join(outDir, 'index.html')).text()
    const at = (text: string) => {
      expect(page).toContain(text)
      return page.indexOf(text)
    }
    // services without models share one card, a row each
    const agents = at('<h2 class="label">Coding agents</h2>')
    const list = at('<div class="service plain"')
    const first = at('<li data-search="claude code anthropic">')
    const second = at('<li data-search="q&amp;a &lt;beta&gt; q&amp;a inc">')
    // a service with models has a card of its own, and says its vendor unless it has its name
    const models = at('<h2 class="label">Models</h2>')
    const claude = at('<h3>Claude <span class="vendor">Anthropic</span></h3>')
    const model = at('<li data-search="claude opus 5.5 claude anthropic">')
    const same = at('<h3>Same</h3>')
    const positions = [agents, list, first, second, models, claude, model, same]
    expect(positions).toEqual(positions.toSorted((a, b) => a - b))
    expect(page.split('class="service plain"')).toHaveLength(2)
    expect(page.split('<section class="service"')).toHaveLength(3)
  })

  test('drops the badges of what left the catalog', async () => {
    await Bun.write(path.join(outDir, 'by/gone.svg'), '<svg/>')
    const badges = await buildSite({ catalog, outDir, assetsDir, siteUrl: 'https://example.com/' })
    expect(await files()).toHaveLength(badges.length + 3)
    expect(await Bun.file(path.join(outDir, 'by/gone.svg')).exists()).toBe(false)
    expect(await Bun.file(path.join(outDir, 'index.html')).text()).not.toContain('Source:')
  })
})
