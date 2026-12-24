import { ADAPTER, FORWARDER, asset, decodeLogs } from './events'
import { check, Review, unwrap, validate, type Chain } from './validation'

export interface Evidence {
  name: 'Transfer' | 'Approval' | 'Wrapped' | 'Unwrapped' | 'TransactionExecuted'
  index: number
  emitter: string
  from?: string
  to?: string
  value?: bigint
}

export interface Analysis {
  kind: 'deposit' | 'withdrawal' | 'approval' | 'execution' | 'reverted' | 'review'
  reason: string
  chain: Chain
  txHash?: string
  blockHash?: string
  block?: bigint
  submitter?: string
  wallet?: string
  token?: 'USDT' | 'USDC'
  amount?: bigint
  events: Evidence[]
}

const incomplete =
  'The adapter logs are incomplete or out of order. Compare the full receipt with the original BSC logs.'
const ambiguous =
  'The bundle contains multiple, conflicting or unsupported events. Review the full transaction in a BSC explorer.'

function conclude(raw: ReturnType<typeof validate>): Omit<Analysis, 'chain'> {
  if (raw.reverted) {
    check(
      raw.logs.length === 0,
      'The reverted status conflicts with surviving events. Check a fresh BSC receipt.',
    )
    return { kind: 'reverted', reason: 'This transaction reverted.', events: [] }
  }
  check(
    raw.logs.length > 0,
    'The successful receipt contains no events. Check that this is the intended transaction.',
  )
  const events = decodeLogs(raw.logs)
  const first = events[0]!
  if (events.length === 1 && first.name === 'Approval') {
    check(
      raw.target === first.emitter,
      'The approval used an unsupported call path. Check the calling contract.',
    )
    return {
      kind: 'approval',
      reason: 'The token logged an allowance change.',
      token: asset(first.emitter),
      events: [first],
    }
  }

  check(
    raw.target === ADAPTER,
    'This was not a direct call to the supported Anoma adapter. Check the transaction destination.',
  )
  const execution = events.at(-1)
  check(
    execution?.name === 'TransactionExecuted',
    'The final adapter execution event is missing or out of order. Check the complete logs.',
  )
  check(events.filter((e) => e.name === 'TransactionExecuted').length === 1, ambiguous)
  const root = events.at(-2)
  const action = events.at(-3)
  check(root?.name === 'CommitmentTreeRootAdded' && action?.name === 'ActionExecuted', incomplete)

  // Keep opaque payloads out of the returned evidence. Validate the observed
  // pairing and tags to avoid treating partial adapter records as full ones.
  const seen = new Set<string>()
  let cursor = events.length - 4
  while (events[cursor]?.name === 'DiscoveryPayload') {
    const discovery = events[cursor]
    const resource = events[cursor - 1]
    check(discovery?.name === 'DiscoveryPayload' && resource?.name === 'ResourcePayload', incomplete)
    check(
      discovery.tag === resource.tag &&
        !seen.has(discovery.tag) &&
        action.commitments.includes(discovery.tag),
      'The adapter payload records conflict. Compare them with the original receipt.',
    )
    seen.add(discovery.tag)
    cursor -= 2
  }

  if (cursor === -1) {
    check(seen.size === 3 && action.commitments.length === 3, incomplete)
    return {
      kind: 'execution',
      reason: 'The adapter recorded execution without a supported public movement.',
      events: [execution],
    }
  }
  check(seen.size === 1, incomplete)
  const call = events[cursor]
  const movement = events[cursor - 1]
  check(
    call?.name === 'ForwarderCallExecuted',
    'The forwarder call is missing or out of order. Check the adapter logs.',
  )
  check(
    movement?.name === 'Wrapped' || movement?.name === 'Unwrapped',
    'The forwarder movement event is missing or out of order. Check the logs.',
  )
  check(
    first.name === 'Transfer',
    'There is no matching token transfer before the movement. Check the full receipt.',
  )
  const approval = events[1]?.name === 'Approval' ? events[1] : undefined
  check(cursor === (approval ? 3 : 2), ambiguous)
  const deposit = movement.name === 'Wrapped'
  const wallet = deposit ? movement.from : movement.to
  const amount = movement.value
  const token = asset(movement.token)
  check(
    first.emitter === movement.token && call.token === movement.token,
    'The token contracts disagree. Check the contract address on each event.',
  )
  check(
    wallet !== FORWARDER &&
      !/^0x0+$/.test(wallet) &&
      first.from === (deposit ? wallet : FORWARDER) &&
      first.to === (deposit ? FORWARDER : wallet),
    'The transfer direction or public wallet conflicts with the forwarder event. Check the sending and receiving addresses.',
  )
  check(
    amount > 0n && first.value === amount && call.value === amount,
    'The movement quantities disagree or are zero. Check the original amounts in the logs.',
  )
  check(
    call.mode === movement.name &&
      call.wallet === wallet &&
      (call.mode !== 'Wrapped' || call.root === action.root),
    'The adapter call conflicts with the movement event. Check the full receipt.',
  )
  check(action.commitments.length === (deposit ? 1 : 2), incomplete)

  const evidence: Evidence[] = [first]
  if (approval) {
    check(
      deposit &&
        approval.from === wallet &&
        approval.emitter === movement.token &&
        approval.to === '0x000000000022d473030f116ddee9f6b43ac78ba3',
      'An additional approval does not match this deposit pattern. Review the allowance event separately.',
    )
    evidence.push(approval)
  }
  evidence.push(movement, execution)
  return {
    kind: deposit ? 'deposit' : 'withdrawal',
    reason: deposit
      ? 'The public transfer entered the forwarder.'
      : 'The public transfer left the forwarder.',
    wallet,
    token,
    amount,
    events: evidence,
  }
}

/**
 * Accept ordinary JSON data, either the mined RPC result or its envelope.
 * This checks internal consistency only. The caller owns provenance, canonical
 * block checks and any user-facing warning about missing chain information.
 */
export function parseReceipt(input: unknown): Analysis {
  // Only a successfully unwrapped receipt can establish that a chain ID is absent.
  let chain: Chain = 'invalid'
  let identity: Partial<ReturnType<typeof validate>['identity']> = {}
  try {
    const result = unwrap(input)
    chain = result.chain
    check(
      chain !== 'other',
      'This file specifies a different chain. Use a receipt from BNB Smart Chain, chain ID 56.',
    )
    const parsed = validate(result.raw)
    identity = parsed.identity
    return { chain, ...identity, ...conclude(parsed) }
  } catch (error) {
    if (error instanceof Review && error.chain) chain = error.chain
    const reason =
      error instanceof Review
        ? error.message
        : 'The receipt could not be decoded. Get a fresh RPC receipt.'
    return { chain, ...identity, kind: 'review', reason, events: [] }
  }
}
