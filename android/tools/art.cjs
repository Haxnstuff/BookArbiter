// Original vector artwork for BookArbiter's built-in editions.
const fs = require('node:fs')
let seed = 951
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const path = (d, f, attrs = '') => '<path d="' + d + '" fill="' + f + '" ' + attrs + '/>'
const circle = (x, y, r, f, a = 1) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '" opacity="' + a + '"/>'
const stroke = (d, f, w = 1, a = 1) =>
  path(d, 'none', 'stroke="' + f + '" stroke-width="' + w + '" opacity="' + a + '"')
const rect = (x, y, w, h, f) => path('M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'Z', f)
const grad = (id, list, xy = 'x2="0" y2="1"') =>
  '<linearGradient id="' +
  id +
  '" ' +
  xy +
  '>' +
  list.map((c, i) => '<stop offset="' + i / (list.length - 1) + '" stop-color="' + c + '"/>').join('') +
  '</linearGradient>'
const sky = (w, h, n) =>
  many(n, () => circle(rand() * w, rand() * h, 0.5 + rand() * 1.5, '#fcffdf', 0.3 + rand() * 0.7))
function write(name, w, h, art) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" width="' +
    w +
    '" height="' +
    h +
    '">' +
    art +
    '</svg>'
  fs.writeFileSync('app/src/main/assets/' + name + '.svg', svg.replace(/(\d+\.\d)\d+/g, '$1'))
}
function coast() {
  const ink = '#081f26',
    ivory = '#fff6ce'
  let s =
    '<defs>' +
    grad('air', ['#11343f', '#23616a', '#7eb8aa', '#efdcac']) +
    grad('ocean', ['#397f7a', '#1e545d', '#0c2936']) +
    grad('beam', ['#fbffe404', '#fff9c9a6'], 'x2="1" y2="0"') +
    '</defs>'
  s += rect(0, 0, 760, 280, 'url(#air)') + sky(760, 220, 116)
  s += circle(590, 141, 103, ivory, 0.07) + circle(590, 141, 93, ivory, 0.12) + circle(590, 141, 84, ivory)
  s += many(38, () =>
    path(
      'M' + rand() * 760 + ' ' + (135 + rand() * 121) + 'l' + rand() * 145 + ' -2l-110 4Z',
      '#d4edd9',
      'opacity=".15"',
    ),
  )
  s += path('M0 232L130 212L265 242 329 222 367 227 420 214 486 235 566 216 658 197 760 179V297H0Z', '#51958b')
  s += path('M0 253L100 229 278 258 401 246 514 268 622 227 662 231 704 216 760 210V292H0Z', '#387777')
  s += rect(0, 272, 760, 188, 'url(#ocean)')
  s += many(400, () => {
    let x = 780 * rand(),
      y = 272 + rand() * 180
    return path(
      'M' + x + ' ' + y + 'l' + (5 + rand() * 73) + ' -1l-45 ' + (1 + rand() * 3) + 'Z',
      rand() > 0.5 ? '#a5e5cb' : '#051c2e',
      'opacity=".28"',
    )
  })
  s += many(65, () => {
    let x = 465 + 100 * (rand() - 0.5),
      y = 272 + rand() * 90
    return stroke('M' + x + ' ' + y + 'h' + rand() * 40, ivory, 1.3, 0.62)
  })
  s += path('M532 94L60 71 118 196 532 108Z', 'url(#beam)')
  s += path('M533 109L548 109 564 243 516 243Z', ivory) + path('M542 109L548 109 564 243 541 243Z', '#84aaa0')
  s += path('M529 140H552L555 163H526Z M523 189H558L561 210H520Z', '#b74e39')
  s += path('M542 140H552L555 163H542Z M542 189H558L561 210H542Z', '#772f2a')
  s += path('M516 113H565L555 122H526Z M525 89L540 74 556 89Z M539 67H542V80H539Z', ink)
  s += rect(526, 88, 28, 21, ink) + rect(529, 91, 21, 16, '#ffdb86') + circle(537, 99, 7, ivory)
  s += stroke('M519 114V103H562V114 M524 104V113M556 104V113M544 91V108', ink, 2)
  s += rect(534, 170, 5, 11, ink) + rect(532, 220, 7, 15, ink)
  s += path('M566 201H615V244H565Z', '#d5d3ac') + path('M560 207L574 187H609L625 207Z M602 188V175H609V193Z', ink)
  s += rect(579, 216, 8, 18, ink) + rect(596, 215, 10, 9, '#f6af6c')
  s += path(
    'M760 183L720 197 677 191 633 220 590 235 522 231 493 239 477 267 459 276 447 303 417 316 414 337 396 345 760 355Z',
    '#102e34',
  )
  s += path(
    'M415 329L421 316 450 301 460 276 482 261 494 239 521 231 606 235 516 241 494 251 518 253 484 271 472 293 449 315Z M583 258L644 221 621 259 606 263 565 307 538 315Z',
    '#437373',
  )
  s += path(
    'M403 342L443 330 479 307 522 294 548 286 523 326 579 291 622 275 661 225 714 220 760 210V460H179L299 396 335 389 360 355Z',
    ink,
  )
  s += many(46, () => {
    let x = 625 + rand() * 155,
      y = 248 - (x - 625) * 0.19,
      h = 12 + rand() * 67
    return path('M' + x + ' ' + (y - h) + 'l-6 ' + h / 2 + 'h3l-9 ' + h / 2 + 'h24l-9 -' + h / 2 + 'h3Z', ink)
  })
  s += many(60, () => {
    let x = 385 + rand() * 375,
      y = 373 - (x - 385) * 0.19 + rand() * 104
    return path('M' + x + ' ' + y + 'l-25 10 8 -8 -25 4Z', '#337172', 'opacity=".48"')
  })
  s += many(7, (i) => {
    let x = [430, 464, 399, 697, 674, 637, 448][i],
      y = [126, 162, 142, 112, 148, 166, 135][i]
    return stroke('M' + x + ' ' + y + 'q8 -2 12 5q2 -7 11 -9', ink, 2.4)
  })
  return s
}
write('coast', 760, 440, coast())
let s = rect(0, 0, 320, 480, '#182043') + sky(320, 480, 210)
const cream = '#fae4ae'
s += many(6, (i) =>
  stroke('M160 ' + (137 + i * 20) + 'a' + (134 - i * 20) + ' ' + (134 - i * 20) + ' 0 1 1 -0.1 0', cream, 1, 0.48),
)
s += many(96, (i) =>
  stroke('M160 136v' + (i % 4 ? 5 : 13), cream, 0.1)
    .replace('<path', '<path transform="rotate(' + i * 3.75 + ' 160 271)" stroke-width="1.6"')
    .replace('stroke-width="0.1"', ''),
)
s +=
  path('M160 160L168 260 226 271 168 282 160 382 152 282 94 271 152 260Z', cream) +
  circle(160, 271, 19, '#192042') +
  circle(160, 271, 14, cream)
s +=
  stroke('M40 355L84 287 64 245 160 271 229 238 266 289 247 338', cream, 2) +
  [
    [40, 355],
    [84, 287],
    [64, 245],
    [229, 238],
    [266, 289],
    [247, 338],
  ]
    .map(([x, y]) => circle(x, y, 5, cream))
    .join('')
write('atlas', 320, 480, s)
s =
  rect(0, 0, 320, 480, '#efa57d') +
  circle(160, 243, 116, '#f8d2a7') +
  circle(160, 242, 87, '#fff0c9') +
  circle(198, 223, 77, '#d35746')
for (let i = 0; i < 6; i++) {
  let d = 'M-10 ' + (283 + i * 27)
  for (let x = 0; x < 370; x += 13) d += 'L' + x + ' ' + (277 + i * 28 + Math.cos(x / 55 + i) * 24 + rand() * 7)
  s += path(d + 'V500H-10Z', ['#bc4938', '#98353a', '#78303e', '#542235', '#341f33', '#231928'][i])
}
s +=
  path('M53 213l96 19 58 -32 -35 44 -10 21 -12 -15 -26 2Z', '#fff6d5') +
  path('M150 250l57 -50 -36 42 -9 23Z', '#d38157')
write('moons', 320, 480, s)
