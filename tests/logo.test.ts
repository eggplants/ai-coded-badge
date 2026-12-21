import { describe, expect, test } from 'bun:test'
import { parseLogo } from '../src/logo.ts'

const svg = (body: string, attributes = 'viewBox="0 0 24 24"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${body}</svg>`

describe('parseLogo', () => {
  test('keeps the viewBox, the presentation attributes and the shapes', () => {
    const logo = parseLogo(
      svg(
        '<path d="M0 0h24v24z"></path>',
        'viewBox="0,0 24  24" fill="currentColor" fill-rule="evenodd"',
      ),
    )
    expect(logo).toEqual({
      viewBox: '0 0 24 24',
      aspectRatio: 1,
      attributes: ' fill="currentColor" fill-rule="evenodd"',
      body: '<path d="M0 0h24v24z"/>',
    })
  })

  test('drops the size an icon set gives its root element', () => {
    const logo = parseLogo(
      svg('<circle cx="12" cy="12" r="6"/>', 'width="1em" height="1em" viewBox="0 0 48 24"'),
    )
    expect(logo.attributes).toBe('')
    expect(logo.aspectRatio).toBe(2)
  })

  test('keeps groups around the shapes they hold', () => {
    const body =
      '<g fill="#fff"><g transform="scale(2)"/><path d="M1 1"/></g><rect width="2" height="2"/>'
    expect(parseLogo(svg(body)).body).toBe(body)
    expect(parseLogo(svg('\n  <g>\n    <path d="M1 1"></path>\n  </g>\n')).body).toBe(
      '<g><path d="M1 1"/></g>',
    )
  })

  test.each([
    ['a script', svg('<script>alert(1)</script>'), '<script> is not allowed'],
    ['a title', svg('<title>Logo</title><path d="M0 0"/>'), '<title> is not allowed'],
    ['text', svg('<path d="M0 0"/>Logo'), 'only shape elements are allowed'],
    ['an image', svg('<image href="https://example.com/a.png"/>'), '<image> is not allowed'],
    ['a nested document', svg('<svg viewBox="0 0 1 1"/>'), '<svg> is not allowed'],
    ['an event handler', svg('<path d="M0 0" onclick="alert(1)"/>'), 'onclick is not allowed'],
    ['a link', svg('<path d="M0 0" href="#a"/>'), 'href is not allowed'],
    ['a style', svg('<path d="M0 0" style="fill:red"/>'), 'style is not allowed'],
    ['a reference', svg('<path d="M0 0" fill="url(#a)"/>'), 'refers to another resource'],
    ['an id on the root', svg('<path d="M0 0"/>', 'viewBox="0 0 1 1" id="a"'), 'id is not allowed'],
    ['a repeated attribute', svg('<path d="M0 0" d="M1 1"/>'), 'd is repeated'],
    ['an element left open', svg('<g><path d="M0 0"/>'), '<g> is not closed'],
    ['a stray closing tag', svg('<path d="M0 0"/></g>'), '</g> does not close'],
    ['crossed elements', svg('<g><path d="M0 0"></g></path>'), '</g> does not close'],
    ['no shape', svg('  '), 'at least one shape'],
    ['no viewBox', svg('<path d="M0 0"/>', 'width="24" height="24"'), 'viewBox of four numbers'],
    ['a viewBox of words', svg('<path d="M0 0"/>', 'viewBox="0 0 a b"'), 'viewBox of four numbers'],
    [
      'an empty viewBox',
      svg('<path d="M0 0"/>', 'viewBox="0 0 0 24"'),
      'positive width and height',
    ],
    ['two documents', `${svg('<path d="M0 0"/>')}<p>more</p>`, 'one <svg'],
    ['something else', '<p>not a logo</p>', 'one <svg'],
  ])('refuses %s', (_, source, message) => {
    expect(() => parseLogo(source)).toThrow(message)
  })
})
