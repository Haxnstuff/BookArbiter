import {
  $,
  $$,
  esc,
  icon,
  btn,
  sheet,
  dismiss,
  row,
  range,
  segments,
  toggle,
  readingGestures,
  clamp,
  toast,
  historyFor,
  remember,
  prefs,
  savePrefs,
  barColor,
} from './common.js'
import { readDocument } from './documents.js'
import { BUILT_IN_PAPERS, resolveTheme, hexNormalize, contrastRatio } from './themes.js'

const doubleTapMs = 320
const colors = BUILT_IN_PAPERS
const faces = { Literata: 'Literata', Newsreader: 'News', Sans: 'DM', Atkinson: 'Atkinson', Mono: 'monospace' }
const initial = {
  page: 0,
  zoom: 100,
  fit: 'Width',
  rotation: 0,
  reflow: false,
  x: 0.5,
  y: 0,
  scroll: 0,
  font: 'Literata',
  size: 19,
  weight: 400,
  line: 1.7,
  spacing: 0,
  paragraph: 1,
  margin: 24,
  align: 'Left',
  paper: 'Night',
  customPaperBg: '#181c20',
  customPaperFg: '#e3e8e7',
  warm: 0,
  invert: false,
  trim: 0,
}
const round = (n) => Math.round(n * 10) / 10
const fmt = (n) => round(n) + '%'
const fraction = (n, d) => (d > 0 ? clamp(n / d, 0, 1) : 0)
const label = (name) => `<div class="caption">${name}</div>`
function fitSize(w, h, W, H, fit) {
  return 100 * (fit === 'Page' ? Math.min(W / w, H / h) : fit === 'Height' ? H / h : W / w)
}
function zoomControls() {
  return `<div class="zoomControl">${btn('minus', 'minus', 'Zoom out')}
 <input class="zoomRange" type="range" min="0" max="1000" step="1" aria-label="Slide to zoom">
 ${btn('plus', 'add', 'Zoom in')}
 <label class="number"><input class="zoomNumber" aria-label="Zoom percentage" type="text" inputmode="decimal" enterkeyhint="done" maxlength="6" spellcheck="false"><span>%</span></label></div>`
}
const logValue = (z) => Math.round((1000 * Math.log(z / 5)) / Math.log(200))
const zoomValue = (x) => Math.round(5 * Math.pow(200, x / 1000))
function measure(p1, p2) {
  return Math.hypot(p1.clientX - p2.clientX, p1.clientY - p2.clientY)
}
function pointer(e) {
  const [a, b] = e.touches.length ? e.touches : e.changedTouches,
    r = $('#viewport').getBoundingClientRect()
  return {
    distance: b ? measure(a, b) : 0,
    x: (b ? (a.clientX + b.clientX) / 2 : a.clientX) - r.left,
    y: (b ? (a.clientY + b.clientY) / 2 : a.clientY) - r.top,
  }
}
class Reader {
  get fixed() {
    return this.doc && (this.doc.comic || (this.doc.pdf && !this.p.reflow))
  }
  get unit() {
    return this.doc?.pdf || this.doc?.comic ? 'Page' : 'Section'
  }
  get position() {
    if (!this.book || !this.doc) return 0
    const n = this.p.page + (this.fixed ? 1 : this.p.scroll)
    return Math.min(100, (100 * n) / this.doc.count)
  }
  get title() {
    return this.doc.pages?.[this.p.page]?.label || this.unit + ' ' + (this.p.page + 1)
  }
  async open(b, mark, onExit, downloadButton) {
    this.onExit = onExit
    this.book = b
    this.full = false
    this.doc = null
    this.generation = 0
    this.root = $('#reader')
    this.root.hidden = false
    $('#home').hidden = true
    this.root.innerHTML = '<div class="loading">Opening…</div>'
    const saved = historyFor(b.key)
    const defaults = JSON.parse(localStorage.readingDefaults || '{}')
    this.p = {
      ...initial,
      ...(prefs.syncReaderTheme ? { paper: 'Theme' } : {}),
      ...defaults,
      ...(saved.style || {}),
      page: saved.page || 0,
      ...mark?.place,
    }
    try {
      const doc = await readDocument(b)
      if (this.book !== b) {
        doc.close?.()
        return
      }
      this.doc = doc
      if (doc.pages) {
        this.p.fit = 'Custom'
        this.p.reflow = false
      }
      this.p.page = clamp(this.p.page, 0, doc.count - 1)
      this.root.innerHTML = `<header class="readTop">${btn('exit', 'back', 'Library')}<button class="readTitle" data-do="contents"><b>${esc(b.title)}</b>${icon('down', 16)}</button>
    ${downloadButton()}${btn('find', 'search', 'Find in book')}${btn('mark', 'bookmark', 'Save bookmark')}${btn('full', 'full', 'Full screen')}</header>
    <div id="viewport"><div id="stage"></div><article id="prose"></article><div id="veil"></div></div>
    <div id="dock">
     <div class="turns">${btn('prev', 'left', 'Previous')}<button data-do="contents" id="page"></button>${btn('next', 'right', 'Next')}
     ${btn('zoom', 'zoom', 'Zoom and layout')}${btn('text', 'text', 'Typography')}${btn('light', 'sun', 'Dim and color')}</div>
     ${zoomControls()}
    </div>`
      this.area = $('#viewport')
      this.stage = $('#stage')
      this.text = $('#prose')
      this.area.addEventListener('touchstart', (e) => this.down(e), { passive: false })
      this.area.addEventListener('touchmove', (e) => this.drag(e), { passive: false })
      this.area.addEventListener('touchend', (e) => this.up(e))
      this.area.addEventListener('touchcancel', () => (this.touch = null))
      this.text.addEventListener('scroll', () => {
        if (!this.fixed && !this.layoutPending) {
          this.p.scroll = fraction(this.text.scrollTop, this.text.scrollHeight - this.text.clientHeight)
          this.defer()
        }
      })
      this.text.addEventListener('load', () => this.restoreText(), true)
      this.bindZoom()
      this.tint()
      barColor(true)
      await this.show()
      this.observer = new ResizeObserver(() => this.resize())
      this.observer.observe(this.area)
      document.fonts.ready.then(() => {
        if (this.book === b) this.resize()
      })
    } catch (err) {
      if (this.book !== b) return
      this.exit()
      throw err
    }
  }
  exit() {
    this.cancelTap()
    this.touch = null
    this.save()
    dismiss()
    this.observer?.disconnect()
    this.stopPaint()
    this.generation++
    this.doc?.close?.()
    this.doc = null
    this.book = null
    this.page = null
    this.root.hidden = true
    this.root.className = ''
    this.root.replaceChildren()
    $('#home').hidden = false
    barColor()
    this.onExit()
  }
  back() {
    if (this.full) this.fullscreen(false)
    else this.exit()
  }
  fullscreen(full) {
    this.cancelTap()
    this.full = full
    this.root.classList.toggle('immersive', full)
    barColor(true, full)
  }
  save() {
    clearTimeout(this.storeTimer)
    if (!this.book || !this.doc) return
    const { page, ...style } = this.p
    remember(this.book.key, { page, style, pages: this.doc.count, percent: this.position })
  }
  defer() {
    clearTimeout(this.storeTimer)
    this.storeTimer = setTimeout(() => this.save(), 200)
  }
  async show() {
    const gen = ++this.generation,
      p = this.p
    this.stopPaint()
    this.page = null
    this.stage.replaceChildren()
    this.stage.hidden = !this.fixed
    this.text.hidden = !!this.fixed
    if (this.fixed) {
      const page = await this.doc.page(p.page)
      if (gen !== this.generation) return
      this.page = page
      this.resize()
    } else {
      let html = this.doc.pages?.[p.page]?.html
      if (this.doc.pdf) {
        const words = await this.doc.words(p.page)
        if (gen !== this.generation) return
        if (!words) {
          this.originalPage()
          toast('No text layer on this page. Use zoom for scans.')
          return this.show()
        }
        html = words
          .split(/\n\s*\n/)
          .map((t) => '<p>' + esc(t.replace(/-\n/g, '').replace(/\n/g, ' ')) + '</p>')
          .join('')
      }
      this.layoutPending = true
      this.text.innerHTML = html
      this.format()
    }
    this.controls()
    this.tint()
    this.defer()
  }
  originalPage() {
    const p = this.p
    p.textZoom = p.zoom
    Object.assign(p, p.original || { zoom: 100, fit: 'Width' }, { reflow: false })
  }
  controls() {
    if (!this.doc) return
    $('#page').textContent = `${this.p.page + 1} / ${this.doc.count}`
    const mark = historyFor(this.book.key).marks?.some((m) => m.place.page === this.p.page)
    $('[data-do=mark]').innerHTML = icon('bookmark', 22, mark)
    this.syncZoom()
  }
  syncZoom() {
    const z = this.p.zoom
    for (const el of $$('.zoomNumber')) if (document.activeElement !== el) el.value = round(z)
    for (const el of $$('.zoomRange')) {
      el.value = logValue(z)
      el.setAttribute('aria-valuetext', fmt(z))
      el.style.setProperty('--pct', clamp(logValue(z) / 10, 0, 100) + '%')
    }
    for (const node of $$('[data-do^="fit:"]'))
      node.setAttribute('aria-pressed', node.dataset.do === 'fit:' + this.p.fit)
  }
  bindZoom() {
    for (const input of $$('.zoomNumber')) {
      let typed, drag, edited
      const field = input.parentElement
      field.onpointerdown = (e) => {
        e.preventDefault()
        drag = { x: e.clientX, z: this.p.zoom, scrubbing: false }
        field.setPointerCapture(e.pointerId)
      }
      field.onpointermove = (e) => {
        if (!drag || (Math.abs(e.clientX - drag.x) < 5 && !drag.scrubbing)) return
        if (!drag.scrubbing) {
          clearTimeout(typed)
          input.blur()
          drag.scrubbing = true
        }
        this.zoom(drag.z + Math.round((e.clientX - drag.x) * Math.max(1, drag.z / 120)))
      }
      field.onpointerup = () => {
        if (drag && !drag.scrubbing) {
          input.focus()
          input.select()
        }
        drag = null
      }
      field.onpointercancel = () => (drag = null)
      field.onclick = (e) => e.preventDefault()
      input.onfocus = () => {
        edited = false
        input.select()
        setTimeout(() => {
          if (!edited && document.activeElement === input) input.select()
        }, 60)
      }
      input.oninput = () => {
        edited = true
        clearTimeout(typed)
        typed = setTimeout(() => {
          const value = input.value.trim().replace(',', '.')
          if (
            this.book &&
            document.activeElement === input &&
            /^\d+(\.\d+)?$/.test(value) &&
            +value >= 5 &&
            +value <= 1000
          )
            this.zoom(+value)
        }, 350)
      }
      input.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          input.blur()
        }
      }
      input.onblur = () => {
        clearTimeout(typed)
        if (!this.book) return
        const val = input.value.trim().replace(',', '.').replace('%', '')
        if (!/^\d+(\.\d+)?$/.test(val) || +val < 5 || +val > 1000) {
          input.value = round(this.p.zoom)
          toast('Enter a percentage from 5 to 1000.')
          return
        }
        if ((edited && this.p.fit !== 'Custom') || +val !== round(this.p.zoom)) this.zoom(+val)
        input.value = round(this.p.zoom)
      }
    }
    for (const slider of $$('.zoomRange')) slider.oninput = () => this.zoom(zoomValue(+slider.value))
    this.syncZoom()
  }
  resize() {
    if (!this.doc || !this.area.clientHeight || !this.area.clientWidth) return
    if (!this.fixed) {
      this.restoreText()
      return
    }
    if (!this.page) return
    const p = this.p,
      W = this.area.clientWidth,
      H = this.area.clientHeight
    const rot = (p.rotation + (this.page.rotate || 0)) % 360
    let w, h
    if (this.doc.pdf) {
      const vp = this.page.getViewport({ scale: 4 / 3, rotation: rot })
      w = vp.width
      h = vp.height
    } else {
      w = this.page.naturalWidth
      h = this.page.naturalHeight
      if (rot % 180) [w, h] = [h, w]
    }
    this.base = { w, h, rot }
    const trim = 1 - p.trim / 50
    if (p.fit !== 'Custom') p.zoom = fitSize(w * trim, h * trim, W, H, p.fit)
    this.layout()
    this.syncZoom()
  }
  layout() {
    if (!this.base || !this.page) return
    const p = this.p,
      s = p.zoom / 100,
      w = this.base.w * s,
      h = this.base.h * s
    const W = this.area.clientWidth,
      H = this.area.clientHeight,
      crop = p.trim / 100
    const x = w * (1 - 2 * crop) > W ? clamp(W / 2 - w * p.x, W - w * (1 - crop), -crop * w) : (W - w) / 2
    const y = h * (1 - 2 * crop) > H ? clamp(H / 2 - h * p.y, H - h * (1 - crop), -crop * h) : (H - h) / 2
    p.x = (W / 2 - x) / w
    p.y = (H / 2 - y) / h
    const old = this.box
    this.box = { w, h, x, y, W, H }
    const a = this.stage
    a.style.width = w + 'px'
    a.style.height = h + 'px'
    a.style.transform = `translate3d(${x}px,${y}px,0)`
    a.style.clipPath = 'inset(' + p.trim + '%)'
    if (this.doc.comic) {
      if (!a.firstChild) a.append(this.page)
      const swap = this.base.rot % 180
      Object.assign(this.page.style, {
        width: (swap ? h : w) + 'px',
        height: (swap ? w : h) + 'px',
        transform: `translate(-50%,-50%) rotate(${this.base.rot}deg)`,
      })
    } else {
      if (!a.firstChild) this.draw()
      else if (old) {
        clearTimeout(this.renderTimer)
        this.renderTimer = setTimeout(() => this.draw(), 85)
      }
    }
    this.defer()
  }
  stopPaint() {
    clearTimeout(this.renderTimer)
    this.task?.cancel()
    this.task = null
  }
  async draw() {
    if (!this.book || !this.page || !this.doc.pdf || this.box.W === 0 || this.box.H === 0) return
    this.stopPaint()
    const { x, y, w, h, W, H } = this.box
    // Keep a low resolution page under a sharp tile. Never allocate a full 1000% bitmap.
    const preview = !this.stage.firstChild && (w > W * 1.25 || h > H * 1.25)
    const scale = preview ? Math.min(1, 1120 / Math.max(w, h)) : Math.min(3, devicePixelRatio)
    const left = preview ? 0 : Math.max(0, Math.floor(-x - W * 0.35)),
      top = preview ? 0 : Math.max(0, Math.floor(-y - H * 0.35))
    const width = preview ? w : Math.min(w - left, W * 1.7),
      height = preview ? h : Math.min(h - top, H * 1.7)
    const density = Math.min(scale, Math.sqrt(5800000 / (width * height)))
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(width * density)
    canvas.height = Math.ceil(height * density)
    Object.assign(canvas.style, {
      width: (width / w) * 100 + '%',
      height: (height / h) * 100 + '%',
      left: (left / w) * 100 + '%',
      top: (top / h) * 100 + '%',
    })
    const viewport = this.page.getViewport({ scale: (this.p.zoom / 75) * density, rotation: this.base.rot })
    const task = (this.task = this.page.render({
      canvasContext: canvas.getContext('2d', { alpha: false }),
      viewport,
      transform: [1, 0, 0, 1, -left * density, -top * density],
    }))
    try {
      await task.promise
      if (this.task !== task) return
      if (preview || (width >= w && height >= h)) {
        this.stage.replaceChildren(canvas)
        canvas.className = 'base'
      } else {
        this.stage.querySelector('canvas:not(.base)')?.remove()
        this.stage.append(canvas)
      }
      this.task = null
      if (preview) this.draw()
    } catch (err) {
      if (err.name !== 'RenderingCancelledException') toast(err.message)
    }
  }
  zoom(value, focus) {
    const p = this.p,
      old = p.zoom
    p.zoom = round(clamp(value, 5, 1000))
    p.fit = 'Custom'
    if (this.fixed && this.page) {
      if (focus) {
        const { w, h, W, H } = this.box
        p.x += ((focus.x - W / 2) / w) * (1 - old / p.zoom)
        p.y += ((focus.y - H / 2) / h) * (1 - old / p.zoom)
      }
      this.layout()
    } else this.format()
    this.syncZoom()
    this.defer()
  }
  restoreText() {
    if (!this.book || this.fixed) return
    this.layoutPending = true
    this.text.scrollTop = this.p.scroll * (this.text.scrollHeight - this.text.clientHeight)
    requestAnimationFrame(() => (this.layoutPending = false))
  }
  format() {
    const p = this.p
    Object.assign(this.text.style, {
      fontFamily: faces[p.font] + ',serif',
      fontSize: (p.size * p.zoom) / 100 + 'px',
      fontWeight: p.weight,
      lineHeight: p.line,
      letterSpacing: p.spacing + 'em',
      textAlign: p.align.toLowerCase(),
      paddingInline: 'max(' + p.margin + 'px, (100% - 42rem) / 2)',
    })
    this.text.style.setProperty('--para', p.paragraph + 'em')
    this.restoreText()
  }
  paperPair() {
    const p = this.p
    if (p.paper === 'Theme') {
      const t = resolveTheme(prefs)
      return [t.paperBg, t.paperFg]
    }
    if (p.paper === 'Custom') {
      return [hexNormalize(p.customPaperBg, '#181c20'), hexNormalize(p.customPaperFg, '#e3e8e7')]
    }
    return colors[p.paper] || colors.Night
  }
  tint() {
    const p = this.p,
      c = this.paperPair()
    this.text.style.background = c[0]
    this.text.style.color = c[1]
    this.area.style.background = this.fixed ? 'var(--bg)' : c[0]
    this.stage.style.filter = p.invert ? 'invert(1) hue-rotate(180deg)' : ''
    $('#veil').style.background =
      `linear-gradient(rgb(0 0 0 / ${prefs.dim / 100}),rgb(0 0 0 / ${prefs.dim / 100})),rgb(255 134 30 / ${p.warm / 320})`
  }
  cancelTap() {
    clearTimeout(this.pendingTap?.timer)
    this.pendingTap = null
  }
  down(e) {
    if (e.target.closest('button')) return
    if (document.activeElement?.classList.contains('zoomNumber')) document.activeElement.blur()
    const pos = pointer(e)
    const first = this.pendingTap
    this.cancelTap()
    this.touch = {
      ...pos,
      x0: pos.x,
      y0: pos.y,
      at: e.timeStamp,
      doubleTap:
        first && e.timeStamp - first.at <= doubleTapMs && Math.hypot(pos.x - first.x, pos.y - first.y) <= 56,
      mult: !!pos.distance,
      dim: prefs.edgeDim && pos.x < 34 && !pos.distance,
      startDim: prefs.dim,
    }
    if (pos.distance || this.fixed || this.touch.dim || this.touch.doubleTap) e.preventDefault()
  }
  drag(e) {
    const t = this.touch
    if (!t) return
    const pos = pointer(e)
    if (pos.distance || this.fixed || t.dim) e.preventDefault()
    if (pos.distance && t.distance) {
      if (prefs.pinch) this.zoom((this.p.zoom * pos.distance) / t.distance, pos)
      t.mult = true
    } else if (t.dim && !t.mult) {
      if (Math.abs(pos.y - t.y0) > 7) {
        prefs.dim = clamp(Math.round(t.startDim + (150 * (pos.y - t.y0)) / this.area.clientHeight), 0, 90)
        this.tint()
        toast('Dimmer  ' + prefs.dim + '%', 600)
      }
    } else if (this.fixed && this.page && !t.mult) {
      this.p.x -= (pos.x - t.x) / this.box.w
      this.p.y -= (pos.y - t.y) / this.box.h
      this.layout()
    }
    Object.assign(t, pos)
  }
  up(e) {
    const t = this.touch
    if (!t || e.touches.length) return
    this.touch = null
    if (t.dim) savePrefs()
    if (t.mult || window.getSelection()?.toString()) return
    const end = pointer(e),
      dx = end.x - t.x0,
      dy = end.y - t.y0,
      w = this.area.clientWidth,
      elapsed = e.timeStamp - t.at,
      canPan = this.fixed && this.box?.w * (1 - this.p.trim / 50) > w + 1,
      flick = elapsed <= 420 && Math.abs(dx) >= Math.min(w / 4, 140)
    if (Math.abs(dx) > 55 && Math.abs(dy) < Math.abs(dx) / 2 && (!canPan || flick)) {
      this.move(dx < 0 ? 1 : -1)
      return
    }
    if (Math.hypot(dx, dy) > 12 || elapsed > 370) return
    if (t.doubleTap) {
      if (prefs.doubleTapPages && (t.x < w * 0.4 || t.x > w * 0.6)) this.move(t.x < w / 2 ? -1 : 1)
      else if (prefs.pinch) this.zoom(this.p.zoom > 150 ? 100 : this.p.zoom * 2, t)
      else this.fullscreen(!this.full)
      return
    }
    const timer = setTimeout(() => {
      this.pendingTap = null
      if (prefs.taps && this.doc.count > 1 && (t.x < w * 0.22 || t.x > w * 0.78))
        this.move(t.x < w * 0.22 ? -1 : 1)
      else this.fullscreen(!this.full)
    }, doubleTapMs)
    this.pendingTap = { x: end.x, y: end.y, at: e.timeStamp, timer }
  }
  async move(step) {
    this.cancelTap()
    if (!this.doc) return
    if (!this.fixed) {
      const el = this.text,
        remaining = step > 0 ? el.scrollHeight - el.scrollTop - el.clientHeight : el.scrollTop
      if (remaining > 2) {
        el.scrollBy(0, step * el.clientHeight * 0.88)
        return
      }
    }
    await this.to(this.p.page + step, step < 0 ? 1 : 0)
  }
  async to(page, scroll = 0) {
    if (page < 0 || page >= this.doc.count) {
      toast(page < 0 ? 'Start of book' : 'End of book')
      return
    }
    dismiss()
    this.p.page = page
    this.p.scroll = scroll
    this.p.y = 0
    this.p.x = 0.5
    await this.show()
  }
  zoomSheet() {
    sheet(
      'Zoom',
      `${zoomControls()}<p class="muted">Type a percentage from 5 to 1000, or drag the line.</p>
   ${this.fixed ? segments('fit', ['Page', 'Width', 'Height'], this.p.fit) : ''}
   ${segments('scale', [30, 50, 75, 100, 125, 150, 200], this.p.zoom)}
   <div class="preset">${this.p.preset ? '<button class="secondary" data-do="scale:' + this.p.preset + '">Recall ' + fmt(this.p.preset) + '</button>' : ''}<button class="secondary" data-do="preset">Save zoom preset</button></div>
   ${this.fixed ? range('trim', 'Trim margins', this.p.trim, 0, 18, 1, '%') + row('rotate', 'rotate', 'Rotate clockwise', this.p.rotation + '°') : ''}
   ${toggle('pref:volume', 'Turn pages with volume keys', prefs.volume)}
   ${readingGestures()}
   ${row('resetView', 'refresh', 'Reset view')}`,
      'live',
    )
    this.bindZoom()
  }
  textSheet() {
    const p = this.p
    if (this.doc.comic) {
      toast('Comic pages are images. Use zoom and color controls.')
      return
    }
    sheet(
      'Typography',
      `${this.doc.pdf ? toggle('reflow', 'Text view', p.reflow, 'Uses the embedded PDF text layer') : ''}
   ${
     !this.fixed
       ? `<div class="fonts">${Object.entries(faces)
           .map(
             ([n, f]) =>
               `<button style="font-family:${f}" aria-pressed="${p.font === n}" data-do="font:${n}">${n}</button>`,
           )
           .join('')}</div>
   ${range('size', 'Font size', p.size, 12, 42, 1, ' px')}
   ${range('weight', 'Weight', p.weight, 300, 800, 50)}
   ${range('line', 'Line height', p.line, 1.1, 2.5, 0.05)}
   ${range('spacing', 'Letter spacing', p.spacing, -0.03, 0.15, 0.005, ' em')}
   ${range('paragraph', 'Paragraph gap', p.paragraph, 0, 2, 0.1, ' em')}
   ${range('margin', 'Side margins', p.margin, 4, 68, 2, ' px')}
   ${segments('align', ['Left', 'Justify', 'Center', 'Right'], p.align)}
   ${row('defaults', 'check', 'Use this style for new books') + row('resetType', 'refresh', 'Reset typography')}`
       : '<p>Enable text view to change fonts, spacing and margins. Image-only PDFs keep their original layout.</p>'
   }`,
      'live',
    )
  }
  lightSheet() {
    const p = this.p
    const activeTheme = resolveTheme(prefs)
    const customBg = hexNormalize(p.customPaperBg, '#181c20')
    const customFg = hexNormalize(p.customPaperFg, '#e3e8e7')
    const ratio = contrastRatio(customBg, customFg)
    const customPanel =
      p.paper === 'Custom'
        ? `<div class="customPaper">
          <div class="colorRow">
            <label for="rpBg">Page background</label>
            <input id="rpBg" type="color" class="colorPick" data-reader-color="customPaperBg" value="${customBg}">
            <input type="text" class="hexInput" aria-label="Page background hex" data-reader-hex="customPaperBg" value="${customBg}" maxlength="7" spellcheck="false">
          </div>
          <div class="colorRow">
            <label for="rpFg">Page ink <span class="contrastTag ${ratio < 4.5 ? 'warn' : ''}" id="rpContrast">${ratio.toFixed(1)}:1</span></label>
            <input id="rpFg" type="color" class="colorPick" data-reader-color="customPaperFg" value="${customFg}">
            <input type="text" class="hexInput" aria-label="Page ink hex" data-reader-hex="customPaperFg" value="${customFg}" maxlength="7" spellcheck="false">
          </div>
          <div class="btnRow">
            <button class="secondary" data-do="swapPaper">Swap colors</button>
            <button class="secondary" data-do="matchThemePaper">Copy app theme</button>
          </div>
        </div>`
        : ''
    sheet(
      'Light & color',
      `${range('dim', 'Dimmer', prefs.dim, 0, 90, 1, '%')}
   ${range('warm', 'Warmth', p.warm, 0, 100, 1, '%')}
   ${
     this.fixed
       ? toggle('invert', 'Invert page colors', p.invert, 'Dark background for light pages')
       : label('Page color') +
         `<div class="papers">
           <button data-do="paper:Theme" aria-pressed="${p.paper === 'Theme'}" style="background:${activeTheme.paperBg};color:${activeTheme.paperFg}">Theme</button>
           ${Object.entries(colors)
             .map(
               ([k, c]) =>
                 `<button data-do="paper:${k}" aria-pressed="${k === p.paper}" style="background:${c[0]};color:${c[1]}">${k}</button>`,
             )
             .join('')}
           <button data-do="paper:Custom" aria-pressed="${p.paper === 'Custom'}" style="background:${customBg};color:${customFg}">Custom</button>
         </div>${customPanel}`
   }
   ${toggle('pref:edgeDim', 'Swipe left edge to dim', prefs.edgeDim)}
   ${toggle('pref:awake', 'Keep screen on', prefs.awake)}`,
      'live',
    )
    if (p.paper === 'Custom') this.bindCustomPaper()
  }
  bindCustomPaper() {
    const update = (prop, hex) => {
      this.p[prop] = hex
      this.p.paper = 'Custom'
      this.tint()
      this.defer()
      const btnNode = $('[data-do="paper:Custom"]')
      if (btnNode) {
        btnNode.style.background = this.p.customPaperBg
        btnNode.style.color = this.p.customPaperFg
      }
      const badge = $('#rpContrast')
      if (badge) {
        const r = contrastRatio(this.p.customPaperBg, this.p.customPaperFg)
        badge.textContent = r.toFixed(1) + ':1'
        badge.classList.toggle('warn', r < 4.5)
      }
    }
    for (const pick of $$('[data-reader-color]')) {
      pick.oninput = () => {
        const prop = pick.dataset.readerColor
        const hex = hexNormalize(pick.value, this.p[prop])
        const hexEl = $(`[data-reader-hex="${prop}"]`)
        if (hexEl) hexEl.value = hex
        update(prop, hex)
      }
    }
    for (const inp of $$('[data-reader-hex]')) {
      inp.oninput = () => {
        const prop = inp.dataset.readerHex
        const cleaned = inp.value.trim()
        if (/^#?[0-9a-fA-F]{6}$/.test(cleaned)) {
          const hex = hexNormalize(cleaned, this.p[prop])
          const pickEl = $(`[data-reader-color="${prop}"]`)
          if (pickEl) pickEl.value = hex
          update(prop, hex)
        }
      }
      inp.onblur = () => {
        inp.value = hexNormalize(this.p[inp.dataset.readerHex], '#181c20')
      }
    }
  }
  slider(name, value) {
    if (name === 'dim') {
      prefs.dim = value
      savePrefs()
      this.tint()
      return
    }
    this.p[name] = value
    if (name === 'warm') this.tint()
    else if (name === 'trim') this.resize()
    else this.format()
    this.defer()
  }
  contents() {
    const marks = historyFor(this.book.key).marks || []
    sheet(
      'Navigate',
      `<form id="goto"><label>${this.unit} <input name="place" aria-label="${this.unit} number" type="number" min="1" max="${this.doc.count}" value="${this.p.page + 1}" required> of ${this.doc.count}</label><button class="primary">Go</button></form>
  ${this.doc.pages?.length > 1 ? this.doc.pages.map((page, i) => row('to:' + i, 'page', page.label || 'Section ' + (i + 1))).join('') : ''}
  <h3>Bookmarks</h3>${marks.map((m) => `<div class="markRow">${row('restore:' + m.id, 'bookmark', m.label, m.note)}${btn('delete:' + m.id, 'trash', 'Delete bookmark')}</div>`).join('') || '<p>No bookmarks yet.</p>'}
  ${row('mark', 'add', 'Save current position')}`,
    )
    $('#goto').onsubmit = (e) => {
      e.preventDefault()
      this.to(+e.target.elements.place.value - 1)
    }
  }
  mark() {
    sheet(
      'New bookmark',
      `<p>${esc(this.title)}</p><form id="newNote"><textarea rows="3" maxlength="1200" placeholder="Optional note" aria-label="Bookmark note"></textarea><button class="primary wide">Save bookmark</button></form>`,
    )
    $('#newNote').onsubmit = (e) => {
      e.preventDefault()
      const { page, x, y, scroll, zoom, rotation, fit, reflow, trim } = this.p
      const marks = historyFor(this.book.key).marks || []
      marks.push({
        id: Date.now(),
        label: this.title,
        note: $('#newNote textarea').value,
        place: { page, x, y, scroll, zoom, rotation, fit, reflow, trim },
      })
      remember(this.book.key, { marks })
      dismiss()
      this.controls()
      toast('Bookmark saved')
    }
  }
  find() {
    if (this.doc.comic) {
      toast('Comic pages have no searchable text.')
      return
    }
    sheet(
      'Find in book',
      `<form id="find"><input type="search" placeholder="Search text" aria-label="Search text" required>${btn('noop', 'search', 'Find')}</form><div id="results"></div>`,
    )
    $('#find input').focus()
    $('#find').onsubmit = async (e) => {
      e.preventDefault()
      const query = $('#find input').value.trim().toLowerCase()
      const node = $('#results'),
        token = (this.findToken = Date.now())
      if (!query) return
      node.innerHTML = '<p>Searching…</p>'
      let results = []
      for (let i = 0; i < this.doc.count; i++) {
        const text = this.doc.pdf ? await this.doc.words(i) : this.doc.pages[i].text
        if (!node.isConnected || this.findToken !== token) return
        let at = 0
        while ((at = text.toLowerCase().indexOf(query, at)) >= 0 && results.length < 150) {
          results.push(
            row(
              'result:' + i + ':' + at,
              'search',
              this.unit + ' ' + (i + 1),
              text.slice(Math.max(0, at - 28), at + query.length + 38),
            ),
          )
          at += query.length
        }
        if (results.length >= 150) break
      }
      this.query = query
      node.innerHTML = results.join('') || '<p>No matches. Scanned pages may have no text layer.</p>'
    }
  }
  highlight(index) {
    if (this.fixed) return
    const walker = document.createTreeWalker(this.text, NodeFilter.SHOW_TEXT)
    let node,
      offset = 0,
      closest
    while ((node = walker.nextNode())) {
      let at = 0
      while ((at = node.nodeValue.toLowerCase().indexOf(this.query, at)) >= 0) {
        const d = Math.abs(index - offset - at)
        if (!closest || d < closest.d) closest = { d, node, at }
        at += this.query.length
      }
      offset += node.length
    }
    if (!closest) return
    const r = document.createRange()
    r.setStart(closest.node, closest.at)
    r.setEnd(closest.node, closest.at + this.query.length)
    const mark = document.createElement('mark')
    r.surroundContents(mark)
    mark.scrollIntoView({ block: 'center' })
  }
  async action(a, id, v) {
    this.cancelTap()
    if (a === 'exit') {
      this.exit()
      return
    }
    if (!this.doc) return
    const p = this.p
    switch (a) {
      case 'full':
        this.fullscreen(true)
        break
      case 'prev':
      case 'next':
        await this.move(a === 'next' ? 1 : -1)
        break
      case 'to':
        await this.to(+id)
        break
      case 'zoom':
        this.zoomSheet()
        break
      case 'text':
        this.textSheet()
        break
      case 'light':
        this.lightSheet()
        break
      case 'mark':
        this.mark()
        break
      case 'contents':
        this.contents()
        break
      case 'find':
        this.find()
        break
      case 'result':
        await this.to(+id)
        requestAnimationFrame(() => this.highlight(+v))
        break
      case 'restore': {
        const m = historyFor(this.book.key).marks.find((m) => m.id == id)
        Object.assign(p, m.place)
        dismiss()
        await this.show()
        break
      }
      case 'delete':
        remember(this.book.key, { marks: historyFor(this.book.key).marks.filter((m) => m.id != id) })
        this.contents()
        this.controls()
        break
      case 'preset':
        p.preset = clamp(round(p.zoom), 5, 1000)
        this.zoomSheet()
        break
      case 'scale':
        this.zoom(+id)
        this.zoomSheet()
        break
      case 'plus':
      case 'minus':
        this.zoom(p.zoom + (a === 'plus' ? 1 : -1) * prefs.step)
        break
      case 'fit':
        p.fit = id
        this.resize()
        this.zoomSheet()
        break
      case 'rotate':
        p.rotation = (p.rotation + 90) % 360
        await this.show()
        this.zoomSheet()
        break
      case 'resetView':
        Object.assign(p, { rotation: 0, fit: this.fixed ? 'Width' : 'Custom', zoom: 100, x: 0.5, y: 0.5, trim: 0 })
        dismiss()
        await this.show()
        break
      case 'reflow': {
        if (p.reflow) this.originalPage()
        else {
          const { zoom, fit, x, y } = p
          p.original = { zoom, fit, x, y }
          p.reflow = true
          p.zoom = p.textZoom || 100
          p.fit = 'Custom'
        }
        await this.show()
        this.textSheet()
        break
      }
      case 'font':
      case 'align':
        p[a] = id
        this.format()
        this.textSheet()
        break
      case 'paper':
        p.paper = id
        this.tint()
        this.lightSheet()
        break
      case 'swapPaper': {
        const bg = p.customPaperBg
        p.customPaperBg = p.customPaperFg
        p.customPaperFg = bg
        p.paper = 'Custom'
        this.tint()
        this.lightSheet()
        break
      }
      case 'matchThemePaper': {
        const t = resolveTheme(prefs)
        p.customPaperBg = t.paperBg
        p.customPaperFg = t.paperFg
        p.paper = 'Custom'
        this.tint()
        this.lightSheet()
        break
      }
      case 'invert':
        p.invert = !p.invert
        this.tint()
        this.lightSheet()
        break
      case 'pref':
        prefs[id] = !prefs[id]
        savePrefs()
        barColor(true, this.full)
        ;['awake', 'edgeDim'].includes(id) ? this.lightSheet() : this.zoomSheet()
        break
      case 'defaults':
      case 'resetType': {
        const props = [
          'font',
          'size',
          'weight',
          'line',
          'spacing',
          'paragraph',
          'margin',
          'align',
          'paper',
          'customPaperBg',
          'customPaperFg',
        ]
        if (a === 'defaults') {
          localStorage.readingDefaults = JSON.stringify(Object.fromEntries(props.map((k) => [k, p[k]])))
          toast('Reading defaults saved')
        } else {
          props.forEach((k) => (p[k] = initial[k]))
          this.format()
          this.tint()
          this.textSheet()
        }
        break
      }
    }
    this.defer()
  }
}
export const reader = new Reader()
