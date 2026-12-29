const fs = require('node:fs'),
  path = require('node:path')
const dest = 'app/src/main/assets/vendor/'
function copy(name, file, to) {
  const src = 'node_modules/' + name + '/'
  fs.mkdirSync(path.dirname(dest + to), { recursive: true })
  fs.cpSync(src + file, dest + to, { recursive: true })
}
for (const name of ['pdf', 'pdf.worker']) copy('pdfjs-dist', 'legacy/build/' + name + '.min.mjs', name + '.mjs')
for (const name of ['cmaps', 'standard_fonts', 'wasm', 'LICENSE']) copy('pdfjs-dist', name, name)
copy('fflate', 'umd/index.js', 'zip.js')
copy('fflate', 'LICENSE', 'zip-license.txt')
for (const name of ['dm-sans', 'newsreader', 'literata', 'atkinson-hyperlegible']) {
  const fixed = name.includes('atkinson')
  const source = '@fontsource' + (fixed ? '' : '-variable') + '/' + name
  copy(source, 'files/' + name + '-latin-' + (fixed ? '400' : 'wght') + '-normal.woff2', name + '.woff2')
  copy(source, 'LICENSE', name + '-license.txt')
}
