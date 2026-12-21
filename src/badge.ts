// A badge has two parts: a grey label ("Coded By") and, on the service's colour,
// its logo and a name. Size, font and spacing are those of a Shields.io flat
// badge, so that it lines up with the other badges of a README.

import anafanafo from 'anafanafo'
import { escapeXml } from './escape.ts'
import type { Logo } from './logo.ts'

export interface BadgeInput {
  /** Text of the left part, e.g. "Coded By" */
  label: string
  /** Text of the right part: the name of a service or model */
  name: string
  /** Background of the right part, as #RRGGBB */
  color: string
  logo?: Logo | undefined
}

export interface Badge {
  svg: string
  width: number
  height: number
  /** What the badge says, for alt text */
  title: string
}

const HEIGHT = 20
const RADIUS = 3
const LABEL_COLOR = '#555'
const FONT = '11px Verdana'
const FONT_FAMILY = 'Verdana,Geneva,DejaVu Sans,sans-serif'
const PADDING = 5
const LOGO_HEIGHT = 14
const LOGO_GAP = 4

/** Width of a text in Verdana, rounded up to an odd number: its centre then falls on a pixel. */
function textWidth(text: string): number {
  const width = Math.trunc(anafanafo(text, { font: FONT }))
  return width % 2 === 0 ? width + 1 : width
}

/** White on most colours, dark grey on those too light for it (the threshold is Shields.io's). */
function textColors(background: string): { text: string; shadow: string } {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => Number.parseInt(background.slice(i, i + 2), 16))
  const brightness = (r * 299 + g * 587 + b * 114) / 255_000
  return brightness <= 0.69 ? { text: '#fff', shadow: '#010101' } : { text: '#333', shadow: '#ccc' }
}

// The text is set ten times larger and scaled down, which keeps its position
// precise. textLength makes any fallback font take the width measured for Verdana.
function renderText(
  content: string,
  left: number,
  width: number,
  color: string,
  shadow: string,
): string {
  const x = 10 * (left + width / 2)
  const common = `transform="scale(.1)" textLength="${10 * width}">${escapeXml(content)}</text>`
  return (
    `<text aria-hidden="true" x="${x}" y="150" fill="${shadow}" fill-opacity=".3" ${common}` +
    `<text x="${x}" y="140" fill="${color}" ${common}`
  )
}

export function renderBadge({ label, name, color, logo }: BadgeInput): Badge {
  const labelWidth = textWidth(label)
  const nameWidth = textWidth(name)
  const logoWidth = logo ? Math.round(LOGO_HEIGHT * logo.aspectRatio) : 0

  // Text sits one pixel nearer to the outer edge than to the seam between the parts
  const leftWidth = labelWidth + 2 * PADDING
  const logoLeft = leftWidth + PADDING - 1
  const nameLeft = logo ? logoLeft + logoWidth + LOGO_GAP : logoLeft
  const width = nameLeft + nameWidth + PADDING + 1
  const rightWidth = width - leftWidth

  const title = `${label} ${name}`
  const { text: foreground, shadow } = textColors(color)
  const r = RADIUS
  const side = HEIGHT - 2 * r

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${escapeXml(title)}">` +
    `<title>${escapeXml(title)}</title>` +
    `<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>` +
    `<path fill="${LABEL_COLOR}" d="M${r} 0h${leftWidth - r}v${HEIGHT}H${r}a${r} ${r} 0 0 1-${r}-${r}v-${side}a${r} ${r} 0 0 1 ${r}-${r}z"/>` +
    `<path fill="${color}" d="M${leftWidth} 0h${rightWidth - r}a${r} ${r} 0 0 1 ${r} ${r}v${side}a${r} ${r} 0 0 1-${r} ${r}H${leftWidth}z"/>` +
    `<rect width="${width}" height="${HEIGHT}" rx="${r}" fill="url(#s)"/>` +
    `<g text-anchor="middle" font-family="${FONT_FAMILY}" text-rendering="geometricPrecision" font-size="110">` +
    renderText(label, PADDING + 1, labelWidth, '#fff', '#010101') +
    renderText(name, nameLeft, nameWidth, foreground, shadow) +
    `</g>` +
    // currentColor in a logo is the colour of the text beside it
    (logo
      ? `<svg x="${logoLeft}" y="${(HEIGHT - LOGO_HEIGHT) / 2}" width="${logoWidth}" height="${LOGO_HEIGHT}" viewBox="${logo.viewBox}" color="${foreground}"${logo.attributes}>${logo.body}</svg>`
      : '') +
    `</svg>`

  return { svg, width, height: HEIGHT, title }
}
