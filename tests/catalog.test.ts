import { describe, expect, test } from 'bun:test'
import path from 'node:path'
import { loadCatalog, parseCatalog } from '../src/catalog.ts'

const LOGO = '<svg viewBox="0 0 24 24"><path d="M0 0h24v24z"/></svg>'

const catalog = (services: string, labels = '  - { id: by, text: Coded By }') =>
  `labels:\n${labels}\nservices:\n${services}\n`

const service = (lines: string[] = []) =>
  [
    '  - id: claude',
    '    name: Claude',
    '    vendor: Anthropic',
    "    color: '#D97757'",
    ...lines,
  ].join('\n')

describe('parseCatalog', () => {
  test('reads labels, and services with their logo and models', () => {
    const { labels, services } = parseCatalog(
      catalog(
        service([
          `    logo: '${LOGO}'`,
          '    models:',
          '      - { id: claude-opus-5-5, name: Claude Opus 5.5 }',
        ]),
      ),
    )
    expect(labels).toEqual([{ id: 'by', text: 'Coded By' }])
    expect(services).toHaveLength(1)
    expect(services[0]).toMatchObject({
      id: 'claude',
      name: 'Claude',
      vendor: 'Anthropic',
      color: '#D97757',
      logo: { viewBox: '0 0 24 24', body: '<path d="M0 0h24v24z"/>' },
      models: [{ id: 'claude-opus-5-5', name: 'Claude Opus 5.5' }],
    })
  })

  test('needs neither a logo nor models', () => {
    const { services } = parseCatalog(catalog(service()))
    expect(services[0]?.logo).toBeUndefined()
    expect(services[0]?.models).toEqual([])
  })

  test('lets two services have a model of the same id', () => {
    const models = ['    models:', '      - { id: large, name: Large }']
    const other = service(models).replace('id: claude', 'id: other')
    expect(parseCatalog(catalog(`${service(models)}\n${other}`)).services).toHaveLength(2)
  })

  test.each([
    [
      'a repeated label',
      catalog(service(), '  - { id: by, text: A }\n  - { id: by, text: B }'),
      'label id is repeated',
    ],
    ['a repeated service', catalog(`${service()}\n${service()}`), 'service id is repeated'],
    [
      'a repeated model',
      catalog(service(['    models:', '      - { id: a, name: A }', '      - { id: a, name: B }'])),
      'model id is repeated',
    ],
    [
      'an id that is no file name',
      catalog(service().replace('id: claude', 'id: Claude/4')),
      'lowercase letters',
    ],
    ['a colour by name', catalog(service().replace("'#D97757'", 'orange')), '#RRGGBB'],
    ['a short colour', catalog(service().replace('#D97757', '#D97')), '#RRGGBB'],
    [
      'a name of two lines',
      catalog(service().replace('name: Claude', 'name: "Claude\\nOpus"')),
      'one line',
    ],
    ['a key it does not know', catalog(service(['    colour: red'])), 'colour'],
    ['a logo that is no SVG', catalog(service(['    logo: claude.svg'])), 'one <svg'],
    [
      'a logo with a script',
      catalog(service(['    logo: \'<svg viewBox="0 0 1 1"><script/></svg>\''])),
      '<script> is not allowed',
    ],
    ['no services', 'labels:\n  - { id: by, text: Coded By }\nservices: []\n', 'services'],
    ['no labels', catalog(service(), '  []'), 'labels'],
  ])('refuses %s', (_, yaml, message) => {
    expect(() => parseCatalog(yaml)).toThrow(message)
  })

  test('says where a mistake is', () => {
    expect(() => parseCatalog(catalog(service().replace("'#D97757'", 'orange')))).toThrow(
      'services[0].color',
    )
  })
})

describe('badges.yaml', () => {
  test('is valid', async () => {
    const { labels, services } = await loadCatalog(
      path.resolve(import.meta.dir, '..', 'badges.yaml'),
    )
    expect(labels.map(label => label.text)).toEqual(['Coded By', 'Coded With'])
    expect(services.find(({ id }) => id === 'claude')).toMatchObject({
      name: 'Claude',
      vendor: 'Anthropic',
    })
    // a file is named by its service and model
    for (const { models } of services) {
      expect(new Set(models.map(model => model.id)).size).toBe(models.length)
    }
  })

  test('names the file in its errors', async () => {
    const file = path.resolve(import.meta.dir, 'missing.yaml')
    const error: unknown = await loadCatalog(file).catch((thrown: unknown) => thrown)
    expect(error).toBeInstanceOf(Error)
    expect(String(error)).toContain(file)
  })
})
