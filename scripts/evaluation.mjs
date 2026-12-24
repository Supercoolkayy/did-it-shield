// Prepare six unlabelled local-file trials using only the shipped public data.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const source = readFileSync(new URL('../src/fixtures/bsc-receipts.json', import.meta.url))
assert.equal(
  createHash('sha256').update(source).digest('hex'),
  '64b83d1a2aed17a7a3fa20374bdead63c31e16ad570431655d4b72b386d6a917',
  'The public receipt catalogue has changed. Check the original fixtures.',
)
const receipts = JSON.parse(source.toString('utf8'))
assert.ok(Array.isArray(receipts) && receipts.length === 6)
const directory = new URL('../../evaluation-receipts/', import.meta.url)
const trials = receipts.map((receipt, index) => ({
  path: new URL(`trial-${String(index + 1).padStart(2, '0')}.json`, directory),
  text: JSON.stringify(receipt),
}))

// Reconstruct the exact input bytes before writing. No labels or metadata are added.
assert.equal(`[${trials.map(({ text }) => text).join(',')}]`, source.toString('utf8'))
mkdirSync(directory, { recursive: true })
assert.ok(lstatSync(directory).isDirectory(), 'Expected a regular trial directory.')
for (const { path, text } of trials) {
  if (!existsSync(path)) continue
  if (!lstatSync(path).isFile() || readFileSync(path, 'utf8') !== text) {
    throw Error(`Existing trial differs. Move it before retrying. ${fileURLToPath(path)}`)
  }
}
for (const { path, text } of trials) {
  if (!existsSync(path)) writeFileSync(path, text, { flag: 'wx' })
  assert.equal(readFileSync(path, 'utf8'), text)
}
console.log(`Six public receipt files verified in ${fileURLToPath(directory)}`)
