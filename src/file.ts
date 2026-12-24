import { readJSON } from './core/json'
import { parseReceipt } from './core/parser'

export const limit = 256 * 1024
function backupFields(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  return Object.entries(value).some(
    ([k, v]) =>
      /^(crypto|mnemonic|private[_ -]?key|seed([_ -]?phrase)?|keystore|recovery[_ -]?phrase)$/i.test(
        k,
      ) || backupFields(v),
  )
}
export async function inspectFile(file: File) {
  if (file.size > limit) throw Error('File too large. Choose one receipt up to 256 KiB.')
  if (!/\.json$/i.test(file.name))
    throw Error('Choose a .json receipt. Never open a wallet backup here.')
  let input: unknown
  try {
    input = readJSON(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()))
  } catch {
    throw Error('Can’t read this JSON file. Export the receipt again.')
  }
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    !('transactionHash' in input || 'logs' in input || 'result' in input) ||
    backupFields(input)
  ) {
    throw Error('Choose a single transaction receipt. Never open a wallet backup here.')
  }
  return parseReceipt(input)
}
