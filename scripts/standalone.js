import { mkdir, writeFile } from 'node:fs/promises'
import { build } from 'vite'

// Use the normal production entry and inline the font, artwork, shaders and WASM.
const { output } = await build({ build: { write: false, assetsInlineLimit: 8_000_000 } })
const script = output.find(file => file.type === 'chunk' && file.isEntry)
const styles = output.find(file => file.fileName.endsWith('.css'))
const page = output.find(file => file.fileName === 'index.html')
if (!script || !styles || !page || output.length !== 3) {
  throw new Error('Standalone build expects a single script, stylesheet and HTML entry.')
}

// Use replacement functions so dollar signs in the generated code stay literal.
const html = page.source
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + styles.source + '</style>')
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace('</body>', () => '<script type="module">' + script.code.replace(/<\/script/gi, '<\\/script') + '</script></body>')
if (html.includes(script.fileName) || html.includes(styles.fileName) || !html.includes('<style>')) {
  throw new Error('Vite output still references external files.')
}
await mkdir('.vite', { recursive: true })
await writeFile('.vite/DEADFUEL.html', html)
console.log('Open .vite/DEADFUEL.html in a desktop browser.')
