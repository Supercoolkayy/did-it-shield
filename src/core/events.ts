import {
  decodeAbiParameters,
  decodeEventLog,
  encodeAbiParameters,
  parseAbi,
  parseAbiParameters,
  toEventSelector,
} from 'viem'
import { check, Review, type Log } from './validation'

export const ADAPTER = '0x96f77c57a9fd3c3bd9fa249ded3d81335bfd053b'
export const FORWARDER = '0x4902fdf89caa9f5957892367fe6ef2fa65daa607'
const USDT = '0x55d398326f99059ff775485246999027b3197955'
const USDC = '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d'

export function asset(address: string) {
  if (address === USDT) return 'USDT'
  if (address === USDC) return 'USDC'
  throw new Review(
    'Unsupported token. Check the token contract in a BSC explorer. Only the listed USDT and USDC contracts are supported.',
  )
}

// Only these event versions are recognized. An unknown topic anywhere in a
// bundle prevents a positive result, including topics from a known proxy.
const abi = parseAbi([
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Wrapped(address indexed token, address indexed from, uint128 amount)',
  'event Unwrapped(address indexed token, address indexed to, uint128 amount)',
  'event TransactionExecuted(bytes32 indexed transactionId)',
  'event ForwarderCallExecuted(address indexed untrustedForwarder, bytes input, bytes output)',
  'event ResourcePayload(bytes32 indexed tag, uint256 index, bytes blob)',
  'event DiscoveryPayload(bytes32 indexed tag, uint256 index, bytes blob)',
  'event ActionExecuted(bytes32 actionTreeRoot, bytes32[] nullifiers, bytes32[] consumedLogicRefs, bytes32[] commitments, bytes32[] createdLogicRefs)',
  'event CommitmentTreeRootAdded(bytes32 root)',
])
const selectors = new Map(abi.map((item) => [toEventSelector(item), item]))
const payload = parseAbiParameters('uint256, bytes')
const forwarded = parseAbiParameters('bytes, bytes')
const wrap = parseAbiParameters(
  'uint8, address, uint128, uint256, uint256, address, bytes32, bytes32, bytes32, uint8',
)
const unwrap = parseAbiParameters('uint8, address, uint128, address')
const malformed = 'An event does not match its ABI. Check the original, unedited receipt.'
const unrecognized =
  'Unrecognized event or contract version. Check the contract and logs in a BSC explorer.'

/** Check offsets and sizes before reading any dynamic arrays. */
function checkAction(log: Log) {
  const words = log.data.slice(2).match(/.{64}/g)
  check(words && log.data.length === 2 + 64 * words.length && words.length <= 19, malformed)
  let offset = 5
  for (let i = 1; i <= 4; i++) {
    check(words[i] === (32 * offset).toString(16).padStart(64, '0') && words[offset], malformed)
    const count = Number('0x' + words[offset])
    check(count >= 1 && count <= 3, unrecognized)
    offset += 1 + count
  }
  check(offset === words.length, malformed)
}

function decode(log: Log) {
  const { topics, data, emitter } = log
  const item = selectors.get(topics[0])
  check(item, unrecognized)
  const indexed = item.inputs.filter((field) => 'indexed' in field && field.indexed)
  check(topics.length === indexed.length + 1, malformed)
  indexed.forEach((field, i) => {
    if (field.type === 'address') check(/^0x0{24}[0-9a-f]{40}$/.test(topics[i + 1]!), malformed)
  })

  const name = item.name
  if (name === 'Transfer' || name === 'Approval') {
    check(data.length === 66, malformed)
    asset(emitter)
  } else if (name === 'Wrapped' || name === 'Unwrapped') {
    check(
      emitter === FORWARDER,
      'The movement event came from a different forwarder. Verify the contract address.',
    )
    check(/^0x0{32}[0-9a-f]{32}$/.test(data), malformed)
  } else {
    check(
      emitter === ADAPTER,
      'The execution logs came from a different adapter. Verify the contract address.',
    )
    if (name === 'TransactionExecuted') check(data === '0x', malformed)
    if (name === 'CommitmentTreeRootAdded') check(data.length === 66, malformed)
    if (name === 'ActionExecuted') checkAction(log)
    if (name === 'ResourcePayload' || name === 'DiscoveryPayload')
      check(data.length === (name === 'ResourcePayload' ? 898 : 386), unrecognized)
    if (name === 'ForwarderCallExecuted')
      check(data.length === 898 || data.length === 514, unrecognized)
  }
  const e = decodeEventLog({ abi, data, topics, strict: true })
  const base = { index: log.index, emitter }
  switch (e.eventName) {
    case 'Transfer':
      return {
        ...base,
        name: e.eventName,
        from: e.args.from.toLowerCase(),
        to: e.args.to.toLowerCase(),
        value: e.args.value,
      }
    case 'Approval':
      return {
        ...base,
        name: e.eventName,
        from: e.args.owner.toLowerCase(),
        to: e.args.spender.toLowerCase(),
        value: e.args.value,
      }
    case 'Wrapped':
      return {
        ...base,
        name: e.eventName,
        token: e.args.token.toLowerCase(),
        from: e.args.from.toLowerCase(),
        value: e.args.amount,
      }
    case 'Unwrapped':
      return {
        ...base,
        name: e.eventName,
        token: e.args.token.toLowerCase(),
        to: e.args.to.toLowerCase(),
        value: e.args.amount,
      }
    case 'TransactionExecuted':
      return { ...base, name: e.eventName }
    case 'CommitmentTreeRootAdded':
      return { ...base, name: e.eventName }
    case 'ActionExecuted':
      check(
        e.args.nullifiers.length === e.args.consumedLogicRefs.length &&
          e.args.commitments.length === e.args.createdLogicRefs.length,
        malformed,
      )
      return {
        ...base,
        name: e.eventName,
        root: e.args.actionTreeRoot,
        commitments: e.args.commitments,
      }
    case 'ResourcePayload':
    case 'DiscoveryPayload':
      check(
        e.args.index === 0n && encodeAbiParameters(payload, [e.args.index, e.args.blob]) === data,
        malformed,
      )
      return { ...base, name: e.eventName, tag: e.args.tag }
    case 'ForwarderCallExecuted': {
      const { input, output, untrustedForwarder } = e.args
      check(
        untrustedForwarder.toLowerCase() === FORWARDER,
        'The adapter called a different forwarder. Verify the forwarder address.',
      )
      check(output === '0x' && encodeAbiParameters(forwarded, [input, output]) === data, malformed)
      if (input.length === 642) {
        const args = decodeAbiParameters(wrap, input)
        const [direction, token, value, , , owner, root] = args
        check(direction === 0 && encodeAbiParameters(wrap, args) === input, malformed)
        return {
          ...base,
          name: e.eventName,
          mode: 'Wrapped' as const,
          token: token.toLowerCase(),
          value,
          wallet: owner.toLowerCase(),
          root,
        }
      }
      check(input.length === 258, malformed)
      const args = decodeAbiParameters(unwrap, input)
      const [direction, token, value, receiver] = args
      check(direction === 1 && encodeAbiParameters(unwrap, args) === input, malformed)
      return {
        ...base,
        name: e.eventName,
        mode: 'Unwrapped' as const,
        token: token.toLowerCase(),
        value,
        wallet: receiver.toLowerCase(),
      }
    }
  }
}

export function decodeLogs(logs: Log[]) {
  try {
    return logs.map(decode)
  } catch (error) {
    if (error instanceof Review) throw error
    // Library errors can contain the original receipt. Never surface them.
    throw new Review(malformed)
  }
}
