// The site: one SVG file per badge, and a top page that lists them.

import { mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { renderBadges, type SiteBadge } from './badges.ts'
import type { Catalog } from './catalog.ts'
import { renderPage } from './page.ts'

export interface SiteOptions {
  catalog: Catalog
  /** Emptied, then filled */
  outDir: string
  /** Directory of site.css and site.ts */
  assetsDir: string
  /** Where the site is served; the snippets of the top page point there */
  siteUrl: string
  /** Linked from the footer of the top page */
  repository?: string | undefined
}

export async function buildSite(options: SiteOptions): Promise<SiteBadge[]> {
  const { catalog, outDir, assetsDir, repository } = options
  // Badges of services and models that were removed or renamed are dropped
  await rm(outDir, { recursive: true, force: true })
  await mkdir(outDir, { recursive: true })

  const badges = renderBadges(catalog)
  await Promise.all(badges.map(badge => Bun.write(path.join(outDir, badge.path), badge.svg)))

  const siteUrl = options.siteUrl.replace(/\/*$/, '/')
  const page = renderPage({ catalog, badges, siteUrl, repository })
  await Bun.write(path.join(outDir, 'index.html'), page)
  await Bun.write(path.join(outDir, 'site.css'), Bun.file(path.join(assetsDir, 'site.css')))
  const script = await Bun.build({
    entrypoints: [path.join(assetsDir, 'site.ts')],
    outdir: outDir,
    target: 'browser',
    minify: true,
  })
  if (!script.success) throw new AggregateError(script.logs, 'site.ts could not be bundled')

  return badges
}
