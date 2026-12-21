import { expect } from 'bun:test'

const TOKEN = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|([^<]+)/gy

/** Fails unless `xml` is one element whose tags are balanced and whose text is escaped. */
export function expectWellFormed(xml: string): void {
  const open: string[] = []
  let roots = 0
  let end = 0
  for (const match of xml.matchAll(TOKEN)) {
    end = match.index + match[0].length
    const [, closing, name = '', , selfClosing, text] = match
    if (text !== undefined) {
      expect(open.length).toBeGreaterThan(0)
      expect(text.replaceAll(/&(?:amp|lt|gt|quot|#39);/g, '')).not.toMatch(/[&>]/)
    } else if (closing) {
      expect(open.pop()).toBe(name)
    } else {
      if (open.length === 0) roots += 1
      if (!selfClosing) open.push(name)
    }
  }
  // the tokens covered all of it
  expect(end).toBe(xml.length)
  expect(open).toEqual([])
  expect(roots).toBe(1)
}
