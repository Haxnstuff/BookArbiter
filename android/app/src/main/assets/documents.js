import { esc } from './common.js'

function unpack(buffer, accept) {
  let total = 0
  const entries = fflate.unzipSync(new Uint8Array(buffer), {
    filter: (f) => {
      if (!accept.test(f.name)) return false
      total += f.originalSize
      if (total > 256 * 1024 * 1024) throw Error('This archive is too large to open on this device.')
      return true
    },
  })
  return entries
}
const types = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', webp: 'webp', gif: 'gif', avif: 'avif' }
const url = (filename, contents) =>
  URL.createObjectURL(new Blob([contents], { type: 'image/' + types[filename.split('.').pop().toLowerCase()] }))
const xml = (data) => new DOMParser().parseFromString(fflate.strFromU8(data), 'application/xml')
const pick = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag))
const resolve = (folder, path) => {
  const value = new URL(path, 'https://local.invalid/' + folder)
  if (value.origin !== 'https://local.invalid') return ''
  return decodeURIComponent(value.pathname.slice(1))
}
function epub(buffer) {
  const files = unpack(buffer, /\.(xml|opf|html?|xhtml|png|jpg|jpeg|gif|webp|avif)$/i)
  const root = pick(xml(files['META-INF/container.xml']), 'rootfile')[0].getAttribute('full-path')
  const opf = xml(files[root]),
    manifest = {},
    urls = {}
  for (const item of pick(opf, 'item')) manifest[item.id] = resolve(root, item.getAttribute('href'))
  const chapters = pick(opf, 'itemref')
    .map((ref) => manifest[ref.getAttribute('idref')])
    .filter((x) => files[x])
  if (!chapters.length) throw Error('No readable chapters found.')
  // Translate a small set of book elements into new markup. Never run publisher HTML, styles or external links.
  const safe = new Set(
    'p div h1 h2 h3 h4 h5 h6 blockquote ul ol li br hr sup sub em i strong b pre small code figure figcaption section aside table tr td th'.split(
      ' ',
    ),
  )
  const pages = chapters.map((name, i) => {
    const source = fflate.strFromU8(files[name])
    let doc = new DOMParser().parseFromString(source, 'application/xhtml+xml')
    if (doc.querySelector('parsererror')) doc = new DOMParser().parseFromString(source, 'text/html')
    const body = pick(doc, 'body')[0] || doc.documentElement
    function clean(n) {
      if (n.nodeType === 3) return esc(n.textContent)
      if (n.nodeType !== 1) return ''
      const tag = n.localName.toLowerCase()
      if (
        ['script', 'style', 'iframe', 'object', 'noscript', 'form', 'video', 'audio', 'head', 'template'].includes(
          tag,
        )
      )
        return ''
      if (tag === 'img' || tag === 'image') {
        const key = resolve(
          name,
          n.getAttribute('src') || n.getAttribute('href') || n.getAttribute('xlink:href') || '',
        )
        if (!files[key] || !types[key.split('.').pop().toLowerCase()]) return ''
        urls[key] ??= url(key, files[key])
        return `<img alt="${esc(n.getAttribute('alt'))}" src="${urls[key]}">`
      }
      const inner = Array.from(n.childNodes).map(clean).join('')
      if (tag === 'a') {
        const page = chapters.indexOf(resolve(name, n.getAttribute('href') || ''))
        if (page >= 0) return `<button class="reference" data-do="to:${page}">${inner}</button>`
      }
      return safe.has(tag) ? `<${tag}>${inner}</${tag}>` : inner
    }
    return {
      label: (body.querySelector('h1,h2,h3')?.textContent || 'Section ' + (i + 1)).trim().slice(0, 85),
      html: clean(body),
      text: body.textContent,
    }
  })
  return {
    count: pages.length,
    pages,
    close() {
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u))
    },
  }
}
function textBook(buffer) {
  const text = new TextDecoder().decode(buffer).replace(/\r/g, '')
  const chunks = text.split(/\n\s*\n/),
    pages = []
  let html = '',
    words = ''
  for (const [i, block] of chunks.entries()) {
    const heading = (!i && block.length < 90) || /^#{1,3} /.test(block)
    const s = esc(block.replace(/^#{1,3} /, '')).replace(/\n/g, '<br>')
    html += heading ? `<h1>${s}</h1>` : `<p>${s}</p>`
    words += block + '\n'
    if (words.length > 32000) {
      pages.push({ html, text: words })
      html = ''
      words = ''
    }
  }
  if (words || !pages.length) pages.push({ html, text: words })
  return { pages, count: pages.length }
}
function comic(buffer) {
  const files = unpack(buffer, /\.(png|jpe?g|webp|avif|gif)$/i)
  const keys = Object.keys(files)
    .filter((k) => !k.startsWith('__MACOSX'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  if (!keys.length) throw Error('No comic pages found.')
  const urls = {}
  return {
    comic: true,
    count: keys.length,
    async page(n) {
      const name = keys[n]
      urls[name] ??= url(name, files[name])
      const img = new Image()
      img.src = urls[name]
      await img.decode()
      return img
    },
    close() {
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u))
    },
  }
}
export async function readDocument(b) {
  const src = b.sample ? b.key + '.' + b.ext : 'data/' + b.key + '.bin'
  const reply = await fetch(src)
  if (!reply.ok) throw Error('File unavailable. Download it again.')
  const buffer = await reply.arrayBuffer()
  switch (b.ext) {
    case 'pdf': {
      const engine = await import('./vendor/pdf.mjs')
      engine.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.mjs', location.href).href
      const load = engine.getDocument({
        data: buffer,
        isEvalSupported: false,
        cMapUrl: new URL('vendor/cmaps/', location.href).href,
        cMapPacked: true,
        standardFontDataUrl: new URL('vendor/standard_fonts/', location.href).href,
        wasmUrl: new URL('vendor/wasm/', location.href).href,
        useWorkerFetch: false,
      })
      const pdf = await load.promise
      let cache = new Map()
      return {
        pdf: true,
        count: pdf.numPages,
        page: (n) => pdf.getPage(n + 1),
        async words(n) {
          if (!cache.has(n)) {
            const page = await pdf.getPage(n + 1)
            const { items } = await page.getTextContent()
            let text = ''
            for (const t of items) if (t.str != null) text += t.str + (t.hasEOL ? '\n' : ' ')
            cache.set(n, text.trim())
          }
          return cache.get(n)
        },
        close: () => pdf.destroy(),
      }
    }
    case 'cbz':
      return comic(buffer)
    case 'epub':
    case 'kepub':
      return epub(buffer)
    default:
      return textBook(buffer)
  }
}
