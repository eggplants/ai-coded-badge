import { describe, expect, test } from 'bun:test'
import { renderBadge } from '../src/badge.ts'
import { parseLogo } from '../src/logo.ts'
import { expectWellFormed } from './xml.ts'

const logo = parseLogo(
  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M0 0h24v24H0z"></path></svg>',
)

describe('renderBadge', () => {
  // https://img.shields.io/badge/Coded%20By-Claude-D97757 is 63 + 47 wide
  test('has the size of the Shields.io badge that says the same', () => {
    const badge = renderBadge({ label: 'Coded By', name: 'Claude', color: '#D97757' })
    expect(badge).toMatchObject({ width: 110, height: 20, title: 'Coded By Claude' })
    expect(badge.svg).toStartWith(
      '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="20" viewBox="0 0 110 20" role="img" aria-label="Coded By Claude"><title>Coded By Claude</title>',
    )
    // the label ends and the name's part starts at 63
    expect(badge.svg).toContain('<path fill="#555" d="M3 0h60v20H3')
    expect(badge.svg).toContain('<path fill="#D97757" d="M63 0h44a')
    expect(badge.svg).toContain(
      'x="325" y="140" fill="#fff" transform="scale(.1)" textLength="530">Coded By</text>',
    )
    expect(badge.svg).toContain(
      'x="855" y="140" fill="#fff" transform="scale(.1)" textLength="370">Claude</text>',
    )
    expectWellFormed(badge.svg)
  })

  test('puts the logo before the name, in the colour of the text', () => {
    const badge = renderBadge({ label: 'Coded By', name: 'Claude', color: '#D97757', logo })
    // 14 of logo and 4 between it and the name
    expect(badge.width).toBe(128)
    expect(badge.svg).toContain(
      '<svg x="67" y="3" width="14" height="14" viewBox="0 0 24 24" color="#fff" fill="currentColor"><path d="M0 0h24v24H0z"/></svg></svg>',
    )
    expect(badge.svg).toContain('x="1035" y="140"')
    expectWellFormed(badge.svg)
  })

  test('keeps the proportions of a logo that is not square', () => {
    const wide = parseLogo('<svg viewBox="0 0 60 24"><rect width="60" height="24"/></svg>')
    const badge = renderBadge({ label: 'Coded By', name: 'Claude', color: '#D97757', logo: wide })
    expect(badge.svg).toContain('width="35" height="14" viewBox="0 0 60 24"')
    expect(badge.width).toBe(128 + 35 - 14)
  })

  test('writes dark text and logo on a light colour', () => {
    const badge = renderBadge({ label: 'Coded With', name: 'Light', color: '#FFE432', logo })
    expect(badge.svg).toContain('y="140" fill="#333"')
    expect(badge.svg).toContain('y="150" fill="#ccc"')
    expect(badge.svg).toContain('color="#333"')
    // the label stays white on grey
    expect(badge.svg).toContain(
      'fill="#fff" transform="scale(.1)" textLength="630">Coded With</text>',
    )
  })

  test('escapes what the texts contain', () => {
    const badge = renderBadge({ label: 'A & B', name: '<"Q">', color: '#000000' })
    expect(badge.title).toBe('A & B <"Q">')
    expect(badge.svg).toContain('aria-label="A &amp; B &lt;&quot;Q&quot;&gt;"')
    expect(badge.svg).toContain('>&lt;&quot;Q&quot;&gt;</text>')
    expectWellFormed(badge.svg)
  })

  test('measures text outside the table of widths', () => {
    const badge = renderBadge({ label: 'コード', name: 'モデル', color: '#000000' })
    expect(badge.width).toBeGreaterThan(40)
    expectWellFormed(badge.svg)
  })
})
