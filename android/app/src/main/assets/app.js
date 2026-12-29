import {
  $,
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
  prefs,
  savePrefs,
  historyFor,
  remember,
  time,
  barColor,
} from './common.js'
import { reader } from './reader.js'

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
let lastScroll = 0
const files = new Set(),
  pending = new Map()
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
const brand = `<div class="brand">${icon('logo', 30)}${esc(appName)}</div>`
const opts = ['Library', 'Saved', 'Server', 'Settings']
const accents = {
  Mint: ['#9be6cf', '#075f50'],
  Sky: ['#a7ccff', '#235895'],
  Lilac: ['#c8b5ff', '#624197'],
  Rose: ['#ffb1bd', '#94364e'],
  Peach: ['#ffbe96', '#903e17'],
}
function theme() {
  const doc = document.documentElement
  doc.dataset.theme = prefs.theme
  doc.style.setProperty('--accent', accents[prefs.accent][['Cloud', 'Linen'].includes(prefs.theme) ? 1 : 0])
  doc.style.fontSize = prefs.ui + '%'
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
 <p class="hint">Opening a title saves a copy for offline use. Progress, notes and appearance stay on this device.</p>
 <button class="secondary" data-do="logout">Sign out</button>`
     : `<h2>Connect your library</h2><p class="hint">Use your BookOrbit account to read and listen offline.</p>
 <form id="login"><label>Server address<input type="url" name="server" required value="${esc(account.server)}" placeholder="https://books.example.org" autocomplete="url"></label>
 <label>Username<input name="user" required autocomplete="username" autocapitalize="none" spellcheck="false"></label>
 <label>Password<input name="pass" required type="password" autocomplete="current-password"></label>
 <button class="primary wide">Sign in ${icon('arrow', 19)}</button><p id="loginError" role="alert"></p></form>`
 }
 <p class="hint" id="syncResult">${esc(account.user ? localStorage.status || '' : '')}</p>`
}
function settings() {
  return `<h3>Appearance</h3><div class="panel">
 <div class="themes">${['Ink', 'OLED', 'Linen', 'Cloud'].map((t) => `<button data-do="theme:${t}" aria-pressed="${prefs.theme === t}"><i data-theme="${t}">Aa</i>${t}</button>`).join('')}</div>
 <label class="caption">Accent</label><div class="accents">${Object.entries(accents)
   .map(
     ([t, c]) =>
       `<button data-do="accent:${t}" aria-label="${t}" aria-pressed="${prefs.accent === t}" style="--chip:${c[0]}"><i>${prefs.accent === t ? icon('check') : ''}</i></button>`,
   )
   .join('')}</div>
 ${range('ui', 'Interface size', prefs.ui, 90, 125, 5, '%')}</div>
 <h3>Reading</h3><div class="panel">
 <label class="caption">Reader orientation</label>
 ${segments('orientation', ['System', 'Portrait', 'Landscape'], prefs.orientation || 'System')}
 ${range('step', 'Zoom button step', prefs.step, 1, 25, 1, '%')}
 ${toggle('pref:awake', 'Keep screen on', prefs.awake)}
 ${toggle('pref:taps', 'Tap edges to turn pages', prefs.taps)}
 ${toggle('pref:pinch', 'Pinch and double-tap zoom', prefs.pinch)}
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
  const top = tab === 'Library' ? brand : `<h1>${tab}</h1>`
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
async function getFile(b) {
  if (available(b)) return
  if (pending.has(b.key)) return pending.get(b.key)
  toast('Downloading ' + b.title)
  const task = native('download', { key: b.key, id: b.id })
    .then(() => files.add(b.key + '.bin'))
    .finally(() => pending.delete(b.key))
  pending.set(b.key, task)
  return task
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
    if (!available(b)) {
      await getFile(b)
      toast('Saved offline', 900)
    }
    const h = historyFor(b.key)
    if (!h.last && b.owner && b.progress > 0) {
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
    await reader.open(b, mark, () => {
      paint()
      $('main').scrollTop = lastScroll
    })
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
 <header>${btn('audioClose', 'down', 'Minimize player')}<b>Now playing</b>${btn('audioMark', 'bookmark', 'Bookmark position')}</header>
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
  if (!$('#shade').hidden) dismiss()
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
    dismiss()
    return
  }
  if (reader.book) return reader.action(a, id, v)
  switch (a) {
    case 'tab':
      dismiss()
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
      dismiss()
      paint(true)
      break
    case 'theme':
    case 'accent':
      prefs[a] = id
      savePrefs()
      theme()
      paint(true)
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
        'Remove local copy?',
        `<p>${esc(b.title)} will be removed from ${esc(appName)}. The original file will stay where it is.</p><button class="primary wide" data-do="confirm:${id}">Remove</button>`,
      )
      break
    case 'confirm':
      if (sound.key === id) await audioCmd('stop')
      await native('remove', { key: id })
      files.delete(id + '.bin')
      files.delete(id + '.cover')
      if (b.local) {
        library = library.filter((x) => x.key !== id)
        store()
        localStorage.removeItem('book-' + id)
      }
      dismiss()
      paint(true)
      break
    case 'download':
      dismiss()
      await getFile(b)
      toast('Saved offline')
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
    dismiss()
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
  account.files.forEach((f) => files.add(f))
  theme()
  paint()
  poll()
  const b = all().find((b) => b.key === localStorage.last)
  if (prefs.restore && b && available(b)) openBook(b)
  if (account.user && prefs.autoSync) sync()
}
start().catch((err) => {
  $('main').innerHTML =
    `<div class="wrap"><header class="top">${brand}</header><h2>Unable to open the library</h2><p>${esc(err.message)}</p><button id="retry" class="primary">Try again</button></div>`
  $('#retry').onclick = () => location.reload()
})
