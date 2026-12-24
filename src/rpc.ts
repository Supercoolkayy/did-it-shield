import { readJSON } from './core/json'

/** The only external request path. Call after consent, never from a file review. */
export const ENDPOINT = 'https://bsc-dataseed.bnbchain.org/'
const MAX_BYTES = 256 * 1024
const TIMEOUT_MS = 15_000

const errors = {
  invalid: 'Enter the full hash, starting with 0x followed by 64 hexadecimal characters.',
  wrongChain:
    'The provider returned a different network. Check for BNB Smart Chain (56) in your wallet.',
  pending: 'Pending on this provider. Check again once the transaction appears in a block.',
  notFound: 'The provider couldn’t find this transaction. Check the hash and network in your wallet.',
  mined: 'The transaction is in a block, but the provider has no receipt yet. Check again later.',
  unavailable: 'BSC RPC unavailable. Check your connection or open a saved receipt.',
  rateLimited: 'The BSC provider is limiting requests. Wait a few minutes or open a saved receipt.',
  stale: 'The provider’s block records are out of date or don’t match. Check again later.',
  ambiguous: 'The provider’s records are incomplete or don’t match. Check the original receipt.',
  tooLarge: 'The response exceeded 256 KiB. Open a saved copy of the receipt if you have one.',
  timeout: 'The BSC lookup timed out. Check your connection or open a saved receipt.',
  cancelled: 'Lookup cancelled.',
}

type Code = keyof typeof errors
type Failure = { ok: false; code: Code; message: string }
export type LiveResult =
  { ok: true; receipt: unknown; checkedAt: string; confirmations: bigint } | Failure

const failure = (code: Code): Failure => ({ ok: false, code, message: errors[code] })
class RpcProblem extends Error {
  readonly code: Code
  constructor(code: Code) {
    super(code)
    this.code = code
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^0x[0-9a-fA-F]{64}$/.test(value)
}

function sameHash(value: unknown, expected: string) {
  return isHash(value) && value.toLowerCase() === expected.toLowerCase()
}

function quantity(value: unknown): value is string {
  return typeof value === 'string' && /^0x(?:0|[1-9a-fA-F][0-9a-fA-F]{0,63})$/.test(value)
}

// Limit the decoded body as well as Content-Length. Servers may use chunking or compression.
async function readBody(response: Response): Promise<unknown> {
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new RpcProblem('tooLarge')
  if (!response.body) throw new RpcProblem('ambiguous')
  const reader = response.body.getReader()
  const buffer = new Uint8Array(MAX_BYTES)
  let length = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.length > MAX_BYTES) throw new RpcProblem('tooLarge')
      buffer.set(value, length)
      length += value.length
    }
  } finally {
    reader.releaseLock()
  }
  try {
    return readJSON(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)))
  } catch {
    throw new RpcProblem('ambiguous')
  }
}

type Method =
  | 'eth_chainId'
  | 'eth_getTransactionReceipt'
  | 'eth_getTransactionByHash'
  | 'eth_getBlockByNumber'
  | 'eth_blockNumber'

function provider(signal: AbortSignal) {
  let sequence = 0
  return async (method: Method, params: unknown[] = []): Promise<unknown> => {
    signal.throwIfAborted()
    const id = ++sequence
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal,
    })
    if (response.status === 429) throw new RpcProblem('rateLimited')
    if (!response.ok) throw new RpcProblem('unavailable')
    const msg = await readBody(response)
    signal.throwIfAborted()
    if (!object(msg) || msg.jsonrpc !== '2.0' || msg.id !== id) throw new RpcProblem('ambiguous')
    if ('error' in msg) {
      if ('result' in msg || !object(msg.error)) throw new RpcProblem('ambiguous')
      if (msg.error.code === 429 || msg.error.code === -32005) throw new RpcProblem('rateLimited')
      throw new RpcProblem('unavailable')
    }
    if (!('result' in msg)) throw new RpcProblem('ambiguous')
    return msg.result
  }
}

function checkChain(value: unknown) {
  if (!quantity(value)) throw new RpcProblem('ambiguous')
  if (BigInt(value) !== 56n) throw new RpcProblem('wrongChain')
}

function missingReceipt(tx: unknown, hash: string): Failure {
  if (tx === null) return failure('notFound')
  if (!object(tx) || !sameHash(tx.hash, hash)) return failure('ambiguous')
  if ('chainId' in tx) checkChain(tx.chainId)
  if (tx.blockNumber === null && tx.blockHash === null && tx.transactionIndex === null) {
    return failure('pending')
  }
  return isHash(tx.blockHash) && quantity(tx.blockNumber) && quantity(tx.transactionIndex)
    ? failure('mined')
    : failure('ambiguous')
}

async function observe(hash: string, signal: AbortSignal): Promise<LiveResult> {
  const rpc = provider(signal)
  checkChain(await rpc('eth_chainId'))
  const receipt = await rpc('eth_getTransactionReceipt', [hash])
  if (receipt === null) return missingReceipt(await rpc('eth_getTransactionByHash', [hash]), hash)
  if (
    !object(receipt) ||
    !sameHash(receipt.transactionHash, hash) ||
    !isHash(receipt.blockHash) ||
    !quantity(receipt.blockNumber) ||
    !quantity(receipt.transactionIndex)
  )
    return failure('ambiguous')
  if ('chainId' in receipt) checkChain(receipt.chainId)

  const block = await rpc('eth_getBlockByNumber', [receipt.blockNumber, false])
  if (block === null) return failure('stale')
  if (!object(block) || !quantity(block.number) || !isHash(block.hash)) return failure('ambiguous')
  const height = BigInt(receipt.blockNumber)
  if (BigInt(block.number) !== height || !sameHash(block.hash, receipt.blockHash))
    return failure('stale')
  const txs: unknown = block.transactions
  const index = BigInt(receipt.transactionIndex)
  if (
    !Array.isArray(txs) ||
    index >= BigInt(txs.length) ||
    !sameHash(txs[Number(index)], hash) ||
    txs.filter((tx) => sameHash(tx, hash)).length !== 1
  )
    return failure('ambiguous')

  const head = await rpc('eth_blockNumber')
  if (!quantity(head)) return failure('ambiguous')
  if (BigInt(head) < height) return failure('stale')
  // Count the inclusion block. Depth is not a finality attestation.
  return {
    ok: true,
    receipt,
    checkedAt: new Date().toISOString(),
    confirmations: BigInt(head) - height + 1n,
  }
}

export async function lookup(hash: string, signal: AbortSignal): Promise<LiveResult> {
  if (!isHash(hash)) return failure('invalid')
  if (signal.aborted) return failure('cancelled')
  const pending = new AbortController()
  const cancel = () => pending.abort()
  signal.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, TIMEOUT_MS)
  try {
    const result = await observe(hash, pending.signal)
    pending.signal.throwIfAborted()
    return result
  } catch (error) {
    if (signal.aborted) return failure('cancelled')
    if (pending.signal.aborted) return failure('timeout')
    // Provider and browser errors may include the hash. Never relay their text.
    return failure(error instanceof RpcProblem ? error.code : 'unavailable')
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
    pending.abort()
  }
}
