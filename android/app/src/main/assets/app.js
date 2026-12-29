import {
  $,
  $$,
  esc,
  icon,
  btn,
  row,
  toast,
  native,
  events,
  sheet,
  dismiss,
  segments,
  range,
  toggle,
  readingGestures,
  prefs,
  defaultPrefs,
  savePrefs,
  historyFor,
  remember,
  time,
  barColor,
} from './common.js'
import { reader } from './reader.js'
import {
  BUILT_IN_ACCENTS,
  UI_FONTS,
  UI_FONT_LABELS,
  HEADING_FONTS,
  LAUNCHER_ICONS,
  hexNormalize,
  bestTextOn,
  contrastRatio,
  isLightColor,
  deriveThemeFromBase,
  getAllThemes,
  getAllPalettes,
  resolveTheme,
  applyTheme,
  previewLogoSvg,
} from './themes.js'

const appName = document.title
const imprint = appName + ' Editions'
const editions = [
  { key: 'atlas', title: 'Night Atlas', ext: 'pdf', author: imprint },
  { key: 'moons', title: 'Paper Moons', ext: 'epub', author: imprint },
  { key: 'light', title: 'The Last Light', ext: 'txt', author: imprint },
].map((b) => ({ ...b, sample: true }))
let library = JSON.parse(localStorage.library || '[]')
let version,
  account = {},
  tab = 'Library',
  filter = 'All',
  search = null,
  syncing = false,
  sound = {},
  playingPage = false
let lastScroll = 0,
  canPinIcon = false,
  currentSheet = '',
  themeDraft = null,
  paletteDraft = null,
  accentDraft = '#9be6cf'
const files = new Set(),
  pending = new Set()
const audio = (b) => /^(mp3|m4a|m4b|ogg|opus|flac|wav|aac)$/.test(b.ext)
const available = (b) => b.sample || files.has(b.key + '.bin')
const visible = () => library.filter((b) => b.local || b.owner === owner())
const all = () => [...visible(), ...editions.filter((b) => prefs.samples && !historyFor(b.key).hidden)]
const find = (k) => [...library, ...editions].find((b) => b.key === k)
const store = () => (localStorage.library = JSON.stringify(library))
const byDate = (a, b) => (historyFor(b.key).last || b.added || 0) - (historyFor(a.key).last || a.added || 0)
const bytes = (n) => (n > 0 ? (n < 1e6 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB') : '')
function owner() {
  return account.user ? account.server + '|' + account.user.toLowerCase() : ''
}
const hasCustomIcon = () => !!(prefs.customIcon && files.has('custom_icon.png'))
const launcherDef = () => LAUNCHER_ICONS.find((x) => x.id === prefs.launcherIcon) || LAUNCHER_ICONS[0]
function iconPreviewMarkup(size = 36, cls = 'iconMini') {
  const shape = 'shape-' + (prefs.customIconShape || 'rounded')
  if (hasCustomIcon()) {
    const src = `data/custom_icon.png?v=${prefs.customIconVersion || 0}`
    return `<span class="${cls} ${shape}" style="background:${esc(prefs.customIconBg || '#122825')}"><img src="${src}" alt="" style="object-fit:${esc(prefs.customIconFit || 'cover')}"></span>`
  }
  return `<span class="${cls} ${shape}" style="background:${launcherDef().bg};border-color:transparent">${previewLogoSvg(launcherDef(), size)}</span>`
}
function brandMarkup() {
  if (hasCustomIcon() && prefs.customIconHeader) {
    const shape = 'shape-' + (prefs.customIconShape || 'rounded')
    const src = `data/custom_icon.png?v=${prefs.customIconVersion || 0}`
    return `<div class="brand"><img class="brandIcon ${shape}" src="${src}" alt="" style="object-fit:${esc(prefs.customIconFit || 'cover')};background:${esc(prefs.customIconBg || '#122825')}">${esc(appName)}</div>`
  }
  if (prefs.launcherIcon && prefs.launcherIcon !== 'default') {
    return `<div class="brand"><span class="brandBadge">${previewLogoSvg(launcherDef(), 32)}</span>${esc(appName)}</div>`
  }
  return `<div class="brand">${icon('logo', 30)}${esc(appName)}</div>`
}
const opts = ['Library', 'Saved', 'Server', 'Settings']
const QUICK_ACCENTS = [
  '#9be6cf',
  '#34d399',
  '#10b981',
  '#075f50',
  '#67e8f9',
  '#38bdf8',
  '#60a5fa',
  '#3b82f6',
  '#818cf8',
  '#a78bfa',
  '#c8b5ff',
  '#e879f9',
  '#f472b6',
  '#fb7185',
  '#f87171',
  '#ef4444',
  '#fb923c',
  '#ffbe96',
  '#fbbf24',
  '#facc15',
  '#a3e635',
  '#84cc16',
  '#e5e7eb',
  '#94a3b8',
]
function theme() {
  applyTheme(prefs)
  barColor()
}
function cover(b) {
  if (files.has(b.key + '.cover')) return `<span class="cover photo"><img src="data/${b.key}.cover" alt=""></span>`
  const name = b.sample ? b.key : 'basic tone' + (b.title.length % 5)
  return `<span class="cover ${name}"><span>${esc(b.title)}</span>${!b.sample ? icon(audio(b) ? 'headphones' : 'book', 34) : ''}<em>${b.sample ? esc(imprint.toUpperCase()) : b.ext.toUpperCase()}</em></span>`
}
function info(b) {
  const h = historyFor(b.key)
  const progress = Math.round(h.percent ?? b.progress ?? 0)
  return h.done
    ? 'Finished'
    : audio(b) && h.pos
      ? time(h.pos)
      : h.pages === 1
        ? '1 page'
        : progress
          ? progress + '%'
          : b.ext.toUpperCase()
}
function tile(b) {
  const h = historyFor(b.key)
  return `<article class="tile">
   <button class="open" data-do="open:${b.key}">${cover(b)}
   <span class="meta"><b>${esc(b.title)}</b><small>${h.fav ? icon('heart', 13, true) : ''}${!b.sample && available(b) ? icon('download', 13) : ''}${esc(info(b))}${prefs.grid ? '' : esc('   ·   ' + (b.author || 'On device'))}</small></span></button>
   ${btn('details:' + b.key, 'more', 'Options for ' + b.title, 'dots', 19)}
 </article>`
}
function hero(b) {
  const h = historyFor(b.key),
    resume = !!h.last,
    light = b.key === 'light'
  return `<button class="hero ${light ? 'scene' : ''}" data-do="open:${b.key}">
  <span class="intro"><span class="eyebrow">${icon(audio(b) ? 'headphones' : 'book', 16)}${resume ? 'Continue ' + (audio(b) ? 'listening' : 'reading') : b.sample ? 'Featured story' : 'Recently added'}</span>
  <strong>${esc(b.title)}</strong><span class="byline">${esc(b.author || b.ext.toUpperCase())}${resume ? '  ·  ' + info(b) : light ? '  ·  2 min' : ''}</span>
  <span class="pill">${resume ? 'Resume' : audio(b) ? 'Listen' : 'Read now'}${icon('arrow', 18)}</span></span>
  ${light ? '' : cover(b)}</button>`
}
function shelf() {
  let items = all().sort(byDate)
  const current =
    items.find((b) => historyFor(b.key).last) ||
    (visible().length ? items[0] : items.find((b) => b.key === 'light') || items[0])
  if (search !== null)
    items = items.filter((b) =>
      (b.title + ' ' + (b.author || '') + ' ' + b.ext).toLowerCase().includes(search.toLowerCase().trim()),
    )
  if (tab === 'Saved') items = items.filter((b) => historyFor(b.key).fav)
  if (filter === 'Books') items = items.filter((b) => !audio(b))
  if (filter === 'Audio') items = items.filter(audio)
  if (filter === 'Offline') items = items.filter(available)
  if (prefs.sort === 'Title') items.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }))
  if (prefs.sort === 'Author') items.sort((a, b) => (a.author || '').localeCompare(b.author || ''))
  if (prefs.sort === 'Format') items.sort((a, b) => a.ext.localeCompare(b.ext))
  const front = tab === 'Library' && search === null
  const controls =
    btn('sort', 'sort', 'Sort library') +
    btn('grid', prefs.grid ? 'list' : 'grid', prefs.grid ? 'List view' : 'Grid view')
  const notes = all()
    .flatMap((b) => (historyFor(b.key).marks || []).map((m) => ({ ...m, b })))
    .sort((a, b) => b.id - a.id)
  return `${front && current ? hero(current) : ''}
 <div class="line"><h2>${search !== null ? 'Results' : front ? 'My library' : 'Favorites'}</h2>${controls}</div>
 ${tab === 'Library' ? `<div class="filters">${['All', 'Books', 'Audio', 'Offline'].map((v) => `<button aria-pressed="${filter === v}" data-do="filter:${v}">${v === 'Audio' ? icon('headphones', 15) : v === 'Offline' ? icon('download', 15) : ''}${v}</button>`).join('')}</div>` : ''}
 <div class="shelf ${prefs.grid ? 'grid' : 'list'}">${items.map(tile).join('')}</div>
 ${items.length ? '' : `<div class="empty">${icon(tab === 'Saved' ? 'heart' : 'books', 32)}<p>${tab === 'Saved' ? 'Tap a book’s menu to save it here.' : search !== null ? 'No matches in your library.' : 'No ' + (filter === 'All' ? 'titles' : filter.toLowerCase() + ' titles') + ' yet.'}</p>${tab === 'Library' ? '<button class="primary" data-do="add">Add a title</button>' : ''}</div>`}
 ${front && !account.user && filter === 'All' ? `<div class="connect">${row('tab:Server', 'cloud', 'Connect to server', 'Bring your library to this phone')}</div>` : ''}
 ${tab === 'Saved' ? `<h2 class="space">Bookmarks</h2>${notes.map((n) => row('jump:' + n.b.key + ':' + n.id, 'bookmark', n.b.title, n.label + (n.note ? '  ·  ' + n.note : ''))).join('') || '<p class="hint">Save a place in any book or audiobook.</p>'}` : ''}`
}
function server() {
  const count = visible().filter((b) => b.owner).length
  return `<div class="serverPic">${icon('cloud', 42)}</div>
 ${
   account.user
     ? `<h2>${esc(account.user)}</h2><p class="hint">${esc(account.server)}</p>
 <div class="panel">${row('sync', 'refresh', syncing ? 'Refreshing library…' : 'Refresh library', count + ' supported files') + row('offline', 'download', 'Offline titles', 'Available without a connection') + toggle('pref:autoSync', 'Refresh on launch', prefs.autoSync)}</div>
 <p class="hint">Read or listen online. Tap the download button to keep a title offline.</p>
 <button class="secondary" data-do="logout">Sign out</button>`
     : `<h2>Connect your library</h2><p class="hint">Sign in to BookOrbit to read or listen online.</p>
 <form id="login"><label>Server address<input type="url" name="server" required value="${esc(account.server)}" placeholder="https://books.example.org" autocomplete="url"></label>
 <label>Username<input name="user" required autocomplete="username" autocapitalize="none" spellcheck="false"></label>
 <label>Password<input name="pass" required type="password" autocomplete="current-password"></label>
 <button class="primary wide">Sign in ${icon('arrow', 19)}</button><p id="loginError" role="alert"></p></form>`
 }
 <p class="hint" id="syncResult">${esc(account.user ? localStorage.status || '' : '')}</p>`
}
function settings() {
  const resolved = resolveTheme(prefs)
  const themes = getAllThemes(prefs)
  const palettes = getAllPalettes(prefs)
  const activePalette = prefs.palette ? palettes.find((p) => p.id === prefs.palette) : null
  const customCount = (prefs.customThemes || []).length
  const dots = `<span class="rowTail"><span class="miniDots"><b style="background:${resolved.bg}"></b><b style="background:${resolved.surface}"></b><b style="background:${resolved.fg}"></b><b style="background:${resolved.accent}"></b></span>${icon('right', 18)}</span>`
  const iconSub = hasCustomIcon()
    ? 'Custom image'
    : prefs.launcherIcon && prefs.launcherIcon !== 'default'
      ? launcherDef().name + ' style'
      : 'Default icon'
  const activeThemeEntry = themes.find((t) => t.id === prefs.theme)
  const lockedAccent =
    prefs.paletteAccentLocked !== false &&
    (!!activePalette || !!(activeThemeEntry && activeThemeEntry.custom && activeThemeEntry.useThemeAccent))
  const accentSelected = (name) => !lockedAccent && prefs.accent === name
  return `<h3>Appearance</h3><div class="panel">
 <div class="sectionHead"><label class="caption">Themes (${themes.length})</label><div>${customCount ? `<button class="textBtn" data-do="manageThemes">Manage</button> ` : ''}<button class="textBtn" data-do="customTheme">${icon('add', 14)}Custom</button></div></div>
 <div class="themes">${themes
   .map((t) => {
     const pressed = !activePalette && prefs.theme === t.id
     const dotAccent = t.accent || resolved.accent
     return `<button data-do="theme:${esc(t.id)}" aria-pressed="${pressed}"><i style="--t-bg:${t.bg};--t-fg:${t.fg};--t-line:${t.line};--t-accent:${dotAccent}">Aa</i><span>${esc(t.name)}</span></button>`
   })
   .join('')}</div>
 <div class="sectionHead"><label class="caption">Accent color</label><span class="caption">${esc(resolved.accent.toUpperCase())}</span></div>
 <div class="accents">${Object.entries(BUILT_IN_ACCENTS)
   .map(([name, pair]) => {
     const swatch = pair[resolved.light ? 1 : 0]
     const on = bestTextOn(swatch)
     const pressed = accentSelected(name)
     return `<button data-do="accent:${name}" aria-label="${name}" aria-pressed="${pressed}" style="--chip:${swatch};--chip-on:${on}"><i>${pressed ? icon('check', 16) : ''}</i></button>`
   })
   .join(
     '',
   )}<button class="rainbow" data-do="customAccent" aria-label="Custom accent color" aria-pressed="${accentSelected('Custom')}"><i>${accentSelected('Custom') ? icon('check', 16) : icon('add', 16)}</i></button></div>
 ${row('palettes', 'palette', 'Color palettes', activePalette ? activePalette.name : '12 presets & custom palettes', dots)}
 ${row('themeStyle', 'adjust', 'Custom theme options', `${UI_FONT_LABELS[prefs.uiFont] || 'DM Sans'} · ${prefs.corners} · ${prefs.cardStyle}`)}
 <button data-do="appIcon" class="row">${iconPreviewMarkup(34)}<span>App icon<small>${esc(iconSub)}</small></span>${icon('right', 18)}</button>
 ${range('ui', 'Interface size', prefs.ui, 90, 125, 5, '%')}</div>
 <h3>Reading</h3><div class="panel">
 <label class="caption">Reader orientation</label>
 ${segments('orientation', ['System', 'Portrait', 'Landscape'], prefs.orientation || 'System')}
 ${range('step', 'Zoom button step', prefs.step, 1, 25, 1, '%')}
 ${toggle('pref:awake', 'Keep screen on', prefs.awake)}
 ${readingGestures()}
 ${toggle('pref:edgeDim', 'Swipe to dim', prefs.edgeDim, 'Drag up or down along the left edge of a page')}
 ${toggle('pref:volume', 'Volume keys turn pages', prefs.volume)}
 ${toggle('pref:restore', 'Reopen last book', prefs.restore)}
 </div>
 <h3>Library</h3><div class="panel">
 ${toggle('pref:samples', 'Sample books', prefs.samples, 'Three built-in short reads')}
 ${row('offline', 'download', 'Offline titles', visible().filter(available).length + ' imported or downloaded')}
 ${row('credits', 'book', 'About ' + appName, 'Version ' + version + '  ·  Android')}</div>`
}
function paint(keep = false) {
  if (playingPage) return
  const main = $('main'),
    y = keep ? main.scrollTop : 0
  const top = tab === 'Library' ? brandMarkup() : `<h1>${tab}</h1>`
  const actions =
    tab === 'Library' ? btn('search', 'search', 'Search') + btn('add', 'add', 'Add books or audio', 'new') : ''
  main.innerHTML = `<div class="wrap">
 <header class="top">${search !== null ? `${btn('cancelsearch', 'back', 'Close search')}<input type="search" placeholder="Search books, authors, formats" aria-label="Search library" value="${esc(search)}" id="search">` : top + actions}</header>
 <div id="content">${tab === 'Settings' ? settings() : tab === 'Server' ? server() : shelf()}</div></div>`
  $('nav').innerHTML = opts
    .map(
      (t, i) =>
        `<button data-do="tab:${t}" aria-current="${t === tab ? 'page' : 'false'}">${icon(['books', 'bookmark', 'cloud', 'gear'][i], 23)}${t}</button>`,
    )
    .join('')
  main.scrollTop = y
}
async function sync() {
  if (syncing || !account.user) return
  syncing = true
  if (tab === 'Server') paint()
  try {
    const current = owner(),
      next = [],
      seen = new Set()
    for (let page = 0; ; page++) {
      const { items, total } = await native('list', { page })
      if (!Array.isArray(items)) throw Error('Unexpected library response.')
      if (owner() !== current) return
      for (const book of items) {
        for (const file of book.files || []) {
          const ext = (file.format || '').toLowerCase()
          if (!/^(mp3|m4b|m4a|ogg|opus|wav|flac|pdf|epub|kepub|txt|cbz|aac)$/.test(ext)) continue
          const old = library.find((b) => b.owner === current && b.id === file.id)
          const key = old?.key || 'orbit_' + crypto.randomUUID()
          const siblings = book.files.filter((f) => f.format === file.format)
          const part = siblings.length > 1 ? ' · ' + (siblings.indexOf(file) + 1) : ''
          next.push({
            key,
            title: (book.title || 'Title ' + book.id) + part,
            ext,
            id: file.id,
            book: book.id,
            author: (book.authors || []).join(', '),
            added: Date.parse(book.addedAt),
            size: file.sizeBytes,
            progress: book.readingProgress,
            cover: book.hasCover,
            owner: current,
          })
          seen.add(key)
        }
      }
      if (!items.length || (page + 1) * 60 >= total || items.length < 60) break
    }
    library = [...library.filter((b) => b.owner !== current || (!seen.has(b.key) && available(b))), ...next]
    store()
    localStorage.status = 'Updated ' + new Date().toLocaleString()
    if (!next.length) toast('No supported titles found.')
    else if (tab === 'Server') toast(next.length + ' files available')
    let nextIndex = 0
    const covers = async () => {
      while (nextIndex < next.length && current === owner()) {
        const b = next[nextIndex++]
        if (!b.cover || files.has(b.key + '.cover')) continue
        try {
          await native('cover', { key: b.key, id: b.book })
          files.add(b.key + '.cover')
        } catch {}
      }
    }
    await Promise.all([covers(), covers()])
  } catch (e) {
    localStorage.status = e.message
    toast(e.message)
  } finally {
    syncing = false
    if (!search) paint(true)
  }
}
function downloadButton(b) {
  if (!b.owner) return ''
  const saved = available(b),
    busy = pending.has(b.key)
  const label = saved ? 'Saved offline' : busy ? 'Downloading' : 'Download for offline use'
  return `<button class="icon offlineAction" data-do="download:${b.key}" aria-label="${label}" ${saved || busy ? 'disabled' : ''}>${icon(saved ? 'check' : busy ? 'refresh' : 'download')}</button>`
}
function updateDownload(b) {
  const button = $('.offlineAction')
  if (button?.dataset.do === 'download:' + b.key) button.outerHTML = downloadButton(b)
}
async function getFile(b) {
  if (!b?.owner || available(b) || pending.has(b.key)) return
  toast('Downloading ' + b.title)
  pending.add(b.key)
  updateDownload(b)
  try {
    await native('download', { key: b.key, id: b.id })
    files.add(b.key + '.bin')
    toast('Saved offline')
  } finally {
    pending.delete(b.key)
    updateDownload(b)
    paint(true)
  }
}
function details(b) {
  const h = historyFor(b.key)
  sheet(
    'Title details',
    `<div class="detail">${cover(b)}<div><h2>${esc(b.title)}</h2><p>${esc(b.author || 'On device')}</p><small>${b.ext.toUpperCase()}  ${bytes(b.size)}</small></div></div>
 ${row('open:' + b.key, audio(b) ? 'headphones' : 'book', audio(b) ? 'Listen' : 'Read', info(b))}
 ${row('favorite:' + b.key, 'heart', h.fav ? 'Remove from favorites' : 'Add to favorites')}
 ${row('done:' + b.key, 'check', h.done ? 'Mark unfinished' : 'Mark finished')}
 ${!available(b) ? row('download:' + b.key, 'download', 'Download for offline use') : row('remove:' + b.key, 'trash', b.sample ? 'Hide this edition' : b.owner ? 'Remove download' : 'Remove from ' + appName)}`,
  )
}
let loadingKey = ''
async function openBook(b, mark) {
  if (!b || loadingKey) return
  loadingKey = b.key
  dismiss()
  try {
    const online = !!b.owner && !available(b)
    const h = historyFor(b.key)
    if (!h.last && online && b.progress > 0) {
      try {
        const p = await native('progress', { id: b.id })
        if (p.pageNumber > 0) remember(b.key, { page: p.pageNumber - 1 })
        if (p.positionSeconds > 0) remember(b.key, { pos: p.positionSeconds * 1000 })
      } catch {}
    }
    remember(b.key, { last: Date.now() })
    if (audio(b)) return await showAudio(b, mark)
    lastScroll = $('main').scrollTop
    localStorage.last = b.key
    await reader.open(
      {
        ...b,
        get online() {
          return !!b.owner && !available(b)
        },
      },
      mark,
      () => {
        paint()
        $('main').scrollTop = lastScroll
      },
      () => downloadButton(b),
    )
  } finally {
    loadingKey = ''
  }
}
function addMark(b, mark) {
  const h = historyFor(b.key),
    marks = h.marks || []
  marks.push({ ...mark, id: Date.now() })
  remember(b.key, { marks })
  toast('Bookmark saved')
}
let playing,
  dragging = false
async function audioCmd(action, value = 0) {
  await native('audio', { action, value })
}
async function showAudio(b, mark) {
  playing = b
  if (sound.key !== b.key || sound.error) {
    await native('audio', {
      action: 'open',
      remote: b.owner && !available(b) ? { book: b.book, id: b.id, ext: b.ext, size: b.size } : undefined,
      key: b.key,
      title: b.title,
      author: b.author,
      bookmark: !!mark,
      value: mark?.pos ?? historyFor(b.key).pos ?? 0,
      speed: prefs.speed || 1,
    })
    sound = { key: b.key, pos: historyFor(b.key).pos || 0 }
  } else if (mark) await audioCmd('seek', mark.pos)
  playingPage = true
  $('#home').hidden = true
  $('#reader').hidden = false
  $('#reader').innerHTML = `<div class="audio">
 <header>${btn('audioClose', 'down', 'Minimize player')}<b>Now playing</b>${downloadButton(b)}${btn('audioMark', 'bookmark', 'Bookmark position')}</header>
 <div class="disc">${cover(b)}</div><h2>${esc(b.title)}</h2><p>${esc(b.author)}</p>
 <input type="range" id="seek" min="0" value="0" aria-label="Playback position"><div class="times"><span id="pos"></span><span id="duration"></span></div>
 <div class="transport"><button data-do="rewind" aria-label="Back 15 seconds">${icon('rotate', 27)}15</button><button class="bigplay" data-do="playPause" aria-label="Play or pause"></button><button data-do="forward" aria-label="Forward 30 seconds">${icon('rotate', 27)}30</button></div>
 <div class="transport"><button data-do="speed" id="speed">1×</button><button data-do="audioNotes">${icon('list')}Marks</button><button data-do="sleep" id="sleep">${icon('timer')}Sleep</button></div></div>`
  $('#seek').oninput = (e) => {
    dragging = true
    $('#pos').textContent = time(+e.target.value)
  }
  $('#seek').onchange = (e) => {
    dragging = false
    audioCmd('seek', +e.target.value)
  }
  $('#seek').onpointercancel = () => (dragging = false)
  refreshAudio()
}
function leaveAudio() {
  playingPage = false
  $('#reader').hidden = true
  $('#reader').replaceChildren()
  $('#home').hidden = false
  paint(true)
  refreshAudio()
}
function refreshAudio() {
  const b = visible().find((item) => item.key === sound.key && !sound.error)
  $('#mini').hidden = !b
  if (!b) return
  if (playingPage) {
    if (!dragging) {
      $('#seek').max = sound.duration || 1
      $('#seek').value = sound.pos || 0
      $('#pos').textContent = time(sound.pos)
    }
    $('#duration').textContent = time(sound.duration)
    $('.bigplay').innerHTML = icon(sound.playing ? 'pause' : 'play', 31)
    $('#speed').textContent = (sound.speed || 1) + '×'
    $('#sleep').innerHTML = icon('timer') + (sound.timer ? time(sound.timer) : 'Sleep')
  }
  $('#mini').innerHTML =
    `<button data-do="open:${b.key}">${icon('headphones')}<b>${esc(b.title)}</b></button>${btn('playPause', sound.playing ? 'pause' : 'play', sound.playing ? 'Pause' : 'Play')}${btn('stop', 'close', 'Stop')}`
}
async function poll() {
  try {
    const s = await native('player')
    if (s.error && !sound.error) toast(s.error)
    if (s.key !== sound.key || s.key) {
      sound = s
      if (s.key && s.duration) remember(s.key, { pos: s.pos, percent: (s.pos / s.duration) * 100 })
      refreshAudio()
    }
  } finally {
    setTimeout(poll, playingPage ? 450 : 1200)
  }
}
function closeSheet() {
  currentSheet = ''
  dismiss()
}
function colorRowMarkup(prefix, key, labelText, value, extra = '') {
  const hex = hexNormalize(value, '#101416')
  return `<div class="colorRow">
    <label for="${prefix}_${key}">${labelText}${extra}</label>
    <input id="${prefix}_${key}" type="color" class="colorPick" data-studio-color="${prefix}:${key}" value="${hex}">
    <input type="text" class="hexInput" aria-label="${esc(labelText)} hex" data-studio-hex="${prefix}:${key}" value="${hex}" maxlength="7" spellcheck="false">
  </div>`
}
function studioPreviewHtml(d, withPaper = false) {
  const on = bestTextOn(d.accent)
  const heroFg = isLightColor(d.heroA) ? '#131b1f' : '#ffffff'
  const vars = `--p-bg:${d.bg};--p-sheet:${d.sheet};--p-line:${d.line};--p-fg:${d.fg};--p-sub:${d.sub};--p-accent:${d.accent};--p-on:${on};--p-hero-a:${d.heroA};--p-hero-b:${d.heroB};--p-hero-fg:${heroFg};--p-paper-bg:${d.paperBg || d.bg};--p-paper-fg:${d.paperFg || d.fg}`
  return `<div class="studioPreview" id="studioPreview" style="${vars}">
    <div class="studioBar"><span class="studioTitle">${esc(appName)}</span><span class="studioBadge">Active</span></div>
    <div class="studioCard"><div><b>Sample card</b><small>Secondary caption text</small></div><span class="studioBadge">Read</span></div>
    <div class="studioHero"><span>Featured banner</span><span>Continue</span></div>
    ${withPaper ? `<div class="studioPaper">Reader preview: the lamp burned steady against the salt window.</div>` : ''}
  </div>`
}
function updateStudioPreview(prefix, d) {
  const box = $('#studioPreview')
  if (box) {
    box.style.setProperty('--p-bg', d.bg)
    box.style.setProperty('--p-sheet', d.sheet)
    box.style.setProperty('--p-line', d.line)
    box.style.setProperty('--p-fg', d.fg)
    box.style.setProperty('--p-sub', d.sub)
    box.style.setProperty('--p-accent', d.accent)
    box.style.setProperty('--p-on', bestTextOn(d.accent))
    box.style.setProperty('--p-hero-a', d.heroA)
    box.style.setProperty('--p-hero-b', d.heroB)
    box.style.setProperty('--p-hero-fg', isLightColor(d.heroA) ? '#131b1f' : '#ffffff')
    if (d.paperBg) box.style.setProperty('--p-paper-bg', d.paperBg)
    if (d.paperFg) box.style.setProperty('--p-paper-fg', d.paperFg)
  }
  const badge = $(`#${prefix}Contrast`)
  if (badge) {
    const ratio = contrastRatio(d.bg, d.fg)
    badge.textContent = ratio.toFixed(1) + ':1'
    badge.classList.toggle('warn', ratio < 4.5)
  }
  const pBadge = $(`#${prefix}PaperContrast`)
  if (pBadge && d.paperBg && d.paperFg) {
    const ratio = contrastRatio(d.paperBg, d.paperFg)
    pBadge.textContent = ratio.toFixed(1) + ':1'
    pBadge.classList.toggle('warn', ratio < 4.5)
  }
}
function bindStudioInputs(prefix, draft, onChange) {
  for (const el of $$(`[data-studio-color^="${prefix}:"]`)) {
    el.oninput = () => {
      const key = el.dataset.studioColor.split(':')[1]
      const hex = hexNormalize(el.value, draft[key])
      draft[key] = hex
      const hexEl = $(`[data-studio-hex="${prefix}:${key}"]`)
      if (hexEl) hexEl.value = hex
      onChange()
    }
  }
  for (const el of $$(`[data-studio-hex^="${prefix}:"]`)) {
    el.oninput = () => {
      const key = el.dataset.studioHex.split(':')[1]
      const v = el.value.trim()
      if (/^#?[0-9a-fA-F]{6}$/.test(v)) {
        const hex = hexNormalize(v, draft[key])
        draft[key] = hex
        const pickEl = $(`[data-studio-color="${prefix}:${key}"]`)
        if (pickEl) pickEl.value = hex
        onChange()
      }
    }
    el.onblur = () => {
      const key = el.dataset.studioHex.split(':')[1]
      el.value = hexNormalize(draft[key], '#101416')
    }
  }
}
function customThemeSheet(editId = '') {
  currentSheet = 'customTheme'
  const existing = editId ? (prefs.customThemes || []).find((t) => t.id === editId) : null
  const base = existing || resolveTheme(prefs)
  if (!themeDraft || themeDraft._editId !== editId) {
    themeDraft = {
      _editId: editId,
      id: existing ? existing.id : '',
      name: existing ? existing.name : '',
      bg: base.bg,
      sheet: base.sheet,
      surface: base.surface,
      line: base.line,
      fg: base.fg,
      sub: base.sub,
      heroA: base.heroA,
      heroB: base.heroB,
      accent: base.accent || resolveTheme(prefs).accent,
      useThemeAccent: existing ? !!existing.useThemeAccent : false,
    }
  }
  const d = themeDraft
  const ratio = contrastRatio(d.bg, d.fg)
  sheet(
    existing ? 'Edit custom theme' : 'Custom theme',
    `${studioPreviewHtml(d, false)}
    <form id="customThemeForm">
      <label>Theme name<input id="ctName" value="${esc(d.name)}" placeholder="e.g. Velvet Study" maxlength="32" autocomplete="off"></label>
      <div class="btnRow">
        <button type="button" class="secondary" data-do="ctAuto">Auto-balance</button>
        <button type="button" class="secondary" data-do="ctFromCurrent">Copy current</button>
      </div>
      ${colorRowMarkup('ct', 'bg', 'Background', d.bg)}
      ${colorRowMarkup('ct', 'sheet', 'Cards & sheets', d.sheet)}
      ${colorRowMarkup('ct', 'surface', 'Controls & inputs', d.surface)}
      ${colorRowMarkup('ct', 'line', 'Borders & dividers', d.line)}
      ${colorRowMarkup('ct', 'fg', 'Primary text', d.fg, `<span class="contrastTag ${ratio < 4.5 ? 'warn' : ''}" id="ctContrast">${ratio.toFixed(1)}:1</span>`)}
      ${colorRowMarkup('ct', 'sub', 'Secondary text', d.sub)}
      ${colorRowMarkup('ct', 'heroA', 'Banner gradient start', d.heroA)}
      ${colorRowMarkup('ct', 'heroB', 'Banner gradient end', d.heroB)}
      ${toggle('ctToggleAccent', 'Bind custom accent to theme', d.useThemeAccent, 'Overrides the accent picker when this theme is active')}
      ${d.useThemeAccent ? colorRowMarkup('ct', 'accent', 'Theme accent', d.accent) : ''}
      <div class="btnRow">
        <button type="submit" class="primary wide">${existing ? 'Save theme changes' : 'Save & apply theme'}</button>
        ${existing ? `<button type="button" class="secondary" data-do="deleteTheme:${esc(existing.id)}">Delete theme</button>` : ''}
      </div>
    </form>`,
  )
  $('#ctName').oninput = (e) => (themeDraft.name = e.target.value)
  bindStudioInputs('ct', themeDraft, () => updateStudioPreview('ct', themeDraft))
  $('#customThemeForm').onsubmit = (e) => {
    e.preventDefault()
    const list = prefs.customThemes || []
    const id = themeDraft.id || 'ct_' + Date.now()
    const name = (themeDraft.name || '').trim() || 'Custom ' + (list.length + 1)
    const entry = {
      id,
      name,
      bg: hexNormalize(themeDraft.bg),
      sheet: hexNormalize(themeDraft.sheet),
      surface: hexNormalize(themeDraft.surface),
      line: hexNormalize(themeDraft.line),
      fg: hexNormalize(themeDraft.fg),
      sub: hexNormalize(themeDraft.sub),
      heroA: hexNormalize(themeDraft.heroA),
      heroB: hexNormalize(themeDraft.heroB),
      accent: hexNormalize(themeDraft.accent, '#9be6cf'),
      useThemeAccent: !!themeDraft.useThemeAccent,
      light: isLightColor(themeDraft.bg),
    }
    const idx = list.findIndex((t) => t.id === id)
    if (idx >= 0) list[idx] = entry
    else list.push(entry)
    prefs.customThemes = list
    prefs.theme = id
    prefs.palette = ''
    prefs.paletteAccentLocked = !!entry.useThemeAccent
    savePrefs()
    theme()
    themeDraft = null
    closeSheet()
    paint(true)
    toast('Saved theme ' + name)
  }
}
function manageThemesSheet() {
  currentSheet = 'manageThemes'
  const custom = prefs.customThemes || []
  sheet(
    'Custom themes',
    `<div class="btnRow"><button class="primary wide" data-do="customTheme">${icon('add', 18)}Create custom theme</button></div>
    ${
      custom.length
        ? `<div class="paletteList">${custom
            .map((t) => {
              const active = !prefs.palette && prefs.theme === t.id
              return `<div class="paletteCard ${active ? 'active' : ''}">
                <button class="paletteMain" data-do="theme:${esc(t.id)}">
                  <b>${esc(t.name)}</b>
                  <span class="swatchStrip"><i style="background:${t.bg}"></i><i style="background:${t.sheet}"></i><i style="background:${t.surface}"></i><i style="background:${t.fg}"></i><i style="background:${t.accent || '#9be6cf'}"></i></span>
                </button>
                <div class="paletteActs">
                  ${btn('editTheme:' + t.id, 'note', 'Edit ' + t.name, '', 18)}
                  ${btn('dupTheme:' + t.id, 'copy', 'Duplicate ' + t.name, '', 18)}
                  ${btn('deleteTheme:' + t.id, 'trash', 'Delete ' + t.name, '', 18)}
                </div>
              </div>`
            })
            .join('')}</div>`
        : '<p>No custom themes yet. Build one with your own surfaces, text, and banner colors.</p>'
    }`,
  )
}
function palettesSheet() {
  currentSheet = 'palettes'
  const allPalettes = getAllPalettes(prefs)
  const custom = allPalettes.filter((p) => p.custom)
  const builtIn = allPalettes.filter((p) => !p.custom)
  const card = (p) => {
    const active = prefs.palette === p.id
    return `<div class="paletteCard ${active ? 'active' : ''}">
      <button class="paletteMain" data-do="applyPalette:${esc(p.id)}">
        <b>${esc(p.name)}</b>
        ${p.desc ? `<small>${esc(p.desc)}</small>` : ''}
        <span class="swatchStrip"><i style="background:${p.bg}"></i><i style="background:${p.sheet}"></i><i style="background:${p.heroA}"></i><i style="background:${p.fg}"></i><i style="background:${p.accent}"></i></span>
      </button>
      <div class="paletteActs">
        ${active ? icon('check', 18) : ''}
        ${p.custom ? btn('editPalette:' + p.id, 'note', 'Edit ' + p.name, '', 18) + btn('deletePalette:' + p.id, 'trash', 'Delete ' + p.name, '', 18) : btn('clonePalette:' + p.id, 'copy', 'Customize copy of ' + p.name, '', 18)}
      </div>
    </div>`
  }
  sheet(
    'Color palettes',
    `<div class="btnRow">
      <button class="primary" data-do="newPalette">${icon('add', 18)}New palette</button>
      <button class="secondary" data-do="saveCurrentPalette">Save current</button>
    </div>
    ${custom.length ? `<div class="caption">Your palettes</div><div class="paletteList">${custom.map(card).join('')}</div>` : ''}
    <div class="caption">Curated palettes</div>
    <div class="paletteList">${builtIn.map(card).join('')}</div>
    <div class="btnRow">
      <button class="secondary" data-do="importExportPalette">Import / Export JSON</button>
    </div>`,
  )
}
function customPaletteSheet(editId = '', seed = null) {
  currentSheet = 'customPalette'
  const existing = editId ? (prefs.customPalettes || []).find((p) => p.id === editId) : null
  const base = existing || seed || resolveTheme(prefs)
  if (!paletteDraft || paletteDraft._key !== (editId || (seed ? 'seed:' + seed.id : 'new'))) {
    paletteDraft = {
      _key: editId || (seed ? 'seed:' + seed.id : 'new'),
      id: existing ? existing.id : '',
      name: existing ? existing.name : seed ? seed.name + ' Copy' : '',
      bg: base.bg,
      sheet: base.sheet,
      surface: base.surface,
      line: base.line,
      fg: base.fg,
      sub: base.sub,
      accent: base.accent,
      heroA: base.heroA,
      heroB: base.heroB,
      paperBg: base.paperBg || base.bg,
      paperFg: base.paperFg || base.fg,
    }
  }
  const d = paletteDraft
  const ratio = contrastRatio(d.bg, d.fg)
  const pRatio = contrastRatio(d.paperBg, d.paperFg)
  sheet(
    existing ? 'Edit color palette' : 'Custom color palette',
    `${studioPreviewHtml(d, true)}
    <form id="customPaletteForm">
      <label>Palette name<input id="cpName" value="${esc(d.name)}" placeholder="e.g. Copper Dusk" maxlength="32" autocomplete="off"></label>
      <div class="btnRow">
        <button type="button" class="secondary" data-do="cpAuto">Auto-balance from background & accent</button>
      </div>
      ${colorRowMarkup('cp', 'bg', 'Background', d.bg)}
      ${colorRowMarkup('cp', 'sheet', 'Cards & sheets', d.sheet)}
      ${colorRowMarkup('cp', 'surface', 'Controls & inputs', d.surface)}
      ${colorRowMarkup('cp', 'line', 'Borders & dividers', d.line)}
      ${colorRowMarkup('cp', 'fg', 'Primary text', d.fg, `<span class="contrastTag ${ratio < 4.5 ? 'warn' : ''}" id="cpContrast">${ratio.toFixed(1)}:1</span>`)}
      ${colorRowMarkup('cp', 'sub', 'Secondary text', d.sub)}
      ${colorRowMarkup('cp', 'accent', 'Accent color', d.accent)}
      ${colorRowMarkup('cp', 'heroA', 'Banner start', d.heroA)}
      ${colorRowMarkup('cp', 'heroB', 'Banner end', d.heroB)}
      ${colorRowMarkup('cp', 'paperBg', 'Reader page background', d.paperBg)}
      ${colorRowMarkup('cp', 'paperFg', 'Reader page text', d.paperFg, `<span class="contrastTag ${pRatio < 4.5 ? 'warn' : ''}" id="cpPaperContrast">${pRatio.toFixed(1)}:1</span>`)}
      <div class="btnRow">
        <button type="submit" class="primary wide">${existing ? 'Save palette changes' : 'Save & apply palette'}</button>
        ${existing ? `<button type="button" class="secondary" data-do="deletePalette:${esc(existing.id)}">Delete palette</button>` : ''}
      </div>
    </form>`,
  )
  $('#cpName').oninput = (e) => (paletteDraft.name = e.target.value)
  bindStudioInputs('cp', paletteDraft, () => updateStudioPreview('cp', paletteDraft))
  $('#customPaletteForm').onsubmit = (e) => {
    e.preventDefault()
    const list = prefs.customPalettes || []
    const id = paletteDraft.id || 'cp_' + Date.now()
    const name = (paletteDraft.name || '').trim() || 'Palette ' + (list.length + 1)
    const entry = {
      id,
      name,
      bg: hexNormalize(paletteDraft.bg),
      sheet: hexNormalize(paletteDraft.sheet),
      surface: hexNormalize(paletteDraft.surface),
      line: hexNormalize(paletteDraft.line),
      fg: hexNormalize(paletteDraft.fg),
      sub: hexNormalize(paletteDraft.sub),
      accent: hexNormalize(paletteDraft.accent, '#9be6cf'),
      heroA: hexNormalize(paletteDraft.heroA),
      heroB: hexNormalize(paletteDraft.heroB),
      paperBg: hexNormalize(paletteDraft.paperBg),
      paperFg: hexNormalize(paletteDraft.paperFg),
      light: isLightColor(paletteDraft.bg),
    }
    const idx = list.findIndex((p) => p.id === id)
    if (idx >= 0) list[idx] = entry
    else list.push(entry)
    prefs.customPalettes = list
    prefs.palette = id
    prefs.paletteAccentLocked = true
    savePrefs()
    theme()
    paletteDraft = null
    closeSheet()
    paint(true)
    toast('Saved palette ' + name)
  }
}
function importExportPaletteSheet() {
  currentSheet = 'importExport'
  const resolved = resolveTheme(prefs)
  const payload = JSON.stringify(
    {
      name: resolved.name + ' Export',
      bg: resolved.bg,
      sheet: resolved.sheet,
      surface: resolved.surface,
      line: resolved.line,
      fg: resolved.fg,
      sub: resolved.sub,
      accent: resolved.accent,
      heroA: resolved.heroA,
      heroB: resolved.heroB,
      paperBg: resolved.paperBg,
      paperFg: resolved.paperFg,
    },
    null,
    2,
  )
  sheet(
    'Import or export palette',
    `<p>Copy this JSON to share or back up your active palette, or paste a palette JSON below to import it.</p>
    <form id="jsonPaletteForm">
      <textarea id="paletteJson" class="jsonBox" aria-label="Palette JSON">${esc(payload)}</textarea>
      <div class="btnRow">
        <button type="button" class="secondary" data-do="copyPaletteJson">Copy JSON</button>
        <button type="submit" class="primary">Import as custom palette</button>
      </div>
    </form>`,
  )
  $('#jsonPaletteForm').onsubmit = (e) => {
    e.preventDefault()
    try {
      const parsed = JSON.parse($('#paletteJson').value)
      if (!parsed || typeof parsed !== 'object' || !parsed.bg || !parsed.fg) {
        throw Error('Palette JSON needs at least bg and fg hex colors.')
      }
      const derived = deriveThemeFromBase(parsed.bg, parsed.accent || '#9be6cf')
      const list = prefs.customPalettes || []
      const id = 'cp_' + Date.now()
      const name =
        String(parsed.name || 'Imported Palette')
          .trim()
          .slice(0, 32) || 'Imported Palette'
      const entry = {
        id,
        name,
        bg: hexNormalize(parsed.bg, derived.bg),
        sheet: hexNormalize(parsed.sheet, derived.sheet),
        surface: hexNormalize(parsed.surface, derived.surface),
        line: hexNormalize(parsed.line, derived.line),
        fg: hexNormalize(parsed.fg, derived.fg),
        sub: hexNormalize(parsed.sub, derived.sub),
        accent: hexNormalize(parsed.accent, '#9be6cf'),
        heroA: hexNormalize(parsed.heroA, derived.heroA),
        heroB: hexNormalize(parsed.heroB, derived.heroB),
        paperBg: hexNormalize(parsed.paperBg, derived.paperBg),
        paperFg: hexNormalize(parsed.paperFg, derived.paperFg),
        light: isLightColor(hexNormalize(parsed.bg, derived.bg)),
      }
      list.push(entry)
      prefs.customPalettes = list
      prefs.palette = id
      prefs.paletteAccentLocked = true
      savePrefs()
      theme()
      closeSheet()
      paint(true)
      toast('Imported palette ' + name)
    } catch (err) {
      toast(err.message || 'Invalid palette JSON.')
    }
  }
}
function customAccentSheet() {
  currentSheet = 'customAccent'
  accentDraft = hexNormalize(prefs.customAccent || resolveTheme(prefs).accent, '#9be6cf')
  const on = bestTextOn(accentDraft)
  sheet(
    'Custom accent color',
    `<div class="studioPreview" id="accentPreview" style="--p-bg:var(--bg);--p-sheet:var(--sheet);--p-line:var(--line);--p-fg:var(--fg);--p-sub:var(--sub);--p-accent:${accentDraft};--p-on:${on}">
      <div class="studioBar"><span class="studioTitle">${esc(appName)}</span><span class="studioBadge" id="accentBadge">Sample pill</span></div>
      <div class="studioCard"><div><b>Accent preview</b><small id="accentHexLabel">${accentDraft.toUpperCase()}</small></div><span class="studioBadge">Apply</span></div>
    </div>
    <div class="colorRow">
      <label for="ca_color">Custom color</label>
      <input id="ca_color" type="color" class="colorPick" value="${accentDraft}">
      <input id="ca_hex" type="text" class="hexInput" aria-label="Custom accent hex" value="${accentDraft}" maxlength="7" spellcheck="false">
    </div>
    <div class="caption">Quick shades</div>
    <div class="quickSwatches">${QUICK_ACCENTS.map((c) => `<button data-do="pickQuickAccent:${c.slice(1)}" aria-label="${c}" aria-pressed="${c === accentDraft}" style="background:${c}"></button>`).join('')}</div>
    <button class="primary wide" data-do="applyCustomAccent">Use this accent color</button>`,
  )
  const sync = (hex) => {
    accentDraft = hexNormalize(hex, '#9be6cf')
    const box = $('#accentPreview')
    if (box) {
      box.style.setProperty('--p-accent', accentDraft)
      box.style.setProperty('--p-on', bestTextOn(accentDraft))
    }
    const lbl = $('#accentHexLabel')
    if (lbl) lbl.textContent = accentDraft.toUpperCase()
    const pick = $('#ca_color')
    if (pick && pick.value.toLowerCase() !== accentDraft) pick.value = accentDraft
    const inp = $('#ca_hex')
    if (inp && document.activeElement !== inp) inp.value = accentDraft
  }
  $('#ca_color').oninput = (e) => sync(e.target.value)
  $('#ca_hex').oninput = (e) => {
    if (/^#?[0-9a-fA-F]{6}$/.test(e.target.value.trim())) sync(e.target.value)
  }
  $('#ca_hex').onblur = (e) => (e.target.value = accentDraft)
}
function themeStyleSheet() {
  currentSheet = 'themeStyle'
  sheet(
    'Custom theme options',
    `<div class="caption">Interface font</div>
    <div class="fontChips">${Object.entries(UI_FONTS)
      .map(
        ([k, f]) =>
          `<button style="font-family:${f}" data-do="uiFont:${k}" aria-pressed="${prefs.uiFont === k}">${UI_FONT_LABELS[k]}</button>`,
      )
      .join('')}</div>
    <div class="caption">Heading font</div>
    <div class="fontChips">${Object.entries(HEADING_FONTS)
      .map(
        ([k, f]) =>
          `<button style="font-family:${f}" data-do="headingFont:${k}" aria-pressed="${prefs.headingFont === k}">${UI_FONT_LABELS[k]}</button>`,
      )
      .join('')}</div>
    <div class="caption">Corner roundness</div>
    ${segments('corners', ['Sharp', 'Balanced', 'Rounded'], prefs.corners || 'Balanced')}
    <div class="caption">Card & panel style</div>
    ${segments('cardStyle', ['Subtle', 'Outlined', 'Elevated', 'Flat'], prefs.cardStyle || 'Subtle')}
    <div class="caption">Layout density</div>
    ${segments('density', ['Compact', 'Comfortable', 'Spacious'], prefs.density || 'Comfortable')}
    ${toggle('pref:syncReaderTheme', 'Match reader page to app theme', prefs.syncReaderTheme, 'New books inherit your active theme or palette page colors')}
    <div class="btnRow"><button class="secondary wide" data-do="resetAppearance">Reset appearance to defaults</button></div>`,
  )
}
function appIconSheet() {
  currentSheet = 'appIcon'
  const custom = hasCustomIcon()
  const iconBg = hexNormalize(prefs.customIconBg || '#122825', '#122825')
  sheet(
    'App icon',
    `<div class="iconHero">
      ${iconPreviewMarkup(78, 'iconBig')}
      <div class="iconHeroMeta">
        <b>${esc(appName)}</b>
        <small>${custom ? 'Using your custom image' : 'Using ' + launcherDef().name + ' icon'}</small>
      </div>
    </div>
    <div class="btnRow">
      <button class="primary" data-do="pickIcon">${icon('image', 18)}${custom ? 'Change image' : 'Pick custom image'}</button>
      ${custom ? `<button class="secondary" data-do="clearCustomIcon">Remove image</button>` : prefs.launcherIcon !== 'default' ? `<button class="secondary" data-do="resetIcon">Keep default</button>` : ''}
    </div>
    ${
      custom
        ? `<div class="caption">Image framing</div>
        ${segments('iconFit', ['Fill', 'Fit'], prefs.customIconFit === 'contain' ? 'Fit' : 'Fill')}
        <div class="caption">In-app icon shape</div>
        ${segments('iconShape', ['Rounded', 'Circle', 'Square'], { rounded: 'Rounded', circle: 'Circle', square: 'Square' }[prefs.customIconShape || 'rounded'])}
        <div class="colorRow">
          <label for="iconBgPick">Backdrop color<small>Shown behind transparent or padded images</small></label>
          <input id="iconBgPick" type="color" class="colorPick" value="${iconBg}">
          <input id="iconBgHex" type="text" class="hexInput" aria-label="Icon backdrop hex" value="${iconBg}" maxlength="7" spellcheck="false">
        </div>
        ${toggle('pref:customIconHeader', 'Show custom icon in app header', prefs.customIconHeader)}
        ${canPinIcon ? `<div class="btnRow"><button class="primary wide" data-do="pinIcon">${icon('pin', 18)}Add custom icon to home screen</button></div>` : `<p class="hint">Your home screen launcher does not support pinned custom shortcuts. The custom image still applies inside the app.</p>`}`
        : ''
    }
    <div class="caption">Built-in app drawer icons</div>
    <div class="launcherGrid">${LAUNCHER_ICONS.map(
      (item) =>
        `<button data-do="launcherIcon:${item.id}" aria-pressed="${prefs.launcherIcon === item.id}">${previewLogoSvg(item, 48)}<span>${item.name}</span></button>`,
    ).join('')}</div>
    ${custom && prefs.launcherIcon !== 'default' ? `<div class="btnRow"><button class="secondary wide" data-do="resetIcon">Reset all to default icon</button></div>` : ''}
    <p class="hint">Pick any image from your phone for the in-app icon and pin it directly to your home screen, or choose a built-in style above to change the app drawer icon.</p>`,
  )
  if (custom) {
    const applyBg = (hex) => {
      prefs.customIconBg = hexNormalize(hex, '#122825')
      savePrefs()
      const big = $('.iconBig')
      if (big) big.style.background = prefs.customIconBg
      paint(true)
      native('updateIconAppearance', { fit: prefs.customIconFit, bg: prefs.customIconBg }).catch(() => {})
    }
    $('#iconBgPick').oninput = (e) => {
      $('#iconBgHex').value = hexNormalize(e.target.value, '#122825')
      applyBg(e.target.value)
    }
    $('#iconBgHex').oninput = (e) => {
      if (/^#?[0-9a-fA-F]{6}$/.test(e.target.value.trim())) {
        const hex = hexNormalize(e.target.value, '#122825')
        $('#iconBgPick').value = hex
        applyBg(hex)
      }
    }
    $('#iconBgHex').onblur = (e) => (e.target.value = hexNormalize(prefs.customIconBg, '#122825'))
  }
}
events.icon = (data) => {
  if (data && data.hasCustomIcon) {
    files.add('custom_icon.png')
    prefs.customIcon = true
    prefs.customIconVersion = data.v || Date.now()
    savePrefs()
    paint(true)
    if (currentSheet === 'appIcon') appIconSheet()
    toast('Custom icon selected')
  }
}
events.import = (b) => {
  files.add(b.key + '.bin')
  if (b.cover) files.add(b.key + '.cover')
  library.unshift({ ...b, added: Date.now() })
  store()
  tab = 'Library'
  search = null
  filter = 'All'
  paint()
  toast('Added ' + b.title)
}
events.notice = toast
events.bytes = (s) => {
  const [, n, t] = s.split(',')
  toast('Downloading  ·  ' + (+t > 0 ? Math.round((n / t) * 100) + '%' : bytes(+n)), 3500)
}
events.pause = () => reader.save()
events.turn = (dir) => {
  if (reader.book && $('#shade').hidden) reader.move(dir)
}
window.goBack = () => {
  if (!$('#shade').hidden) closeSheet()
  else if (playingPage) leaveAudio()
  else if (reader.book) reader.back()
  else if (search !== null) {
    search = null
    paint()
  } else if (tab !== 'Library' || filter !== 'All') {
    tab = 'Library'
    filter = 'All'
    paint()
  } else return false
  return true
}
async function action(command) {
  const [a, id, v] = command.split(':'),
    b = find(id)
  if (a === 'dismiss') {
    closeSheet()
    return
  }
  if (a === 'download') {
    closeSheet()
    return getFile(b)
  }
  if (reader.book) return reader.action(a, id, v)
  switch (a) {
    case 'tab':
      closeSheet()
      tab = id
      filter = 'All'
      search = null
      paint()
      break
    case 'search':
      search = ''
      paint()
      $('#search').focus()
      break
    case 'cancelsearch':
      search = null
      paint()
      break
    case 'filter':
      filter = id
      paint(true)
      break
    case 'grid':
      prefs.grid = !prefs.grid
      savePrefs()
      paint(true)
      break
    case 'sort':
      sheet(
        'Sort by',
        ['Recent', 'Title', 'Author', 'Format']
          .map((x) => row('order:' + x, 'sort', x, '', x === prefs.sort ? icon('check') : ''))
          .join(''),
      )
      break
    case 'order':
      prefs.sort = id
      savePrefs()
      closeSheet()
      paint(true)
      break
    case 'theme':
      prefs.theme = id
      prefs.palette = ''
      prefs.paletteAccentLocked = true
      savePrefs()
      theme()
      if (currentSheet === 'manageThemes') manageThemesSheet()
      paint(true)
      break
    case 'accent':
      prefs.accent = id
      prefs.paletteAccentLocked = false
      savePrefs()
      theme()
      paint(true)
      break
    case 'customAccent':
      customAccentSheet()
      break
    case 'pickQuickAccent': {
      const hex = hexNormalize('#' + id, '#9be6cf')
      accentDraft = hex
      const pick = $('#ca_color')
      const inp = $('#ca_hex')
      if (pick) pick.value = hex
      if (inp) inp.value = hex
      const box = $('#accentPreview')
      if (box) {
        box.style.setProperty('--p-accent', hex)
        box.style.setProperty('--p-on', bestTextOn(hex))
      }
      const lbl = $('#accentHexLabel')
      if (lbl) lbl.textContent = hex.toUpperCase()
      for (const sw of $$('.quickSwatches button'))
        sw.setAttribute('aria-pressed', sw.dataset.do === 'pickQuickAccent:' + id)
      break
    }
    case 'applyCustomAccent':
      prefs.accent = 'Custom'
      prefs.customAccent = hexNormalize(accentDraft, '#9be6cf')
      prefs.paletteAccentLocked = false
      savePrefs()
      theme()
      closeSheet()
      paint(true)
      toast('Custom accent applied')
      break
    case 'customTheme':
      themeDraft = null
      customThemeSheet('')
      break
    case 'editTheme':
      themeDraft = null
      customThemeSheet(id)
      break
    case 'dupTheme': {
      const src = (prefs.customThemes || []).find((t) => t.id === id)
      if (!src) break
      const copy = { ...src, id: 'ct_' + Date.now(), name: (src.name + ' Copy').slice(0, 32) }
      prefs.customThemes = [...(prefs.customThemes || []), copy]
      savePrefs()
      manageThemesSheet()
      paint(true)
      toast('Duplicated ' + src.name)
      break
    }
    case 'deleteTheme': {
      prefs.customThemes = (prefs.customThemes || []).filter((t) => t.id !== id)
      if (prefs.theme === id) prefs.theme = 'Ink'
      savePrefs()
      theme()
      themeDraft = null
      if (currentSheet === 'manageThemes') manageThemesSheet()
      else closeSheet()
      paint(true)
      toast('Theme deleted')
      break
    }
    case 'manageThemes':
      manageThemesSheet()
      break
    case 'ctAuto': {
      if (!themeDraft) break
      const derived = deriveThemeFromBase(themeDraft.bg, themeDraft.accent)
      Object.assign(themeDraft, derived)
      customThemeSheet(themeDraft._editId)
      break
    }
    case 'ctFromCurrent': {
      if (!themeDraft) break
      const cur = resolveTheme(prefs)
      Object.assign(themeDraft, {
        bg: cur.bg,
        sheet: cur.sheet,
        surface: cur.surface,
        line: cur.line,
        fg: cur.fg,
        sub: cur.sub,
        heroA: cur.heroA,
        heroB: cur.heroB,
        accent: cur.accent,
      })
      customThemeSheet(themeDraft._editId)
      break
    }
    case 'ctToggleAccent':
      if (!themeDraft) break
      themeDraft.useThemeAccent = !themeDraft.useThemeAccent
      customThemeSheet(themeDraft._editId)
      break
    case 'palettes':
      palettesSheet()
      break
    case 'applyPalette':
      prefs.palette = id
      prefs.paletteAccentLocked = true
      savePrefs()
      theme()
      palettesSheet()
      paint(true)
      break
    case 'newPalette':
      paletteDraft = null
      customPaletteSheet('')
      break
    case 'editPalette':
      paletteDraft = null
      customPaletteSheet(id)
      break
    case 'clonePalette': {
      const src = getAllPalettes(prefs).find((p) => p.id === id)
      paletteDraft = null
      customPaletteSheet('', src || null)
      break
    }
    case 'saveCurrentPalette': {
      const cur = resolveTheme(prefs)
      const list = prefs.customPalettes || []
      const pid = 'cp_' + Date.now()
      const name = (cur.name + ' Snapshot').slice(0, 32)
      list.push({
        id: pid,
        name,
        bg: cur.bg,
        sheet: cur.sheet,
        surface: cur.surface,
        line: cur.line,
        fg: cur.fg,
        sub: cur.sub,
        accent: cur.accent,
        heroA: cur.heroA,
        heroB: cur.heroB,
        paperBg: cur.paperBg,
        paperFg: cur.paperFg,
        light: cur.light,
      })
      prefs.customPalettes = list
      prefs.palette = pid
      prefs.paletteAccentLocked = true
      savePrefs()
      theme()
      palettesSheet()
      paint(true)
      toast('Saved palette ' + name)
      break
    }
    case 'deletePalette': {
      prefs.customPalettes = (prefs.customPalettes || []).filter((p) => p.id !== id)
      if (prefs.palette === id) prefs.palette = ''
      savePrefs()
      theme()
      paletteDraft = null
      if (currentSheet === 'palettes') palettesSheet()
      else closeSheet()
      paint(true)
      toast('Palette deleted')
      break
    }
    case 'cpAuto': {
      if (!paletteDraft) break
      const derived = deriveThemeFromBase(paletteDraft.bg, paletteDraft.accent)
      Object.assign(paletteDraft, derived)
      paletteDraft._key = paletteDraft.id || 'new'
      customPaletteSheet(paletteDraft.id || '', null)
      break
    }
    case 'importExportPalette':
      importExportPaletteSheet()
      break
    case 'copyPaletteJson': {
      const box = $('#paletteJson')
      if (!box) break
      try {
        await navigator.clipboard.writeText(box.value)
        toast('Palette JSON copied')
      } catch {
        box.select()
        document.execCommand('copy')
        toast('Palette JSON selected')
      }
      break
    }
    case 'themeStyle':
      themeStyleSheet()
      break
    case 'uiFont':
    case 'headingFont':
    case 'corners':
    case 'cardStyle':
    case 'density':
      prefs[a] = id
      savePrefs()
      theme()
      themeStyleSheet()
      paint(true)
      break
    case 'resetAppearance': {
      const keep = {
        customThemes: prefs.customThemes,
        customPalettes: prefs.customPalettes,
      }
      Object.assign(prefs, {
        theme: defaultPrefs.theme,
        accent: defaultPrefs.accent,
        customAccent: defaultPrefs.customAccent,
        palette: '',
        paletteAccentLocked: true,
        uiFont: defaultPrefs.uiFont,
        headingFont: defaultPrefs.headingFont,
        corners: defaultPrefs.corners,
        cardStyle: defaultPrefs.cardStyle,
        density: defaultPrefs.density,
        syncReaderTheme: defaultPrefs.syncReaderTheme,
        ui: defaultPrefs.ui,
        ...keep,
      })
      savePrefs()
      theme()
      themeStyleSheet()
      paint(true)
      toast('Appearance reset to defaults')
      break
    }
    case 'appIcon':
      appIconSheet()
      break
    case 'pickIcon':
      await native('pickIcon')
      break
    case 'iconFit':
      prefs.customIconFit = id === 'Fit' ? 'contain' : 'cover'
      savePrefs()
      appIconSheet()
      paint(true)
      native('updateIconAppearance', { fit: prefs.customIconFit, bg: prefs.customIconBg }).catch(() => {})
      break
    case 'iconShape':
      prefs.customIconShape = id.toLowerCase()
      savePrefs()
      appIconSheet()
      paint(true)
      break
    case 'pinIcon':
      await native('pinIcon', {
        fit: prefs.customIconFit || 'cover',
        bg: hexNormalize(prefs.customIconBg || '#122825', '#122825'),
      })
      toast('Confirm on your home screen to place the icon')
      break
    case 'clearCustomIcon':
      await native('clearIcon')
      files.delete('custom_icon.png')
      prefs.customIcon = false
      savePrefs()
      appIconSheet()
      paint(true)
      toast('Removed custom icon image')
      break
    case 'launcherIcon':
      prefs.launcherIcon = id
      savePrefs()
      await native('setLauncherIcon', { id })
      appIconSheet()
      paint(true)
      toast('App drawer icon updated. Launcher may take a moment to refresh.')
      break
    case 'resetIcon':
      await native('clearIcon')
      files.delete('custom_icon.png')
      prefs.customIcon = false
      prefs.launcherIcon = 'default'
      savePrefs()
      await native('setLauncherIcon', { id: 'default' })
      appIconSheet()
      paint(true)
      toast('Restored default BookArbiter icon')
      break
    case 'orientation':
      prefs.orientation = id
      savePrefs()
      paint(true)
      break
    case 'pref':
      prefs[id] = !prefs[id]
      if (id === 'samples' && prefs.samples) editions.forEach((e) => remember(e.key, { hidden: false }))
      savePrefs()
      if (currentSheet === 'themeStyle') themeStyleSheet()
      if (currentSheet === 'appIcon') appIconSheet()
      paint(true)
      break
    case 'credits':
      sheet(
        appName,
        `<div class="about">
        <p>Your reading preferences, notes and progress stay on this phone.</p>
        <p><a href="https://github.com/bookorbit/bookorbit">Powered by BookOrbit</a></p>
        <p>This is a modified version of BookOrbit and is not an official BookOrbit release. Modified December 29, 2026.</p>
        <p>Copyright (C) 2025-2026 neon. Additional copyright is held by the respective BookOrbit contributors.</p>
        <p>Licensed under the GNU Affero General Public License, version 3 only, with additional terms. This software is provided without warranty. You may redistribute and modify it under those terms.</p>
        <p><a href="https://github.com/Haxnstuff/BookArbiter">BookArbiter source code</a></p>
        <p>PDF.js (Apache 2.0), fflate (MIT), DM Sans, Newsreader, Literata and Atkinson Hyperlegible (SIL Open Font License).</p></div><button class="secondary" data-do="licenses">Open licenses</button>`,
      )
      break
    case 'licenses': {
      const licenses = await Promise.all(
        [
          'LICENSE',
          'zip-license.txt',
          'dm-sans-license.txt',
          'literata-license.txt',
          'newsreader-license.txt',
          'atkinson-hyperlegible-license.txt',
        ].map((n) => fetch('vendor/' + n).then((r) => r.text())),
      )
      sheet('Open source licenses', `<pre>${esc(licenses.join('\n\n'))}</pre>`)
      break
    }
    case 'add':
      sheet(
        'Add to library',
        row('pick', 'phone', 'From this phone', 'PDF, EPUB, CBZ, TXT, Markdown or audio') +
          row('tab:Server', 'cloud', account.user ? 'Server' : 'Connect to server', account.server),
      )
      break
    case 'pick':
      dismiss()
      await native('pick')
      break
    case 'open':
      await openBook(b)
      break
    case 'jump':
      await openBook(
        b,
        historyFor(id).marks.find((m) => m.id == v),
      )
      break
    case 'details':
      details(b)
      break
    case 'favorite':
    case 'done': {
      const prop = a === 'done' ? 'done' : 'fav'
      remember(id, { [prop]: !historyFor(id)[prop] })
      dismiss()
      paint(true)
      break
    }
    case 'remove':
      if (b.sample) {
        remember(id, { hidden: true })
        dismiss()
        paint(true)
        break
      }
      sheet(
        b.owner ? 'Remove download?' : 'Remove local copy?',
        `<p>${b.owner ? 'You can still open this title online.' : esc(b.title) + ' will be removed from ' + esc(appName) + '. The original file will stay where it is.'}</p><button class="primary wide" data-do="confirm:${id}">Remove</button>`,
      )
      break
    case 'confirm':
      if (sound.key === id) await audioCmd('stop')
      await native('remove', { key: id, local: !!b.local })
      files.delete(id + '.bin')
      if (b.local) {
        files.delete(id + '.cover')
        library = library.filter((x) => x.key !== id)
        store()
        localStorage.removeItem('book-' + id)
      }
      dismiss()
      paint(true)
      break
    case 'offline':
      tab = 'Library'
      filter = 'Offline'
      paint()
      break
    case 'sync':
      await sync()
      break
    case 'logout':
      if (syncing || pending.size) {
        toast('Wait for downloads to finish.')
        break
      }
      if (find(sound.key)?.owner) await audioCmd('stop')
      account = await native('logout')
      localStorage.status = ''
      paint()
      break
    case 'audioClose':
      leaveAudio()
      break
    case 'playPause':
      await audioCmd(sound.playing ? 'pause' : 'play')
      break
    case 'stop':
    case 'rewind':
    case 'forward':
      await audioCmd(a)
      break
    case 'audioMark':
      addMark(playing, { pos: sound.pos, label: time(sound.pos) })
      break
    case 'audioNotes':
      sheet(
        'Audio bookmarks',
        (historyFor(playing.key).marks || [])
          .map(
            (m) =>
              row('audioSeek:' + m.pos, 'bookmark', m.label) +
              btn('audioDelete:' + m.id, 'trash', 'Remove bookmark'),
          )
          .join('') || '<p>No bookmarks yet.</p>',
      )
      break
    case 'audioDelete':
      remember(playing.key, { marks: historyFor(playing.key).marks.filter((m) => m.id != id) })
      await action('audioNotes')
      break
    case 'audioSeek':
      dismiss()
      await audioCmd('seek', +id)
      break
    case 'speed':
      sheet('Playback speed', segments('rate', [0.5, 0.75, 1, 1.15, 1.25, 1.5, 1.75, 2], sound.speed))
      break
    case 'rate':
      dismiss()
      prefs.speed = +id
      savePrefs()
      await audioCmd('speed', +id)
      break
    case 'sleep':
      sheet(
        'Sleep timer',
        [10, 15, 30, 45, 60, 0].map((m) => row('timer:' + m, 'timer', m ? m + ' minutes' : 'Off')).join(''),
      )
      break
    case 'timer':
      dismiss()
      await audioCmd('sleep', id * 60000)
      break
  }
}
document.addEventListener('click', (e) => {
  if (e.target.id === 'shade') {
    closeSheet()
    return
  }
  const node = e.target.closest('[data-do]')
  if (node)
    action(node.dataset.do).catch((e) => {
      toast(e.message)
      console.error(e)
    })
})
document.addEventListener('input', (e) => {
  const t = e.target
  if (t.id === 'search') {
    search = t.value
    $('#content').innerHTML = shelf()
  }
  if (t.dataset.range) {
    t.previousElementSibling.querySelector('output').textContent = t.value + t.dataset.unit
    if (reader.book) reader.slider(t.dataset.range, +t.value)
    else {
      prefs[t.dataset.range] = +t.value
      savePrefs()
      theme()
    }
  }
})
document.addEventListener('submit', async (e) => {
  e.preventDefault()
  if (e.target.id !== 'login') return
  const form = e.target
  $('button', form).disabled = true
  try {
    account = await native('login', Object.fromEntries(new FormData(form)))
    tab = 'Library'
    paint()
    await sync()
  } catch (err) {
    $('#loginError', form).textContent = err.message
    $('button', form).disabled = false
  }
})
window.addEventListener('unhandledrejection', (e) => toast(e.reason?.message || 'Something went wrong.'))
async function start() {
  account = await native('init')
  version = account.version
  canPinIcon = !!account.canPinIcon
  account.files.forEach((f) => files.add(f))
  if (typeof account.launcherIcon === 'string' && account.launcherIcon) prefs.launcherIcon = account.launcherIcon
  if (typeof account.hasCustomIcon === 'boolean')
    prefs.customIcon = account.hasCustomIcon && files.has('custom_icon.png')
  theme()
  paint()
  poll()
  const b = all().find((b) => b.key === localStorage.last)
  if (prefs.restore && b && (available(b) || b.owner)) openBook(b)
  if (account.user && prefs.autoSync) sync()
}
start().catch((err) => {
  $('main').innerHTML =
    `<div class="wrap"><header class="top">${brandMarkup()}</header><h2>Unable to open the library</h2><p>${esc(err.message)}</p><button id="retry" class="primary">Try again</button></div>`
  $('#retry').onclick = () => location.reload()
})
