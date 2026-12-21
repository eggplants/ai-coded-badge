// A logo in badges.yaml is a whole <svg> document. It is drawn inside a badge as
// a nested <svg>, so only what a badge needs is accepted: a viewBox and shapes.
// Scripts, styles, links, text and references to other resources are refused.

export interface Logo {
  /** The viewBox, with its numbers separated by single spaces */
  viewBox: string
  /** Width over height of the viewBox */
  aspectRatio: number
  /** Presentation attributes of the root element, serialized */
  attributes: string
  /** The shapes, serialized */
  body: string
}

const SHAPES = new Set(['g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'])

const PRESENTATION = [
  'fill',
  'fill-opacity',
  'fill-rule',
  'clip-rule',
  'opacity',
  'stroke',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'stroke-width',
]
const ROOT_ATTRIBUTES = new Set(PRESENTATION)
// Read from the root element, then replaced by the badge's own
const ROOT_REPLACED = new Set(['xmlns', 'viewBox', 'width', 'height'])
const SHAPE_ATTRIBUTES = new Set([
  ...PRESENTATION,
  'transform',
  'd',
  'points',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'width',
  'height',
])

const ATTRIBUTES = String.raw`((?:\s+[A-Za-z][\w:-]*="[^"<>&]*")*)\s*`
const ROOT = new RegExp(String.raw`^\s*<svg${ATTRIBUTES}>([\s\S]*)</svg>\s*$`)
const TAG = new RegExp(String.raw`\s*<(/?)([A-Za-z][\w:-]*)${ATTRIBUTES}(/?)>`, 'y')
const ATTRIBUTE = /([A-Za-z][\w:-]*)="([^"]*)"/g

function readAttributes(source: string, allowed: Set<string>, ignored?: Set<string>) {
  const attributes = new Map<string, string>()
  for (const [, name = '', value = ''] of source.matchAll(ATTRIBUTE)) {
    if (attributes.has(name)) throw new Error(`attribute ${name} is repeated`)
    if (!allowed.has(name) && !ignored?.has(name)) {
      throw new Error(`attribute ${name} is not allowed`)
    }
    // url(...) could point outside the badge, and nothing in a badge defines a target for it
    if (/url\s*\(/i.test(value)) throw new Error(`attribute ${name} refers to another resource`)
    attributes.set(name, value)
  }
  return attributes
}

function serialize(attributes: Map<string, string>, allowed: Set<string>): string {
  return [...attributes]
    .filter(([name]) => allowed.has(name))
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('')
}

function parseShapes(source: string): string {
  // `end` is the length of `body` just after the element's start tag
  const open: { name: string; end: number }[] = []
  let body = ''
  let position = 0
  while (source.slice(position).trim() !== '') {
    TAG.lastIndex = position
    const match = TAG.exec(source)
    if (!match) {
      const excerpt = source.slice(position).trim().slice(0, 30)
      throw new Error(`only shape elements are allowed, found: ${excerpt}`)
    }
    position = TAG.lastIndex
    const [, closing = '', name = '', attributes = '', selfClosing = ''] = match
    if (!SHAPES.has(name)) throw new Error(`element <${name}> is not allowed`)
    if (closing) {
      if (attributes.trim() || selfClosing) throw new Error(`malformed </${name}>`)
      const element = open.pop()
      if (element?.name !== name) throw new Error(`</${name}> does not close an open element`)
      // <path ...></path>, as most icon sets write it, becomes <path .../>
      body = body.length === element.end ? `${body.slice(0, -1)}/>` : `${body}</${name}>`
      continue
    }
    const serialized = serialize(readAttributes(attributes, SHAPE_ATTRIBUTES), SHAPE_ATTRIBUTES)
    body += `<${name}${serialized}${selfClosing ? '/' : ''}>`
    if (!selfClosing) open.push({ name, end: body.length })
  }
  const unclosed = open.at(-1)
  if (unclosed) throw new Error(`<${unclosed.name}> is not closed`)
  return body
}

/** Parses the SVG document of a logo, or throws an Error that says what it may not contain. */
export function parseLogo(svg: string): Logo {
  const root = ROOT.exec(svg)
  if (!root) throw new Error('a logo must be one <svg ...>...</svg> element')
  const [, rootSource = '', bodySource = ''] = root
  const attributes = readAttributes(rootSource, ROOT_ATTRIBUTES, ROOT_REPLACED)

  const viewBox = (attributes.get('viewBox') ?? '').trim().split(/[\s,]+/)
  const [, , width, height] = viewBox.map(Number)
  if (viewBox.length !== 4 || !viewBox.every(n => /^-?\d*\.?\d+$/.test(n))) {
    throw new Error('a logo needs a viewBox of four numbers')
  }
  if (!width || !height || width < 0 || height < 0) {
    throw new Error('the viewBox of a logo must have a positive width and height')
  }

  const body = parseShapes(bodySource)
  if (body === '') throw new Error('a logo must contain at least one shape')
  return {
    viewBox: viewBox.join(' '),
    aspectRatio: width / height,
    attributes: serialize(attributes, ROOT_ATTRIBUTES),
    body,
  }
}
