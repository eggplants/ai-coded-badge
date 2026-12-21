// The badges of a catalog, and where the site serves each.

import { type Badge, renderBadge } from './badge.ts'
import { type Catalog, type Label, type Model, type Service, servicesOf } from './catalog.ts'

export interface SiteBadge extends Badge {
  /** Relative to the site: by/claude.svg, by/claude/claude-opus-5-5.svg */
  path: string
  label: Label
  service: Service
  /** Absent on the badge of the service itself */
  model?: Model
}

/** Every badge: for each label, each service followed by its models. */
export function renderBadges(catalog: Catalog): SiteBadge[] {
  const badges: SiteBadge[] = []
  for (const label of catalog.labels) {
    for (const service of servicesOf(catalog)) {
      const { color, logo } = service
      badges.push({
        ...renderBadge({ label: label.text, name: service.name, color, logo }),
        path: `${label.id}/${service.id}.svg`,
        label,
        service,
      })
      for (const model of service.models) {
        badges.push({
          ...renderBadge({ label: label.text, name: model.name, color, logo }),
          path: `${label.id}/${service.id}/${model.id}.svg`,
          label,
          service,
          model,
        })
      }
    }
  }
  return badges
}
