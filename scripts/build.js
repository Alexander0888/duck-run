import { build } from 'vite'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { Buffer } from 'node:buffer'

// Keep a single, self-contained build for local play and subdirectory hosting.
const { output } = await build({
  base: './',
  build: {
    write: false,
    modulePreload: false,
    assetsInlineLimit: 128 * 1024,
    chunkSizeWarningLimit: 700,
  },
})
const entry = output.find(asset => asset.type === 'chunk' && asset.isEntry)
const style = output.find(asset => asset.fileName.endsWith('.css'))
const index = output.find(asset => asset.fileName === 'index.html')
if (!entry || !index || !style || entry.imports.length || entry.dynamicImports.length) {
  throw new Error('Expected an HTML page, a style sheet and a single entry script')
}
const notices = await Promise.all(['three', '@fontsource-variable/nunito', '@fontsource/russo-one']
  .map(name => readFile('node_modules/' + name + '/LICENSE', 'utf8')))

let page = index.source
  .replace(/<script[^>]*src="[^"]+\.js"[^>]*><\/script>/, () =>
    '<script type="module">' + entry.code.replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + style.source + '</style>')
  .replace('</body>', () => '<!--\n' + notices.join('\n') + '\n-->\n</body>')
for (const image of ['duck.svg', 'logo.svg']) {
  const data = await readFile('public/' + image)
  page = page.replace('./' + image, 'data:image/svg+xml;base64,' + data.toString('base64'))
}
if (/(?:href|src)="\.\/|url\(\.\//.test(page)) {
  throw new Error('Offline page still has an external asset')
}
await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', page)
console.log('dist/index.html — ' + Math.round(Buffer.byteLength(page) / 1024) + ' КиБ')
