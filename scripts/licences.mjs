import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const read = async (path) => (await readFile(path, 'utf8')).replace(/\r\n?/g, '\n').trim()

/** Include the full production dependency tree, even packages removed by tree shaking. */
export async function notices() {
  const { packages } = JSON.parse(await read(join(root, 'package-lock.json')))
  const sections = [
    'Did It Shield? · Third-party software notices',
    'This list includes runtime dependencies. The build may use only part of a package.',
  ]

  for (const path of Object.keys(packages).sort()) {
    const entry = packages[path]
    if (!path || entry.dev) continue
    // npm marks the optional TypeScript peer of viem as production. The compiler
    // is a development tool here and no compiler code ships to the browser.
    if (path === 'node_modules/typescript' && entry.peer && !packages[''].dependencies.typescript)
      continue
    if (!path.startsWith('node_modules/') || path.split(/[\\/]/).includes('..')) {
      throw new Error(`Unexpected dependency path: ${path}`)
    }
    const dir = join(root, path)
    const { name, version } = JSON.parse(await read(join(dir, 'package.json')))
    if (version !== entry.version) throw new Error(`Install the locked version of ${name} with npm ci`)

    const files = (await readdir(dir))
      .filter((file) =>
        /^(?:licen[cs]e|copying|notice|third[-_ ]?party[-_ ]?notices?)(?:[._-].*)?$/i.test(file),
      )
      .sort()
    if (!files.length) throw new Error(`Missing license for ${name}@${version}`)
    sections.push(`=== ${name}@${version} ===`)
    for (const file of files) {
      const body = await read(join(dir, file))
      if (!body) throw new Error(`Empty ${file} for ${name}@${version}`)
      sections.push(body)
    }
  }
  return sections.join('\n\n') + '\n'
}
