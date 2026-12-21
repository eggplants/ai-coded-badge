// The top page: every badge, by group and service. A click copies a badge as
// Markdown, HTML or its URL (site/site.ts); without scripts, each is a link to its file.

import type { SiteBadge } from './badges.ts'
import { type Catalog, type Group, type Service, servicesOf } from './catalog.ts'
import { escapeXml as escape } from './escape.ts'

export interface PageOptions {
  catalog: Catalog
  badges: SiteBadge[]
  /** Where the site is served, ending with a slash */
  siteUrl: string
  repository?: string | undefined
}

const TITLE = 'AI Coded Badge'
const DESCRIPTION = 'Badges that say which AI coded a project, for its README'
const LEADERBOARD = 'https://llmleaderboard.com/benchmarks/agent-index'
// Padding of a badge's link, on each side (site.css)
const BADGE_PADDING = 4

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E" +
  "%3Cpath fill='%23555' d='M6 9h10v14H6a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z'/%3E" +
  "%3Cpath fill='%23d97757' d='M16 9h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H16z'/%3E%3C/svg%3E"

const image = (badge: SiteBadge, lazy = true) =>
  `<img src="${escape(badge.path)}" alt="${escape(badge.title)}" width="${badge.width}" height="${badge.height}"${lazy ? ' loading="lazy"' : ''}>`

// One row per name, with a badge per label
function rows(badges: SiteBadge[]): string {
  const byName = Map.groupBy(badges, badge => `${badge.service.id}/${badge.model?.id ?? ''}`)
  return [...byName.values()]
    .map(row => {
      const { service, model } = row[0] ?? {}
      const names = [model?.name, service?.name, service?.vendor].filter(Boolean)
      const links = row.map(
        badge => `<a class="badge" href="${escape(badge.path)}">${image(badge)}</a>`,
      )
      return `<li data-search="${escape(names.join(' ').toLowerCase())}">${links.join('')}</li>`
    })
    .join('\n')
}

// Rows share a column width, so that the badges of a label line up
const cell = (badges: SiteBadge[]) =>
  Math.max(...badges.map(badge => badge.width)) + 2 * BADGE_PADDING

/** A service with models: its row, then one of each model. */
function card(service: Service, badges: SiteBadge[]): string {
  const vendor =
    service.vendor === service.name ? '' : ` <span class="vendor">${escape(service.vendor)}</span>`
  return `<section class="service" style="--cell: ${cell(badges)}px">
<h3>${escape(service.name)}${vendor}</h3>
<ul class="badges">
${rows(badges)}
</ul>
</section>`
}

/** Services without models: one row each, in one card. */
function list(badges: SiteBadge[]): string {
  return `<div class="service plain" style="--cell: ${cell(badges)}px">
<ul class="badges">
${rows(badges)}
</ul>
</div>`
}

function section(group: Group, byService: Map<string, SiteBadge[]>): string {
  const badgesOf = (services: Service[]) => services.flatMap(({ id }) => byService.get(id) ?? [])
  const plain = group.services.filter(service => service.models.length === 0)
  const cards = group.services
    .filter(service => service.models.length > 0)
    .map(service => card(service, badgesOf([service])))
  if (plain.length > 0) cards.unshift(list(badgesOf(plain)))
  return `<section class="group">
<h2 class="label">${escape(group.title)}</h2>
<div class="services">
${cards.join('\n')}
</div>
</section>`
}

export function renderPage({ catalog, badges, siteUrl, repository }: PageOptions): string {
  const byService = Map.groupBy(badges, badge => badge.service.id)
  const sections = catalog.groups.map(group => section(group, byService))
  const services = servicesOf(catalog)
  const models = services.reduce((count, service) => count + service.models.length, 0)

  const example = badges[0]
  const label = catalog.labels.map(({ id }) => id).join('|')
  const usage = example
    ? `<section class="usage" aria-labelledby="usage">
<h2 id="usage" class="label">Use</h2>
<p>${image(example, false)}</p>
<pre><code>![${escape(example.title)}](${escape(siteUrl + example.path)})</code></pre>
<p>Every badge is an SVG file under <code>${escape(siteUrl)}</code>:
<code>&lt;${escape(label)}&gt;/&lt;service&gt;.svg</code> for a service and
<code>&lt;${escape(label)}&gt;/&lt;service&gt;/&lt;model&gt;.svg</code> for one of its models.</p>
</section>`
    : ''
  const source = repository
    ? `<p>Source: <a href="${escape(repository)}">${escape(repository.replace(/^https?:\/\//, ''))}</a></p>`
    : ''

  return `<!doctype html>
<html lang="en" data-base="${escape(siteUrl)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<link rel="icon" href="${FAVICON}">
<link rel="stylesheet" href="site.css">
<script type="module" src="site.js"></script>
</head>
<body>
<div class="site">
<header class="site-header">
<h1>${TITLE}</h1>
<p>${DESCRIPTION}. Click a badge to copy it.</p>
</header>
<main>
${usage}
<search class="toolbar">
<label class="filter"><span class="visually-hidden">Filter the badges</span>
<input type="search" id="filter" placeholder="Filter ${services.length} services and ${models} models" autocomplete="off" spellcheck="false"></label>
<div class="formats" role="radiogroup" aria-labelledby="copy-as">
<span id="copy-as">Copy as</span>
<label><input type="radio" name="format" value="markdown" checked>Markdown</label>
<label><input type="radio" name="format" value="html">HTML</label>
<label><input type="radio" name="format" value="url">URL</label>
</div>
</search>
${sections.join('\n')}
<p class="empty" hidden>No service or model matches.</p>
</main>
<footer class="site-footer">
<p>The models are those ranked in the <a href="${LEADERBOARD}">Agent Index</a>. Names and logos are trademarks of their owners, who are not affiliated with this site. Logos are from <a href="https://github.com/lobehub/lobe-icons">lobe-icons</a> and <a href="https://github.com/simple-icons/simple-icons">simple-icons</a>.</p>
${source}
</footer>
</div>
<p class="toast" role="status"></p>
</body>
</html>
`
}
