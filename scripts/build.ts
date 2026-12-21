#!/usr/bin/env bun
// Render every badge of badges.yaml, and the top page that lists them, into _site/.
//
//   bun scripts/build.ts
//
// SITE_URL overrides where the site is served (`homepage` in package.json);
// the snippets of the top page point there.

import path from 'node:path'
import pkg from '../package.json'
import { loadCatalog, servicesOf } from '../src/catalog.ts'
import { buildSite } from '../src/site.ts'

const root = path.resolve(import.meta.dir, '..')

try {
  const catalog = await loadCatalog(path.join(root, 'badges.yaml'))
  const badges = await buildSite({
    catalog,
    outDir: path.join(root, '_site'),
    assetsDir: path.join(root, 'site'),
    siteUrl: process.env.SITE_URL ?? pkg.homepage,
    repository: pkg.repository,
  })
  const services = servicesOf(catalog)
  const models = services.reduce((count, service) => count + service.models.length, 0)
  console.log(
    `==> _site/ (${badges.length} badges: ${catalog.labels.length} labels x ` +
      `${services.length} services and ${models} models)`,
  )
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
