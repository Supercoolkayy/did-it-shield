import type { Hex } from 'viem'

export type Chain = 'bsc' | 'other' | 'missing' | 'invalid'

export class Review extends Error {
  readonly chain?: Chain
  constructor(message: string, chain?: Chain) {
    super(message)
    this.chain = chain
  }
}

// Use only static messages here. They can be displayed directly even for hostile files.
export function check(condition: unknown, reason: string, chain?: Chain): asserts condition {
  if (!condition) throw new Review(reason, chain)
}

type RecordValue = Record<string, unknown>

function object(value: unknown): value is RecordValue {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function chainClaim(obj: RecordValue): Chain {
  if (!('chainId' in obj)) return 'missing'
  const id = obj.chainId
  if (typeof id === 'number' && Number.isSafeInteger(id) && id >= 0) return id === 56 ? 'bsc' : 'other'
  check(
    typeof id === 'string' && /^(?:0x(?:0|[1-9a-fA-F][0-9a-fA-F]{0,63})|0|[1-9][0-9]{0,77})$/.test(id),
    'The receipt has an invalid chain ID. Get a fresh BSC receipt.',
    'invalid',
  )
  return BigInt(id) === 56n ? 'bsc' : 'other'
}

// A receipt or an individual log cannot also be an RPC response.
function rejectNestedEnvelope(obj: RecordValue) {
  check(
    !('result' in obj || 'error' in obj || 'jsonrpc' in obj),
    'The file contains nested or conflicting RPC fields. Export a single receipt.',
    'invalid',
  )
}

export function unwrap(input: unknown) {
  check(
    object(input),
    'Expected a receipt object or a JSON-RPC result. Choose a transaction receipt file.',
  )
  const envelope = 'result' in input
  if (envelope) checkRemoved(input)
  check(
    !('error' in input) && (!('jsonrpc' in input) || (input.jsonrpc === '2.0' && envelope)),
    'This RPC response contains an error or an invalid envelope. Export a successful receipt lookup.',
  )
  check(
    !envelope ||
      ![
        'logs',
        'status',
        'transactionHash',
        'blockHash',
        'blockNumber',
        'transactionIndex',
        'from',
        'to',
        'contractAddress',
        'logsBloom',
        'gasUsed',
        'cumulativeGasUsed',
      ].some((k) => k in input),
    'The file mixes receipt and envelope fields. Export one unmodified RPC result.',
  )
  const raw = envelope ? input.result : input
  check(
    object(raw),
    'This result has no receipt. Check the transaction status with the original provider.',
  )
  rejectNestedEnvelope(raw)

  const outer = chainClaim(input)
  const inner = chainClaim(raw)
  const chain: Chain =
    outer === 'other' || inner === 'other' ? 'other' : inner === 'bsc' ? inner : outer
  return { raw, chain }
}

function hex(value: unknown, reason: string, size?: number): Hex {
  check(
    typeof value === 'string' &&
      (size === undefined || value.length === 2 + 2 * size) &&
      /^0x(?:[0-9a-fA-F]{2})*$/.test(value),
    reason,
  )
  return value.toLowerCase() as Hex
}

function identity(value: unknown, reason: string): Hex {
  const hash = hex(value, reason, 32)
  check(!/^0x0+$/.test(hash), reason)
  return hash
}

function quantity(value: unknown, reason: string): bigint {
  check(typeof value === 'string' && /^0x(?:0|[1-9a-fA-F][0-9a-fA-F]{0,63})$/.test(value), reason)
  return BigInt(value)
}

function checkRemoved(obj: RecordValue) {
  check(
    !('removed' in obj) || obj.removed === false,
    'A removal flag is set or invalid. Check the latest receipt on BSC.',
  )
}

export interface Log {
  index: number
  emitter: Hex
  topics: [Hex, ...Hex[]]
  data: Hex
}

export function validate(raw: RecordValue) {
  checkRemoved(raw)
  check(
    raw.status === '0x0' || raw.status === '0x1',
    'The receipt lacks a valid mined status. Check the original RPC receipt.',
  )
  const txHash = identity(
    raw.transactionHash,
    'The transaction hash is missing or malformed. Check the original receipt.',
  )
  const blockHash = identity(
    raw.blockHash,
    'The block hash is missing or malformed. Check the original receipt.',
  )
  const block = quantity(
    raw.blockNumber,
    'The block number is missing or malformed. Check whether this was mined.',
  )
  const position = quantity(
    raw.transactionIndex,
    'The transaction index is missing or malformed. Export a complete receipt.',
  )
  const submitter = hex(
    raw.from,
    'The submitting address is missing or malformed. Check the original receipt.',
    20,
  )
  const target =
    raw.to === null
      ? null
      : hex(raw.to, 'The target address is missing or malformed. Check the original receipt.', 20)
  if (raw.contractAddress != null) {
    hex(
      raw.contractAddress,
      'The contract creation address is malformed. Export a complete receipt.',
      20,
    )
    check(
      target === null,
      'This receipt claims both a direct call and a contract creation. Check the original receipt.',
    )
  }
  check(Array.isArray(raw.logs), 'The logs are missing or malformed. Export a complete receipt.')
  check(
    raw.logs.length <= 128,
    'This bundle has more logs than the supported patterns. Check it in a BSC explorer.',
  )

  let last: number | undefined
  let timestamp: bigint | undefined
  const logs: Log[] = []
  for (const entry of raw.logs) {
    check(object(entry), 'A log is malformed. Export a complete receipt.')
    rejectNestedEnvelope(entry)
    checkRemoved(entry)
    check(
      chainClaim(entry) !== 'other',
      'A log specifies a different network. Verify the network at the source.',
      'other',
    )
    const mismatch = 'A log does not belong to this transaction and block. Export one complete receipt.'
    check(
      hex(entry.transactionHash, mismatch, 32) === txHash &&
        hex(entry.blockHash, mismatch, 32) === blockHash &&
        quantity(entry.transactionIndex, mismatch) === position &&
        quantity(entry.blockNumber, mismatch) === block,
      mismatch,
    )
    if ('blockTimestamp' in entry) {
      const time = quantity(
        entry.blockTimestamp,
        'A log has a malformed timestamp. Check the original receipt.',
      )
      check(
        timestamp === undefined || time === timestamp,
        'The logs disagree on block time. Check the original receipt.',
      )
      timestamp = time
    }
    const index = Number(
      quantity(entry.logIndex, 'A log index is missing or malformed. Export a complete receipt.'),
    )
    check(
      Number.isSafeInteger(index) && (last === undefined || index === last + 1),
      'Log indices repeat, skip or arrive out of order. Check the complete receipt.',
    )
    last = index
    const emitter = hex(entry.address, 'A log emitter is malformed. Check the original receipt.', 20)
    const malformedTopic = 'A log has missing or malformed topics. Check the original receipt.'
    check(
      Array.isArray(entry.topics) && entry.topics.length > 0 && entry.topics.length <= 4,
      malformedTopic,
    )
    const topics: [Hex, ...Hex[]] = [
      hex(entry.topics[0], malformedTopic, 32),
      ...Array.from(entry.topics.slice(1), (value) => hex(value, malformedTopic, 32)),
    ]
    const data = hex(entry.data, 'A log contains invalid data bytes. Check the original receipt.')
    logs.push({ emitter, index, topics, data })
  }
  return {
    identity: { txHash, blockHash, block, submitter },
    logs,
    target,
    reverted: raw.status === '0x0',
  }
}
