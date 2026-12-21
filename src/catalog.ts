// badges.yaml: the labels, and the services with their colours, logos and models.

import { z } from 'zod'
import { parseLogo } from './logo.ts'

// Ids become file names: by/<service>.svg, by/<service>/<model>.svg
const id = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be lowercase letters and digits joined by hyphens')
  .max(64)
const text = z
  .string()
  .regex(/^\S(?:.*\S)?$/, 'must be one line with no space at either end')
  .max(48)
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'must be a colour written as #RRGGBB')

const logo = z.string().transform((svg, ctx) => {
  try {
    return parseLogo(svg)
  } catch (error) {
    ctx.addIssue({
      code: 'custom',
      message: error instanceof Error ? error.message : String(error),
    })
    return z.NEVER
  }
})

function unique(what: string) {
  return (items: { id: string }[], ctx: z.RefinementCtx) => {
    const seen = new Set<string>()
    for (const [index, item] of items.entries()) {
      if (seen.has(item.id)) {
        ctx.addIssue({ code: 'custom', message: `${what} id is repeated`, path: [index, 'id'] })
      }
      seen.add(item.id)
    }
  }
}

const Label = z.strictObject({ id, text })
const Model = z.strictObject({ id, name: text })
const Service = z.strictObject({
  id,
  name: text,
  vendor: text,
  color,
  logo: logo.optional(),
  models: z.array(Model).superRefine(unique('model')).default([]),
})
const Catalog = z.strictObject({
  labels: z.array(Label).min(1).superRefine(unique('label')),
  services: z.array(Service).min(1).superRefine(unique('service')),
})

export type Label = z.infer<typeof Label>
export type Model = z.infer<typeof Model>
export type Service = z.infer<typeof Service>
export type Catalog = z.infer<typeof Catalog>

/** Validates the content of badges.yaml, or throws an Error that lists what is wrong and where. */
export function parseCatalog(yaml: string): Catalog {
  const result = Catalog.safeParse(Bun.YAML.parse(yaml))
  if (!result.success) throw new Error(z.prettifyError(result.error))
  return result.data
}

export async function loadCatalog(file: string): Promise<Catalog> {
  try {
    return parseCatalog(await Bun.file(file).text())
  } catch (error) {
    throw new Error(`${file}:\n${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    })
  }
}
