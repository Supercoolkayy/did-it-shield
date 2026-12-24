import { readFile, writeFile, rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { notices } from './licences.mjs'
const root = 'portable'
let html = await readFile(join(root, 'index.html'), 'utf8')
const js = /<script [^>]*src="\.\/(assets\/[\w.-]+\.js)"[^>]*><\/script>/
const css = /<link [^>]*href="\.\/(assets\/[\w.-]+\.css)"[^>]*>/
async function asset(regex) {
  const filename = html.match(regex)?.[1]
  if (!filename) throw new Error('Expected one local asset.')
  return readFile(join(root, filename), 'utf8')
}
const code = (await asset(js)).replace(/<\/script/gi, '<\\/script')
const style = await asset(css)
const digest = createHash('sha256').update(code.replaceAll('\r\n', '\n')).digest('base64')
const policy = `default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'sha256-${digest}'; connect-src 'none'; form-action 'none'; base-uri 'none'`
html = html
  .replace(js, '')
  .replace(css, () => '<style>' + style + '</style>')
  .replace('<head>', () => '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '">')
  .replace('</body>', () => '<script type="module">' + code + '</script></body>')
const credits = await notices()
if (credits.includes('-->')) throw new Error('Invalid comment in license text')
await writeFile(join(root, 'Did-It-Shield.html'), html + '\n<!--\n' + credits + '\n-->\n')
await rm(join(root, 'assets'), { recursive: true })
await rm(join(root, 'index.html'))
