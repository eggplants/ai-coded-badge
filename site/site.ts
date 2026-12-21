// The top page's script: a click on a badge copies it in the chosen format,
// and the search field filters the badges. Bundled into _site/site.js.

const FORMATS = {
  markdown: {
    name: 'Markdown',
    // A bracket or backslash in the text would end it early
    write: (url: string, alt: string) =>
      `![${alt.replaceAll(/[\\[\]]/g, String.raw`\$&`)}](${url})`,
  },
  html: {
    name: 'HTML',
    write: (url: string, alt: string) =>
      `<img src="${url}" alt="${alt.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')}">`,
  },
  url: { name: 'URL', write: (url: string) => url },
}

const isFormat = (value: string | undefined): value is keyof typeof FORMATS =>
  value !== undefined && Object.hasOwn(FORMATS, value)

// ---- copy

const toast = document.querySelector<HTMLElement>('.toast')
let shown: HTMLElement | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let lastMessage = ''

function clear() {
  shown?.removeAttribute('data-copied')
  shown?.removeAttribute('data-failed')
  toast?.removeAttribute('data-shown')
  // Nothing stale is left for a screen reader to find later
  if (toast) toast.textContent = ''
}

function report(button: HTMLElement, ok: boolean, message: string) {
  clearTimeout(timer)
  clear()
  shown = button
  button.toggleAttribute(ok ? 'data-copied' : 'data-failed', true)
  // VoiceOver skips a message equal to the last one, even after the element was emptied
  const text = message === lastMessage ? `${message} ` : message
  lastMessage = text
  requestAnimationFrame(() => {
    if (!toast) return
    toast.textContent = text
    toast.toggleAttribute('data-shown', true)
  })
  timer = setTimeout(clear, 2500)
}

async function copy(button: HTMLButtonElement) {
  const url = new URL(button.dataset.path ?? '', document.documentElement.dataset.base).href
  const alt = button.querySelector('img')?.alt ?? ''
  const chosen = document.querySelector<HTMLInputElement>('input[name="format"]:checked')?.value
  const format = FORMATS[isFormat(chosen) ? chosen : 'markdown']
  try {
    // Missing outside https and localhost, and refused without permission: both end in the catch
    await navigator.clipboard.writeText(format.write(url, alt))
    report(button, true, `Copied ${format.name}: ${alt}`)
  } catch {
    report(button, false, `Could not copy: ${alt}`)
  }
}

// A badge is a link to its file until this runs; what copies is a button
for (const link of document.querySelectorAll<HTMLAnchorElement>('a.badge')) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = link.className
  button.dataset.path = link.getAttribute('href') ?? ''
  const action = document.createElement('span')
  action.className = 'visually-hidden'
  action.textContent = 'Copy '
  button.append(action, ...link.childNodes)
  link.replaceWith(button)
}

document.addEventListener('click', event => {
  const button = event.target instanceof Element ? event.target.closest('button.badge') : null
  if (button instanceof HTMLButtonElement) void copy(button)
})

// ---- filter

const filter = document.querySelector<HTMLInputElement>('#filter')
const empty = document.querySelector<HTMLElement>('.empty')

function applyFilter() {
  const terms = (filter?.value ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  let matches = 0
  for (const service of document.querySelectorAll<HTMLElement>('.service')) {
    let any = false
    for (const row of service.querySelectorAll<HTMLElement>('li')) {
      const match = terms.every(term => row.dataset.search?.includes(term))
      row.hidden = !match
      any ||= match
      if (match) matches += 1
    }
    service.hidden = !any
  }
  for (const group of document.querySelectorAll<HTMLElement>('.group')) {
    group.hidden = !group.querySelector('.service:not([hidden])')
  }
  if (empty) empty.hidden = matches > 0
}

filter?.addEventListener('input', applyFilter)
// The browser may have restored what was typed before a reload
if (filter?.value) applyFilter()
