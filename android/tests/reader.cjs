const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
const root = path.resolve(process.env.FOLIO_ASSETS || 'app/src/main/assets')
const map = process.env.FOLIO_TEST_PDF
async function test() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({
    viewport: { width: 393, height: 838 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1.35,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(4500)
  const errors = []
  fs.mkdirSync('tests/out', { recursive: true })
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') console.log(msg.text().slice(0, 330))
  })
  page.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  const sampleIconPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAF0lEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC',
    'base64',
  )
  const reads = []
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === 'folio.invalid' && url.pathname === '/data/custom_icon.png') {
      return route.fulfill({ status: 200, contentType: 'image/png', body: sampleIconPng })
    }
    if (url.hostname === 'folio.invalid' && url.pathname === '/online/2/0/131071') {
      reads.push('online')
      const body = fs.readFileSync(path.join(root, 'atlas.pdf'))
      return route.fulfill({ body, headers: { 'X-Book-Size': String(body.length) } })
    }
    if (url.hostname === 'folio.invalid' && url.pathname.startsWith('/data/orbit_')) {
      reads.push('offline')
      return route.fulfill({ path: path.join(root, 'atlas.pdf') })
    }
    const filename = url.pathname === '/data/test.bin' && map ? map : path.join(root, url.pathname)
    if (url.hostname !== 'folio.invalid' || !fs.existsSync(filename)) return route.fulfill({ status: 404 })
    await route.fulfill({
      path: filename,
      ...(filename.endsWith('.mjs') ? { contentType: 'text/javascript' } : {}),
    })
  })
  await page.addInitScript(() => {
    window.audioActions = []
    window.downloads = []
    window.audioOpens = []
    window.iconState = {
      hasCustomIcon: false,
      launcherIcon: 'default',
      pinned: [],
      updates: [],
    }
    window.FolioAndroid = {
      call(id, method, args) {
        const p = JSON.parse(args)
        let value = {}
        if (method === 'init')
          value = {
            files: window.iconState.hasCustomIcon ? ['custom_icon.png'] : [],
            user: '',
            server: '',
            version: '1.0.4',
            launcherIcon: window.iconState.launcherIcon,
            hasCustomIcon: window.iconState.hasCustomIcon,
            canPinIcon: true,
          }
        if (method === 'pickIcon') {
          window.iconState.hasCustomIcon = true
          setTimeout(() => window.receive('icon', { hasCustomIcon: true, v: Date.now() }), 20)
          value = true
        }
        if (method === 'clearIcon') {
          window.iconState.hasCustomIcon = false
          value = true
        }
        if (method === 'pinIcon') {
          window.iconState.pinned.push(p)
          value = true
        }
        if (method === 'updateIconAppearance') {
          window.iconState.updates.push(p)
          value = true
        }
        if (method === 'setLauncherIcon') {
          window.iconState.launcherIcon = p.id
          value = p.id
        }
        if (method === 'audio') {
          window.audioActions.push(p.action)
          if (p.action === 'open') window.audioOpens.push(p.remote || null)
        }
        if (method === 'download') {
          window.downloads.push(p.id)
          if (window.failSave)
            return queueMicrotask(() => window.receive(String(id), { error: 'Download denied' }))
        }
        if (method === 'login') value = { server: p.server, user: p.user }
        if (method === 'list')
          value = {
            items: [
              {
                id: 12,
                title: 'One title',
                authors: ['A Reader'],
                files: [{ id: 2, format: 'pdf' }],
                addedAt: '2026-01-01',
              },
              {
                id: 13,
                title: 'Another title',
                authors: ['A Reader'],
                files: [{ id: 3, format: 'mp3' }],
                addedAt: '2026-02-01',
              },
            ],
            total: 2,
          }
        queueMicrotask(() => window.receive(String(id), { value }))
      },
    }
  })
  const click = (name) =>
    page
      .locator('[data-do="' + name + '"]:visible')
      .first()
      .click()
  const snap = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(190)
    await page.screenshot({ path: 'tests/out/' + name + '.png', style: '#toast{visibility:hidden}' })
  }
  const z = page.locator('#dock .zoomNumber')
  const setZoom = async (v) => {
    await z.fill(String(v))
    await z.press('Enter')
  }
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  const swipe = async (from, to, durationMs = 160) => {
    const before = await page.innerText('#page')
    await touch('touchStart', [[from, 300]])
    await page.waitForTimeout(durationMs / 2)
    await touch('touchMove', [[(from + to) / 2, 300]])
    await page.waitForTimeout(durationMs / 2)
    await touch('touchMove', [[to, 300]])
    await touch('touchEnd', [])
    if (durationMs < 420)
      await page.waitForFunction((old) => document.querySelector('#page').textContent !== old, before)
    await page.waitForSelector('#stage canvas')
  }
  const doubleTap = async (x) => {
    await page.touchscreen.tap(x, 300)
    await page.touchscreen.tap(x + 3, 304)
  }
  const turnByTap = async (x, expected) => {
    const zoom = await z.inputValue()
    await doubleTap(x)
    await page.waitForTimeout(380)
    assert.equal(await page.innerText('#page'), expected + ' / 4')
    assert.equal(await z.inputValue(), zoom)
  }
  try {
    await page.goto('https://folio.invalid/index.html')
    await page.waitForSelector('.hero')
    assert.equal(await page.title(), 'BookArbiter')
    assert.equal(await page.innerText('.brand'), 'BookArbiter')
    await snap('home')
    await click('open:atlas')
    await page.waitForSelector('canvas')
    await snap('pdf')
    assert.equal(await page.locator('.offlineAction').count(), 0)
    await setZoom(137.5)
    assert.equal(await z.inputValue(), '137.5')
    await turnByTap(350, 2)
    await turnByTap(285, 3)
    await turnByTap(115, 2)
    await turnByTap(45, 1)
    await turnByTap(45, 1)
    await doubleTap(196)
    assert.equal(await z.inputValue(), '275')
    await setZoom(137.5)
    await click('zoom')
    await click('pref:taps')
    await click('dismiss')
    await turnByTap(350, 2)
    await click('zoom')
    await click('pref:taps')
    await click('pref:doubleTapPages')
    await click('dismiss')
    await doubleTap(350)
    assert.equal(await z.inputValue(), '275')
    assert.equal(await page.innerText('#page'), '2 / 4')
    await setZoom(137.5)
    await click('zoom')
    await click('pref:doubleTapPages')
    await click('dismiss')
    await page.touchscreen.tap(45, 300)
    await page.waitForFunction(() => document.querySelector('#page').textContent === '1 / 4')
    await page.waitForSelector('#stage canvas')
    const zoomedWidth = await page.locator('#stage').evaluate((el) => el.clientWidth)
    const beforePan = await page.locator('#stage').boundingBox()
    await swipe(310, 80, 650)
    assert((await page.locator('#stage').boundingBox()).x < beforePan.x)
    assert.equal(await page.innerText('#page'), '1 / 4')
    for (const number of [2, 3, 2, 1]) {
      const forward = number > parseInt(await page.innerText('#page'))
      await swipe(forward ? 310 : 80, forward ? 80 : 310)
      assert.equal(await page.innerText('#page'), number + ' / 4')
      assert.equal(await z.inputValue(), '137.5')
      assert.equal(await page.locator('#stage').evaluate((el) => el.clientWidth), zoomedWidth)
    }
    await setZoom(30)
    await swipe(310, 80)
    assert.equal(await page.innerText('#page'), '2 / 4')
    assert.equal(await z.inputValue(), '30')
    await swipe(80, 310)
    assert.equal(await page.innerText('#page'), '1 / 4')
    await setZoom(137.5)
    await z.tap()
    assert(await z.evaluate((el) => document.activeElement === el))
    await page.keyboard.type('14')
    await page.waitForTimeout(80)
    await page.keyboard.type('1.2')
    assert.equal(await z.inputValue(), '141.2')
    await page.waitForSelector('#dock .zoomRange[aria-valuetext="141.2%"]')
    assert.equal(await page.locator('#dock .zoomRange').getAttribute('aria-valuetext'), '141.2%')
    await z.press('Enter')
    await setZoom(137.5)
    await setZoom(1001)
    assert.equal(await z.inputValue(), '137.5')
    await click('plus')
    assert.equal(await z.inputValue(), '142.5')
    await click('minus')
    await click('mark')
    await page.fill('#newNote textarea', 'Test bookmark')
    await page.click('#newNote button')
    await click('next')
    await page.waitForSelector('canvas')
    assert.equal(await page.innerText('#page'), '2 / 4')
    await click('contents')
    await page.locator('[data-do^="restore:"]').click()
    assert.equal(await page.innerText('#page'), '1 / 4')
    await click('exit')
    await click('open:atlas')
    await page.waitForSelector('canvas')
    assert.equal(await z.inputValue(), '137.5')
    await click('zoom')
    await click('fit:Page')
    await snap('zoom')
    await click('dismiss')
    await click('text')
    await click('reflow')
    await page.waitForSelector('#prose p')
    assert.match(await page.innerText('#prose'), /imaginary/)
    await click('dismiss')
    await click('exit')
    await click('open:moons')
    await page.waitForSelector('#prose h1')
    await snap('epub')
    await doubleTap(286)
    await page.waitForFunction(() => document.querySelector('#prose').scrollTop > 0)
    await doubleTap(110)
    await page.waitForFunction(() => document.querySelector('#prose').scrollTop === 0)
    assert.equal(await z.inputValue(), '100')
    await click('text')
    await click('font:Atkinson')
    await snap('type')
    await click('dismiss')
    await click('find')
    await page.fill('#find input', 'telescope')
    await page.press('#find input', 'Enter')
    await click(
      'result:1:' +
        (await page
          .locator('#results [data-do]')
          .first()
          .getAttribute('data-do')
          .then((s) => s.split(':')[2])),
    )
    await page.waitForSelector('mark')
    await click('light')
    await click('paper:Sepia')
    await page.locator('[data-range=dim]').evaluate((el) => {
      el.value = 25
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await snap('light')
    await click('paper:Custom')
    await page.fill('[data-reader-hex="customPaperBg"]', '#1c1826')
    await page.fill('[data-reader-hex="customPaperFg"]', '#f2e9ff')
    assert.equal(await page.locator('#prose').evaluate((el) => el.style.background), 'rgb(28, 24, 38)')
    await snap('reader-custom-color')
    await click('swapPaper')
    assert.equal(await page.locator('#prose').evaluate((el) => el.style.background), 'rgb(242, 233, 255)')
    await click('paper:Theme')
    await click('dismiss')
    await click('exit')
    await click('open:light')
    await page.waitForSelector('#prose h1')
    await snap('txt')
    await click('exit')
    if (map) {
      await page.evaluate(() => window.receive('import', { key: 'test', title: 'Map', local: true, ext: 'pdf' }))
      await click('open:test')
      await page.waitForSelector('canvas')
      await page.evaluate(() => (document.querySelector('#toast').hidden = true))
      await snap('map-fit')
      await setZoom(30)
      await snap('map30')
      const rail = await page.locator('#dock .zoomRange').boundingBox()
      const box = await z.boundingBox()
      await touch('touchStart', [[box.x + 15, box.y + 15]])
      await touch('touchMove', [[box.x + 42, box.y + 15]])
      await touch('touchEnd', [])
      assert.equal(await z.inputValue(), '57')
      await click('zoom')
      await click('preset')
      await click('scale:30')
      await click('scale:57')
      await click('dismiss')
      assert.equal(await z.inputValue(), '57')
      const y = rail.y + rail.height / 2
      await touch('touchStart', [[rail.x + rail.width * 0.35, y]])
      await touch('touchMove', [[rail.x + rail.width * 0.6, y]])
      await touch('touchEnd', [])
      assert(+(await z.inputValue()) > 75)
      const before = await z.inputValue()
      await touch('touchStart', [
        [110, 300],
        [235, 300],
      ])
      await touch('touchMove', [
        [75, 300],
        [260, 300],
      ])
      await touch('touchEnd', [])
      assert(+(await z.inputValue()) > +before)
      console.log('Touch zoom', before, 'to', await z.inputValue())
      await setZoom(1000)
      await page.waitForTimeout(400)
      assert(
        await page.evaluate(() =>
          [...document.querySelectorAll('canvas')].every((c) => c.width * c.height < 6000000),
        ),
      )
      await click('zoom')
      await click('rotate')
      await click('fit:Width')
      await click('dismiss')
      await page.waitForSelector('canvas')
      await click('text')
      await click('reflow')
      await page.waitForSelector('canvas')
      await click('dismiss')
      await click('light')
      await click('pref:edgeDim')
      await click('dismiss')
      await touch('touchStart', [[25, 240]])
      await touch('touchMove', [[25, 350]])
      await touch('touchEnd', [])
      assert(await page.evaluate(() => JSON.parse(localStorage.settings).dim > 25))
      await click('exit')
    }
    await click('tab:Settings')
    assert.equal(await page.getAttribute('[data-do="pref:doubleTapPages"]', 'aria-checked'), 'true')
    assert((await page.locator('.themes button').count()) >= 12)
    assert((await page.locator('.accents button').count()) >= 15)
    await snap('settings')
    assert.match(await page.innerText('[data-do="credits"]'), /About BookArbiter/)
    await click('credits')
    assert.match(await page.innerText('#sheet'), /BookArbiter/)
    await click('dismiss')

    // Expanded themes and custom theme builder
    await click('theme:Midnight')
    assert.equal(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()),
      '#0d1120',
    )
    await click('customTheme')
    await page.fill('#ctName', 'Velvet Study')
    await page.fill('[data-studio-hex="ct:bg"]', '#1b1322')
    await click('ctAuto')
    await click('ctToggleAccent')
    await page.fill('[data-studio-hex="ct:accent"]', '#f4a261')
    await snap('custom-theme')
    await page.click('#customThemeForm button[type="submit"]')
    assert.equal(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()),
      '#1b1322',
    )
    assert.equal(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()),
      '#f4a261',
    )
    await click('manageThemes')
    assert.match(await page.innerText('#sheet'), /Velvet Study/)
    await click('dismiss')

    // Expanded accents and custom accent picker
    await click('accent:Crimson')
    await click('customAccent')
    await page.fill('#ca_hex', '#e056fd')
    await click('applyCustomAccent')
    assert.equal(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()),
      '#e056fd',
    )

    // Color palettes and custom color palette builder
    await click('palettes')
    await snap('palettes')
    await click('applyPalette:obsidian_gold')
    assert.equal(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()),
      '#f5c451',
    )
    await click('newPalette')
    await page.fill('#cpName', 'Copper Dusk')
    await page.fill('[data-studio-hex="cp:bg"]', '#1f1714')
    await page.fill('[data-studio-hex="cp:accent"]', '#e8985e')
    await click('cpAuto')
    await snap('custom-palette')
    await page.click('#customPaletteForm button[type="submit"]')
    assert.equal(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()),
      '#1f1714',
    )
    await click('palettes')
    await click('importExportPalette')
    await page.fill(
      '#paletteJson',
      JSON.stringify({ name: 'Imported Teal', bg: '#0c1b1e', fg: '#eaf7f7', accent: '#4fd1c5' }),
    )
    await page.click('#jsonPaletteForm button[type="submit"]')
    assert.equal(
      await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()),
      '#0c1b1e',
    )

    // Custom theme style options
    await click('themeStyle')
    await click('uiFont:Atkinson')
    await click('headingFont:Literata')
    await click('corners:Sharp')
    await click('cardStyle:Outlined')
    await click('density:Compact')
    await click('pref:syncReaderTheme')
    await snap('theme-style')
    assert.equal(await page.evaluate(() => document.documentElement.dataset.cardStyle), 'Outlined')
    assert.equal(await page.evaluate(() => document.documentElement.dataset.density), 'Compact')
    await click('resetAppearance')
    await click('dismiss')

    // App icon customization: custom image + pin + built-in styles + reset to default
    await click('appIcon')
    await click('pickIcon')
    await page.waitForSelector('.iconBig img')
    await click('iconFit:Fit')
    await click('iconShape:Circle')
    await page.fill('#iconBgHex', '#261430')
    await snap('app-icon')
    await click('pinIcon')
    const pinned = await page.evaluate(() => window.iconState.pinned)
    assert.equal(pinned.length, 1)
    assert.equal(pinned[0].fit, 'contain')
    assert.equal(pinned[0].bg, '#261430')
    await click('dismiss')
    await click('tab:Library')
    assert(await page.locator('.brand img.brandIcon.shape-circle').isVisible())
    await snap('home-custom-icon')
    await click('tab:Settings')
    await click('appIcon')
    await click('launcherIcon:obsidian')
    assert.equal(await page.evaluate(() => window.iconState.launcherIcon), 'obsidian')
    await click('resetIcon')
    assert.equal(await page.evaluate(() => window.iconState.hasCustomIcon), false)
    assert.equal(await page.evaluate(() => window.iconState.launcherIcon), 'default')
    await click('dismiss')

    await click('theme:Cloud')
    await click('tab:Library')
    assert.equal(await page.locator('.brand img.brandIcon').count(), 0)
    await snap('cloud')
    await click('tab:Server')
    assert.equal(await page.inputValue('[name=server]'), '')
    await page.fill('[name=server]', 'https://books.example.org')
    await page.fill('[name=user]', 'Reader')
    await page.fill('[name=pass]', 'fixture')
    await page.click('#login button')
    await page.waitForSelector('.shelf .tile:nth-child(5)')
    const remotePdf = page.locator('.tile .open').filter({ hasText: 'One title' })
    const downloads = () => page.evaluate(() => window.downloads)
    const save = page.getByRole('button', { name: 'Download for offline use' })
    await remotePdf.click()
    await page.waitForSelector('#stage canvas')
    assert.deepEqual(reads, ['online'])
    assert.deepEqual(await downloads(), [])
    await page.evaluate(() => {
      window.failSave = true
    })
    await save.click()
    await page.waitForFunction(() => document.querySelector('#toast').textContent === 'Download denied')
    assert(await save.isEnabled())
    await page.evaluate(() => {
      window.failSave = false
    })
    await save.click()
    await page.waitForSelector('.offlineAction[aria-label="Saved offline"]')
    assert.deepEqual(await downloads(), [2, 2])
    await click('exit')
    await click('filter:Offline')
    assert.equal(await page.locator('.tile .open').filter({ hasText: 'Another title' }).count(), 0)
    await remotePdf.click()
    await page.waitForSelector('#stage canvas')
    assert.deepEqual(reads, ['online', 'offline'])
    await click('exit')
    await click('filter:Audio')
    assert.equal(await page.locator('.tile').count(), 1)
    await page.locator('.tile .open').click()
    await page.waitForSelector('.audio')
    assert.deepEqual(await page.evaluate(() => window.audioOpens), [{ book: 13, id: 3, ext: 'mp3' }])
    assert.deepEqual(await downloads(), [2, 2])
    await save.click()
    await page.waitForSelector('.offlineAction[aria-label="Saved offline"]')
    assert.deepEqual(await downloads(), [2, 2, 3])
    const audioActions = await page.evaluate(() => window.audioActions.slice())
    await doubleTap(310)
    await doubleTap(80)
    await page.waitForTimeout(380)
    assert.deepEqual(await page.evaluate(() => window.audioActions), audioActions)
    assert(await page.locator('.audio').isVisible())
    await click('speed')
    await click('rate:1.25')
    await click('sleep')
    await click('timer:15')
    await click('audioMark')
    await click('audioNotes')
    assert.equal(await page.locator('#sheet .row').count(), 1)
    await click('dismiss')
    await click('audioClose')
    await page.waitForFunction(() => document.querySelector('#mini').hidden)
    await page.locator('.tile .open').click()
    await page.waitForSelector('.audio')
    assert.equal(await page.evaluate(() => window.audioOpens.at(-1)), null)
    assert.deepEqual(await downloads(), [2, 2, 3])
    await click('audioClose')
    await click('filter:All')
    await click('tab:Settings')
    await click('theme:Ink')
    await page.locator('[data-range=ui]').evaluate((el) => {
      el.value = 125
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await click('tab:Library')
    for (const [width, height] of [
      [320, 710],
      [360, 750],
      [844, 390],
      [768, 1024],
    ]) {
      await page.setViewportSize({ width, height })
      await snap('size' + width)
      assert(await page.locator('.top').evaluate((el) => el.scrollWidth <= el.clientWidth))
      assert(await page.evaluate(() => document.querySelector('main').scrollWidth <= innerWidth))
    }
    assert.deepEqual(errors, [])
    console.log(
      'PASS library, PDF, text, EPUB, zoom, page taps, audiobook controls, marks, reflow, preferences, search, online reading, streaming, offline saves, responsive sizes',
    )
  } catch (e) {
    await snap('failure')
    console.log((await page.locator('body').innerText()).slice(-500))
    throw e
  } finally {
    await browser.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
