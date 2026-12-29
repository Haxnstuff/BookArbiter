import { resolveTheme } from './themes.js'

const shapes = {
  logo: 'M2 5Q7 5 11 9V22Q7 18 2 18ZM13 9Q17 5 22 5V18Q17 18 13 22ZM11.8 7.3Q10 1 19 0Q17.9 5.4 11.8 7.3Z',
  palette: 'M12 3a9 9 0 0 0 0 18h1.5a2.5 2.5 0 0 0 0-5h-.5a2 2 0 0 1 0-4h3a5 5 0 0 0 5-5 4 4 0 0 0-4-4Z M7.5 11.5h.01M10.5 8h.01M14.5 8h.01M17 11h.01',
  image: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z M8.5 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z M21 15l-5-5-6 6-2-2-5 5',
  copy: 'M9 9h10v10H9ZM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  pin: 'M12 17v5M8 4h8l-1 6 3 3H6l3-3Z',
  books: 'M4 4v16m4-16v16m4-13v13m3-16 5 16',
  book: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  bookmark: 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z',
  heart: 'M12 21C9 18 2 14 2 8.5a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3C22 14 15 18 12 21Z',
  cloud: 'M6 18a4.5 4.5 0 1 1 .4-9A6.7 6.7 0 0 1 19 10a4 4 0 1 1-1 8Z',
  gear: 'M9 5V2.8h6V5l2 1.3 2-.8 2.7 4.6L20 11.5v2l1.7 1.2-2.7 4.4-2.3-.9-1.8 1V22H9v-2.6l-2-1.2-2.1.8-2.6-4.4L4 13v-2l-1.7-1.2L5 5.4l2 .9Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  search: 'M18.3 10.5a7.8 7.8 0 1 1-15.6 0 7.8 7.8 0 1 1 15.6 0M16 16l5.5 5.5',
  add: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  close: 'M5 5l14 14m0-14L5 19',
  play: 'M6 4l14 8-14 8Z',
  pause: 'M6 4h4v16H6ZM14 4h4v16h-4Z',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  down: 'M5 9l7 7 7-7',
  list: 'M4 5h.1M4 12h.1M4 19h.1M9 5h12M9 12h12M9 19h12',
  grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  sort: 'M3 5h13M3 11h9M3 17h5M18 10v11m-3-3 3 3 3-3',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  check: 'M4 12l5 5 11-11',
  phone: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M11 19h2',
  import: 'M3 7v13h18V7h-4M7 7H3m9-5v12m-4-4 4 4 4-4',
  download: 'M4 17v4h16v-4M12 3v13m-5-5 5 5 5-5',
  headphones: 'M3 16v-5a9 9 0 0 1 18 0v5M3 14h4v7H5q-2 0-2-2ZM21 14h-4v7h2q2 0 2-2Z',
  adjust: 'M3 7h5m4 0h9m-5 10h5M3 17h9M8 4h4v6H8ZM12 14h4v6h-4Z',
  refresh: 'M20 6v5h-5M4 18v-5h5M20 10a8 8 0 0 0-15-2m-1 6a8 8 0 0 0 15 2',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  moon: 'M21 15A9.3 9.3 0 0 1 9 3a9.3 9.3 0 1 0 12 12Z',
  zoom: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l5 5M6 10h8m-4-4v8',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  timer: 'M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 9v5l3 2M9 1h6',
  full: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  note: 'M4 20l4-1L21 6l-3-3L5 16Z M15 6l3 3',
  rotate: 'M4 9V4m0 5h5M4 9a8.4 8.4 0 1 1 .6 8',
  page: 'M6 2h8l5 5v15H6ZM14 2v6h5M9 13h7m-7 4h5',
}
export const $ = (q, el = document) => el.querySelector(q)
export const $$ = (q, el = document) => [...el.querySelectorAll(q)]
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[k],
  )
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n))
export function icon(name, size = 22, fill = false) {
  if (name === 'text') return '<span class="aa">Aa</span>'
  const solid = fill || ['logo', 'pause', 'play'].includes(name)
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${solid ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${name === 'logo' ? 0 : name === 'more' ? 3.3 : 1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[name]}"/></svg>`
}
export const btn = (cmd, id, label, cls = '', size = 22, fill = false) =>
  `<button type="button" class="icon ${cls}" data-do="${cmd}" aria-label="${esc(label)}">${icon(id, size, fill)}</button>`
export const row = (cmd, id, title, sub = '', tail = icon('right', 18)) =>
  `<button type="button" data-do="${cmd}" class="row">${icon(id)}<span>${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${tail}</button>`
export const defaultPrefs = {
  theme: 'Ink',
  accent: 'Mint',
  customAccent: '#9be6cf',
  palette: '',
  paletteAccentLocked: true,
  customThemes: [],
  customPalettes: [],
  uiFont: 'DM',
  headingFont: 'News',
  corners: 'Balanced',
  cardStyle: 'Subtle',
  density: 'Comfortable',
  syncReaderTheme: false,
  launcherIcon: 'default',
  customIcon: false,
  customIconFit: 'cover',
  customIconBg: '#122825',
  customIconShape: 'rounded',
  customIconHeader: true,
  customIconVersion: 0,
  grid: true,
  sort: 'Recent',
  samples: true,
  awake: true,
  volume: false,
  taps: true,
  doubleTapPages: true,
  restore: false,
  ui: 100,
  dim: 0,
  step: 5,
  pinch: true,
  edgeDim: false,
  autoSync: true,
}
export const prefs = { ...defaultPrefs, ...JSON.parse(localStorage.settings || '{}') }
export const savePrefs = () => (localStorage.settings = JSON.stringify(prefs))
export const historyFor = (k) => JSON.parse(localStorage.getItem('book-' + k) || '{}')
export function remember(k, changes) {
  const item = { ...historyFor(k), ...changes }
  localStorage.setItem('book-' + k, JSON.stringify(item))
  return item
}
export const time = (ms) => {
  let s = Math.floor((ms || 0) / 1000)
  return (
    (s >= 3600 ? Math.floor(s / 3600) + ':' : '') +
    String(Math.floor(s / 60) % 60).padStart(2, '0') +
    ':' +
    String(s % 60).padStart(2, '0')
  )
}
let counter = 0
const queue = new Map()
export const events = {}
export function native(method, data = {}) {
  return new Promise((resolve, reject) => {
    const id = ++counter
    queue.set('' + id, { resolve, reject })
    window.FolioAndroid.call(id, method, JSON.stringify(data))
  })
}
window.receive = (id, obj) => {
  if (events[id]) return events[id](obj)
  const q = queue.get(id)
  if (q) {
    queue.delete(id)
    if (obj.error) q.reject(new Error(obj.error))
    else q.resolve(obj.value)
  }
}
let timer
export function toast(msg, duration = 2900) {
  const t = $('#toast')
  t.textContent = msg
  t.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => (t.hidden = true), duration)
}
export function sheet(title, content, extra = '') {
  const node = $('#sheet')
  $('#shade').hidden = false
  node.className = extra
  node.innerHTML = `<header><h2>${esc(title)}</h2>${btn('dismiss', 'close', 'Close')}</header><div class="options">${content}</div>`
  node.setAttribute('aria-label', title)
  $('#reader').inert = $('#home').inert = true
}
export function dismiss() {
  $('#shade').hidden = true
  $('#sheet').replaceChildren()
  $('#home').inert = $('#reader').inert = false
}
export const toggle = (id, label, on, help = '') =>
  `<button type="button" role="switch" aria-checked="${!!on}" data-do="${id}" class="switch"><span>${label}${help ? `<small>${help}</small>` : ''}</span><i></i></button>`
export function readingGestures() {
  return [
    toggle('pref:taps', 'Single-tap edges to turn pages', prefs.taps),
    toggle(
      'pref:doubleTapPages',
      'Double-tap sides to turn pages',
      prefs.doubleTapPages,
      'Left goes back, right goes forward',
    ),
    toggle(
      'pref:pinch',
      'Pinch to zoom',
      prefs.pinch,
      prefs.doubleTapPages ? 'Or double-tap the center' : 'Or double-tap anywhere',
    ),
  ].join('')
}
export function segments(id, options, current) {
  return `<div class="segments">${options.map((v) => `<button type="button" data-do="${id}:${v}" aria-pressed="${v === current}">${v}</button>`).join('')}</div>`
}
export function range(id, name, value, min, max, step, suffix = '') {
  return `<label class="range"><span>${name}<output>${value}${suffix}</output></span><input type="range" aria-label="${name}" data-range="${id}" data-unit="${suffix}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`
}
export function barColor(reading = false, full = false) {
  const resolved = resolveTheme(prefs)
  native('window', {
    color: resolved.bg,
    light: resolved.light,
    awake: reading && prefs.awake,
    keys: reading && prefs.volume,
    full,
    orientation: reading ? prefs.orientation : 'System',
  })
}
