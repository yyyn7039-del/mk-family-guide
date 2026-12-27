import { build } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

// Bundle all data, fonts and UI. No CDN, cookies, service workers, tracking or network fallback.
const outDir = 'dist-portable'
await build({
  mode: 'portable',
  base: './',
  build: {
    outDir,
    chunkSizeWarningLimit: 1100,
    emptyOutDir: true,
    assetsInlineLimit: 10_000_000,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const base = resolve(outDir)
const data = (path: string) => readFile(resolve(base, path), 'utf8')
let html = await data('index.html')
const script = html.match(/<script [^>]*src="([^"]+)"[^>]*><\/script>/)
const style = html.match(/<link rel="stylesheet" [^>]*href="([^"]+)"[^>]*>/)
if (!script || !style) throw Error('Missing bundle files')
const js = (await data(script[1])).replace(/<\/script/gi, '<\\/script')
const css = await data(style[1])
if (/url\(["']?(?:\.\/|\/|https?:)/i.test(css)) throw Error('External font or asset')
const icon = Buffer.from(await data('brand.svg')).toString('base64')
html = html
  .replace(style[0], () => '<style>' + css + '</style>')
  .replace(script[0], '')
  .replace(/href="[^"]*brand\.svg"/, 'href="data:image/svg+xml;base64,' + icon + '"')
  .replace('</body>', () => '<script type="module">' + js + '</script></body>')
html = html.replace(
  '<head>',
  `<head><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'">`
)
await mkdir('portable', { recursive: true })
await writeFile('portable/index.html', html)
console.log('portable/index.html · ' + Math.round(Buffer.byteLength(html) / 1024) + ' KB')
