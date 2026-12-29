export const BUILT_IN_THEMES = {
  Ink: {
    bg: '#101416',
    sheet: '#191f22',
    surface: '#222a2d',
    line: '#343e42',
    fg: '#f2f6f5',
    sub: '#a6b2b6',
    heroA: '#143038',
    heroB: '#205952',
    light: false,
  },
  OLED: {
    bg: '#000000',
    sheet: '#101010',
    surface: '#1c1c1c',
    line: '#343434',
    fg: '#ffffff',
    sub: '#b7b7b7',
    heroA: '#0b181b',
    heroB: '#163532',
    light: false,
  },
  Linen: {
    bg: '#f4efe4',
    sheet: '#fffbf3',
    surface: '#eee7da',
    line: '#d8ceba',
    fg: '#27251e',
    sub: '#655c4f',
    heroA: '#2d3a35',
    heroB: '#496358',
    light: true,
  },
  Cloud: {
    bg: '#f6f8fb',
    sheet: '#ffffff',
    surface: '#e8eef3',
    line: '#d2dce3',
    fg: '#19232f',
    sub: '#4b596c',
    heroA: '#1a3845',
    heroB: '#2c5c63',
    light: true,
  },
  Midnight: {
    bg: '#0d1120',
    sheet: '#151b30',
    surface: '#1f2742',
    line: '#313d63',
    fg: '#eef2ff',
    sub: '#9aa8cf',
    heroA: '#141e42',
    heroB: '#263a75',
    light: false,
  },
  Forest: {
    bg: '#0e1713',
    sheet: '#16221c',
    surface: '#1f3028',
    line: '#31493d',
    fg: '#edf6f1',
    sub: '#9cb5a8',
    heroA: '#112a1f',
    heroB: '#21523d',
    light: false,
  },
  Espresso: {
    bg: '#181310',
    sheet: '#231c18',
    surface: '#2f2620',
    line: '#483b32',
    fg: '#f5ece4',
    sub: '#b8a798',
    heroA: '#302016',
    heroB: '#593b28',
    light: false,
  },
  Dusk: {
    bg: '#17121d',
    sheet: '#221b2b',
    surface: '#2e253a',
    line: '#463957',
    fg: '#f3eef8',
    sub: '#b3a4c4',
    heroA: '#281a3d',
    heroB: '#4c326e',
    light: false,
  },
  Nord: {
    bg: '#1e2430',
    sheet: '#262e3d',
    surface: '#303a4d',
    line: '#44526b',
    fg: '#eceff4',
    sub: '#a5b2c7',
    heroA: '#243447',
    heroB: '#385773',
    light: false,
  },
  Crimson: {
    bg: '#191114',
    sheet: '#25191e',
    surface: '#332229',
    line: '#4d353f',
    fg: '#f9eef1',
    sub: '#c2a5ae',
    heroA: '#3a1521',
    heroB: '#6b273c',
    light: false,
  },
  Sage: {
    bg: '#edf3ee',
    sheet: '#f7fbf8',
    surface: '#e0ebe3',
    line: '#c4d6c9',
    fg: '#1b2a21',
    sub: '#4f6658',
    heroA: '#1d3c2d',
    heroB: '#34634b',
    light: true,
  },
  Parchment: {
    bg: '#efe4cc',
    sheet: '#f8f0dc',
    surface: '#e6d7b8',
    line: '#ccb995',
    fg: '#332718',
    sub: '#6f5a3e',
    heroA: '#43321e',
    heroB: '#6b5031',
    light: true,
  },
}

export const BUILT_IN_ACCENTS = {
  Mint: ['#9be6cf', '#075f50'],
  Sky: ['#a7ccff', '#235895'],
  Lilac: ['#c8b5ff', '#624197'],
  Rose: ['#ffb1bd', '#94364e'],
  Peach: ['#ffbe96', '#903e17'],
  Amber: ['#f7cf78', '#8a5a00'],
  Emerald: ['#6ee7b7', '#046c4e'],
  Teal: ['#67e8f9', '#0e6778'],
  Cobalt: ['#95a2ff', '#3730a3'],
  Crimson: ['#ff8b94', '#9f1239'],
  Magenta: ['#f48cc5', '#9d174d'],
  Lime: ['#b8ea68', '#3f6212'],
  Gold: ['#f3c84b', '#7c5308'],
  Mono: ['#e5e7eb', '#1f2937'],
}

export const BUILT_IN_PALETTES = [
  {
    id: 'classic',
    name: 'BookArbiter',
    desc: 'Deep ink with crisp mint',
    bg: '#101416',
    sheet: '#191f22',
    surface: '#222a2d',
    line: '#343e42',
    fg: '#f2f6f5',
    sub: '#a6b2b6',
    accent: '#9be6cf',
    heroA: '#143038',
    heroB: '#205952',
    paperBg: '#141a1d',
    paperFg: '#d5dedd',
    light: false,
  },
  {
    id: 'obsidian_gold',
    name: 'Obsidian Gold',
    desc: 'True black with warm amber gold',
    bg: '#000000',
    sheet: '#101012',
    surface: '#1b1b1f',
    line: '#323238',
    fg: '#faf8f2',
    sub: '#b5afa2',
    accent: '#f5c451',
    heroA: '#241c0d',
    heroB: '#4f3b16',
    paperBg: '#000000',
    paperFg: '#dfd8c8',
    light: false,
  },
  {
    id: 'nordic_frost',
    name: 'Nordic Frost',
    desc: 'Arctic blue-slate with glacial frost',
    bg: '#1e2430',
    sheet: '#262e3d',
    surface: '#303a4d',
    line: '#435069',
    fg: '#eceff4',
    sub: '#a7b5cc',
    accent: '#88c0d0',
    heroA: '#223346',
    heroB: '#385d75',
    paperBg: '#222936',
    paperFg: '#dce3ee',
    light: false,
  },
  {
    id: 'catppuccin',
    name: 'Mocha Lavender',
    desc: 'Soft charcoal plum with lavender',
    bg: '#1e1e2e',
    sheet: '#26263a',
    surface: '#313244',
    line: '#45475a',
    fg: '#cdd6f4',
    sub: '#a6adc8',
    accent: '#cba6f7',
    heroA: '#2c2547',
    heroB: '#4f3d7a',
    paperBg: '#1e1e2e',
    paperFg: '#cdd6f4',
    light: false,
  },
  {
    id: 'gruvbox',
    name: 'Gruvbox Ember',
    desc: 'Warm dark walnut with ember gold',
    bg: '#1d2021',
    sheet: '#282828',
    surface: '#32302f',
    line: '#504945',
    fg: '#ebdbb2',
    sub: '#bdae93',
    accent: '#fabd2f',
    heroA: '#3c2a1a',
    heroB: '#6d4423',
    paperBg: '#22201e',
    paperFg: '#e8d8b0',
    light: false,
  },
  {
    id: 'rose_pine',
    name: 'Rose Pine',
    desc: 'Velvet indigo with dusty rose',
    bg: '#191724',
    sheet: '#211f30',
    surface: '#2b283d',
    line: '#403d52',
    fg: '#e0def4',
    sub: '#9e9ab5',
    accent: '#ebbcba',
    heroA: '#301f33',
    heroB: '#5d3448',
    paperBg: '#191724',
    paperFg: '#e0def4',
    light: false,
  },
  {
    id: 'everforest',
    name: 'Everforest',
    desc: 'Pinewood dark with mossy green',
    bg: '#1a2120',
    sheet: '#232c2a',
    surface: '#2d3835',
    line: '#41504c',
    fg: '#d9e3d5',
    sub: '#9baea0',
    accent: '#a7c080',
    heroA: '#1d3124',
    heroB: '#38573c',
    paperBg: '#1d2422',
    paperFg: '#d6dfd1',
    light: false,
  },
  {
    id: 'dracula',
    name: 'Nocturne',
    desc: 'Midnight violet with vivid orchid',
    bg: '#191a24',
    sheet: '#232533',
    surface: '#2e3142',
    line: '#444861',
    fg: '#f4f4f9',
    sub: '#a5a8c4',
    accent: '#ff79c6',
    heroA: '#2d1c3d',
    heroB: '#5c2c66',
    paperBg: '#1c1d28',
    paperFg: '#ebeaf4',
    light: false,
  },
  {
    id: 'solarized_light',
    name: 'Solarized Paper',
    desc: 'Warm cream with cobalt ink',
    bg: '#fdf6e3',
    sheet: '#fffcf2',
    surface: '#eee8d5',
    line: '#d6ceb8',
    fg: '#2c3d42',
    sub: '#657b83',
    accent: '#268bd2',
    heroA: '#18425c',
    heroB: '#276c91',
    paperBg: '#fdf6e3',
    paperFg: '#33464b',
    light: true,
  },
  {
    id: 'sakura',
    name: 'Sakura Silk',
    desc: 'Blush paper with deep berry rose',
    bg: '#fcf5f7',
    sheet: '#ffffff',
    surface: '#f4e4e9',
    line: '#e2c7d0',
    fg: '#2f1c24',
    sub: '#725260',
    accent: '#b83b5e',
    heroA: '#541e32',
    heroB: '#8c3150',
    paperBg: '#fcf5f7',
    paperFg: '#352028',
    light: true,
  },
  {
    id: 'matcha',
    name: 'Matcha Cream',
    desc: 'Warm botanical paper with tea green',
    bg: '#f2f4eb',
    sheet: '#fafbf6',
    surface: '#e4ead9',
    line: '#cad4bc',
    fg: '#212b1f',
    sub: '#576853',
    accent: '#366947',
    heroA: '#1d3c28',
    heroB: '#356647',
    paperBg: '#f3f5ec',
    paperFg: '#243022',
    light: true,
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    desc: 'High-contrast pure grayscale',
    bg: '#090909',
    sheet: '#151515',
    surface: '#222222',
    line: '#3a3a3a',
    fg: '#f7f7f7',
    sub: '#a8a8a8',
    accent: '#f0f0f0',
    heroA: '#1a1a1a',
    heroB: '#383838',
    paperBg: '#0b0b0b',
    paperFg: '#e6e6e6',
    light: false,
  },
]

export const BUILT_IN_PAPERS = {
  Night: ['#141a1d', '#d5dedd'],
  Black: ['#000000', '#c9cecf'],
  Paper: ['#faf9f6', '#22262a'],
  Sepia: ['#f1e4ca', '#453524'],
  Mist: ['#dfede7', '#243a30'],
  Parchment: ['#f6ebd2', '#3a2b1a'],
  Midnight: ['#111629', '#d9e1f8'],
  Forest: ['#121d17', '#d2e2d8'],
  Espresso: ['#1d1612', '#e4d5c6'],
  Slate: ['#232830', '#d8dee9'],
}

export const UI_FONTS = {
  DM: 'DM, sans-serif',
  News: 'News, serif',
  Literata: 'Literata, serif',
  Atkinson: 'Atkinson, sans-serif',
  System: 'system-ui, -apple-system, Roboto, sans-serif',
  Mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
}

export const UI_FONT_LABELS = {
  DM: 'DM Sans',
  News: 'Newsreader',
  Literata: 'Literata',
  Atkinson: 'Atkinson',
  System: 'System',
  Mono: 'Monospace',
}

export const HEADING_FONTS = {
  News: 'News, serif',
  Literata: 'Literata, serif',
  DM: 'DM, sans-serif',
  Atkinson: 'Atkinson, sans-serif',
  System: 'system-ui, -apple-system, Roboto, sans-serif',
}

export const CORNER_STYLES = {
  Sharp: { card: '8px', ctrl: '7px', pill: '8px', sheet: '14px', cover: '4px' },
  Balanced: { card: '17px', ctrl: '12px', pill: '99px', sheet: '25px', cover: '10px' },
  Rounded: { card: '24px', ctrl: '16px', pill: '99px', sheet: '30px', cover: '14px' },
}

export const LAUNCHER_ICONS = [
  { id: 'default', name: 'Default', bg: '#122825', pages: '#9AE7CB', leaf: '#F2FFE7' },
  { id: 'obsidian', name: 'Obsidian', bg: '#0B0B0D', pages: '#F5C451', leaf: '#FFF7D6' },
  { id: 'midnight', name: 'Midnight', bg: '#111834', pages: '#94BFFF', leaf: '#EAF2FF' },
  { id: 'forest', name: 'Forest', bg: '#122419', pages: '#7EE0A6', leaf: '#E9FFE8' },
  { id: 'crimson', name: 'Crimson', bg: '#2B1019', pages: '#FF9EAE', leaf: '#FFF0F3' },
  { id: 'linen', name: 'Linen', bg: '#F4EDE0', pages: '#1C4B44', leaf: '#C96A3B' },
  { id: 'sunset', name: 'Sunset', bg: '#27152B', pages: '#FFB37B', leaf: '#FFF1C9' },
  { id: 'mono', name: 'Mono', bg: '#141414', pages: '#EAEAEA', leaf: '#FFFFFF' },
]

export function hexNormalize(value, fallback = '#101416') {
  const s = String(value || '').trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(s)) {
    return (
      '#' +
      s
        .split('')
        .map((c) => c + c)
        .join('')
        .toLowerCase()
    )
  }
  if (/^[0-9a-fA-F]{6}$/.test(s)) return '#' + s.toLowerCase()
  return fallback
}

export function hexToRgb(hex) {
  const h = hexNormalize(hex, '#000000').slice(1)
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

export function rgbToHex(r, g, b) {
  const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  return '#' + c(r) + c(g) + c(b)
}

export function mix(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA)
  const [r2, g2, b2] = hexToRgb(hexB)
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t)
}

export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(hexA, hexB) {
  const l1 = luminance(hexA)
  const l2 = luminance(hexB)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

export function isLightColor(hex) {
  return luminance(hex) > 0.34
}

export function bestTextOn(bgHex) {
  const dark = '#0b1412'
  const light = '#ffffff'
  return contrastRatio(bgHex, dark) >= contrastRatio(bgHex, light) ? dark : light
}

export function deriveThemeFromBase(bgHex, accentHex = '#9be6cf') {
  const bg = hexNormalize(bgHex, '#101416')
  const accent = hexNormalize(accentHex, '#9be6cf')
  const light = isLightColor(bg)
  if (light) {
    return {
      bg,
      sheet: mix(bg, '#ffffff', 0.65),
      surface: mix(bg, '#000000', 0.06),
      line: mix(bg, '#000000', 0.16),
      fg: mix(bg, '#0d1114', 0.88),
      sub: mix(bg, '#0d1114', 0.62),
      heroA: mix(accent, '#0c1518', 0.68),
      heroB: mix(accent, '#102124', 0.48),
      paperBg: bg,
      paperFg: mix(bg, '#141414', 0.86),
      light: true,
    }
  }
  return {
    bg,
    sheet: mix(bg, '#ffffff', 0.065),
    surface: mix(bg, '#ffffff', 0.12),
    line: mix(bg, '#ffffff', 0.21),
    fg: mix(bg, '#ffffff', 0.93),
    sub: mix(bg, '#ffffff', 0.64),
    heroA: mix(bg, accent, 0.18),
    heroB: mix(bg, accent, 0.36),
    paperBg: bg,
    paperFg: mix(bg, '#ffffff', 0.84),
    light: false,
  }
}

export function getAllThemes(prefs) {
  const list = Object.entries(BUILT_IN_THEMES).map(([id, t]) => ({ id, name: id, custom: false, ...t }))
  for (const t of prefs.customThemes || []) {
    if (t && t.id && t.name) list.push({ ...t, custom: true })
  }
  return list
}

export function getAllPalettes(prefs) {
  const list = BUILT_IN_PALETTES.map((p) => ({ ...p, custom: false }))
  for (const p of prefs.customPalettes || []) {
    if (p && p.id && p.name) list.push({ ...p, custom: true })
  }
  return list
}

export function resolveTheme(prefs) {
  const allThemes = getAllThemes(prefs)
  const allPalettes = getAllPalettes(prefs)
  const activePalette = prefs.palette ? allPalettes.find((p) => p.id === prefs.palette) : null
  const themeEntry =
    activePalette ||
    allThemes.find((t) => t.id === prefs.theme) ||
    allThemes[0]
  const bg = hexNormalize(themeEntry.bg, '#101416')
  const light = typeof themeEntry.light === 'boolean' ? themeEntry.light : isLightColor(bg)
  const sheet = hexNormalize(themeEntry.sheet, light ? '#ffffff' : '#191f22')
  const surface = hexNormalize(themeEntry.surface, light ? '#e8eef3' : '#222a2d')
  const line = hexNormalize(themeEntry.line, light ? '#d2dce3' : '#343e42')
  const fg = hexNormalize(themeEntry.fg, light ? '#19232f' : '#f2f6f5')
  const sub = hexNormalize(themeEntry.sub, light ? '#4b596c' : '#a6b2b6')

  let accent
  const hasLockedAccent =
    prefs.paletteAccentLocked !== false &&
    ((activePalette && activePalette.accent) || (!activePalette && themeEntry.custom && themeEntry.useThemeAccent && themeEntry.accent))
  if (hasLockedAccent) {
    accent = hexNormalize(activePalette ? activePalette.accent : themeEntry.accent, '#9be6cf')
  } else if (prefs.accent === 'Custom') {
    accent = hexNormalize(prefs.customAccent, '#9be6cf')
  } else {
    const pair = BUILT_IN_ACCENTS[prefs.accent] || BUILT_IN_ACCENTS.Mint
    accent = pair[light ? 1 : 0]
  }
  const on = bestTextOn(accent)

  const defaultHeroA = themeEntry.heroA ? hexNormalize(themeEntry.heroA) : mix(accent, '#0a1418', 0.72)
  const defaultHeroB = themeEntry.heroB ? hexNormalize(themeEntry.heroB) : mix(accent, '#10252a', 0.5)
  const heroA = defaultHeroA
  const heroB = defaultHeroB
  const heroMid = mix(heroA, heroB, 0.5)
  const heroLight = isLightColor(heroMid)
  const heroFg = heroLight ? '#131b1f' : '#ffffff'
  const heroSub = heroLight ? '#304048' : '#e3efeb'
  const heroAccent = heroLight ? mix(accent, '#0c201b', 0.45) : mix(accent, '#ffffff', 0.25)
  const heroOn = bestTextOn(heroAccent)

  const paperBg = themeEntry.paperBg ? hexNormalize(themeEntry.paperBg) : bg
  const paperFg = themeEntry.paperFg ? hexNormalize(themeEntry.paperFg) : fg

  return {
    id: themeEntry.id,
    name: themeEntry.name,
    bg,
    sheet,
    surface,
    line,
    fg,
    sub,
    accent,
    on,
    heroA,
    heroB,
    heroFg,
    heroSub,
    heroAccent,
    heroOn,
    paperBg,
    paperFg,
    light,
  }
}

export function applyTheme(prefs) {
  const t = resolveTheme(prefs)
  const doc = document.documentElement
  doc.dataset.theme = t.id
  doc.dataset.cardStyle = prefs.cardStyle || 'Subtle'
  doc.dataset.density = prefs.density || 'Comfortable'
  doc.style.colorScheme = t.light ? 'light' : 'dark'
  doc.style.setProperty('--bg', t.bg)
  doc.style.setProperty('--sheet', t.sheet)
  doc.style.setProperty('--surface', t.surface)
  doc.style.setProperty('--line', t.line)
  doc.style.setProperty('--fg', t.fg)
  doc.style.setProperty('--sub', t.sub)
  doc.style.setProperty('--accent', t.accent)
  doc.style.setProperty('--on', t.on)
  doc.style.setProperty('--hero-a', t.heroA)
  doc.style.setProperty('--hero-b', t.heroB)
  doc.style.setProperty('--hero-fg', t.heroFg)
  doc.style.setProperty('--hero-sub', t.heroSub)
  doc.style.setProperty('--hero-accent', t.heroAccent)
  doc.style.setProperty('--hero-on', t.heroOn)
  doc.style.setProperty('--ui-font', UI_FONTS[prefs.uiFont] || UI_FONTS.DM)
  doc.style.setProperty('--heading-font', HEADING_FONTS[prefs.headingFont] || HEADING_FONTS.News)

  const corners = CORNER_STYLES[prefs.corners] || CORNER_STYLES.Balanced
  doc.style.setProperty('--r-card', corners.card)
  doc.style.setProperty('--r-ctrl', corners.ctrl)
  doc.style.setProperty('--r-pill', corners.pill)
  doc.style.setProperty('--r-sheet', corners.sheet)
  doc.style.setProperty('--r-cover', corners.cover)
  doc.style.fontSize = (prefs.ui || 100) + '%'
  return t
}

export function previewLogoSvg(iconDef, size = 40) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 108 108"><rect width="108" height="108" rx="26" fill="${iconDef.bg}"/><g transform="translate(54 57) scale(0.92) translate(-54 -54)"><path fill="${iconDef.pages}" d="M24,35Q42,35 51,45L51,79Q41,69 24,69Z M57,45Q66,35 84,35L84,69Q67,69 57,79Z"/><path fill="${iconDef.leaf}" d="M54,40Q49,23 72,20Q69,36 54,40Z"/></g></svg>`
}
