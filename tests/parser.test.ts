import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import receipts from '../src/fixtures/bsc-receipts.json'
import { parseReceipt } from '../src/core/parser'
import { inspectPublicDeposit } from '../examples/integration'

const [ordinary, deposit, withdrawal, execution, usdc, unsupported] = receipts
const max = 2n ** 256n - 1n
const untrusted = '0x' + 'ad'.repeat(20)
const word = '0x' + 'f'.repeat(64)
const zero = '0x' + '0'.repeat(64)

describe('original BSC receipt bytes', () => {
  it('preserves the published checksum and six unique transactions', () => {
    const bytes = readFileSync(new URL('../src/fixtures/bsc-receipts.json', import.meta.url))
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      '64b83d1a2aed17a7a3fa20374bdead63c31e16ad570431655d4b72b386d6a917',
    )
    expect(JSON.parse(bytes.toString())).toEqual(receipts)
    expect(new Set(receipts.map((r) => r.transactionHash)).size).toBe(6)
  })
  it('reads a single ordinary approval without inventing a movement', () => {
    const result = parseReceipt(ordinary)
    expect(result).toMatchObject({
      kind: 'approval',
      chain: 'missing',
      block: 140655361n,
      token: 'USDT',
      events: [{ name: 'Approval', index: 376, value: 36128258818827467377n }],
    })
    expect(result.amount).toBeUndefined()
    expect(result.wallet).toBeUndefined()
  })
  it('uses transfer and wrap values, ignoring the zero allowance for movement', () => {
    const result = parseReceipt(deposit)
    expect(result).toMatchObject({
      kind: 'deposit',
      block: 140655361n,
      amount: 2n * 10n ** 18n,
      token: 'USDT',
      wallet: '0x6ff0f65529620f5365599b204fb8a42c2a29bc5b',
      submitter: deposit.from,
      events: [
        { name: 'Transfer', index: 628, value: 2n * 10n ** 18n },
        { name: 'Approval', index: 629, value: 0n },
        { name: 'Wrapped', index: 630, value: 2n * 10n ** 18n },
        { name: 'TransactionExecuted', index: 636 },
      ],
    })
    expect(result.wallet).not.toBe(result.submitter)
  })
  it('preserves all eighteen decimal digits and the public receiver', () => {
    expect(parseReceipt(withdrawal)).toMatchObject({
      kind: 'withdrawal',
      amount: 471193719048080216n,
      token: 'USDT',
      wallet: '0x6ff0f65529620f5365599b204fb8a42c2a29bc5b',
      events: [
        { name: 'Transfer', index: 695 },
        { name: 'Unwrapped', index: 696 },
        { name: 'TransactionExecuted', index: 702 },
      ],
    })
  })
  it('returns execution only with no inferred asset or parties', () => {
    const result = parseReceipt(execution)
    expect(result).toMatchObject({
      kind: 'execution',
      events: [{ name: 'TransactionExecuted', index: 244 }],
    })
    expect([result.wallet, result.token, result.amount]).toEqual([undefined, undefined, undefined])
  })
  it('uses the actual allowance bytes at log 509, just below the catalogue maximum', () => {
    const amount = 98003000000000000000n
    const result = parseReceipt(usdc)
    expect(result).toMatchObject({ kind: 'deposit', amount, token: 'USDC' })
    expect(result.events[1]).toMatchObject({ index: 509, name: 'Approval', value: max - amount })
    expect(result.events[1].value).toBe(BigInt(usdc.logs[1].data))
  })
  it('returns unsupported asset with no conversion', () => {
    const result = parseReceipt(unsupported)
    expect(result).toMatchObject({
      kind: 'review',
      reason: expect.stringMatching(/unsupported token/i),
      events: [],
    })
    expect([result.amount, result.token]).toEqual([undefined, undefined])
  })
})

type Receipt = typeof deposit

function reindex(r: Receipt) {
  r.logs.forEach((log, i) => {
    log.logIndex = '0x' + i.toString(16)
  })
}

function expectReview(input: unknown) {
  const result = parseReceipt(input)
  expect(result).toMatchObject({ kind: 'review', events: [] })
  expect(result.reason.length).toBeGreaterThan(20)
  expect(result.amount).toBeUndefined()
  expect(result.token).toBeUndefined()
  return result
}

describe('synthetic cases, each mutation uses a fresh clone', () => {
  it('handles a clean mined revert and rejects contradictory logs', () => {
    const r = { ...deposit, status: '0x0' }
    expectReview(r)
    expect(parseReceipt({ ...r, logs: [] })).toMatchObject({ kind: 'reverted', events: [] })
    expectReview({ ...r, logs: [], blockHash: null })
    expectReview({ ...r, logs: [], blockNumber: null })
  })
  it('handles an exact uint256 maximum and zero as allowance events', () => {
    for (const value of [zero, word]) {
      const r = structuredClone(ordinary)
      r.logs[0].data = value
      expect(parseReceipt(r)).toMatchObject({ kind: 'approval', events: [{ value: BigInt(value) }] })
    }
    const r = structuredClone(usdc)
    r.logs[1].data = word
    const result = parseReceipt(r)
    expect(result.events[1].value).toBe(max)
    expect(result.amount).toBe(98003000000000000000n)
  })
  it('does not require an allowance as evidence of value movement', () => {
    const r = structuredClone(deposit)
    r.logs.splice(1, 1)
    reindex(r)
    expect(parseReceipt(r)).toMatchObject({ kind: 'deposit', amount: 2000000000000000000n })
  })
  it('keeps unknown network provenance and supports raw results and JSON-RPC envelopes', () => {
    expect(parseReceipt({ jsonrpc: '2.0', id: 0, result: deposit })).toEqual(parseReceipt(deposit))
    for (const chainId of [56, '56', '0x38']) {
      expect(parseReceipt({ ...deposit, chainId })).toMatchObject({ chain: 'bsc', kind: 'deposit' })
      expect(parseReceipt({ result: deposit, chainId })).toMatchObject({
        chain: 'bsc',
        kind: 'deposit',
      })
    }
  })
  it('blocks mismatched or malformed chain claims, including outer vs inner', () => {
    for (const chainId of [null, [], {}, 1, '0x1', '56.0', '0x038', '0x56', true, 56.5]) {
      const expected = chainId === 1 || chainId === '0x1' || chainId === '0x56' ? 'other' : 'invalid'
      const logClaim = structuredClone(deposit)
      Object.assign(logClaim.logs[0], { chainId })
      for (const input of [
        { ...deposit, chainId },
        { chainId, result: { ...deposit, chainId: '0x38' } },
        { chainId: 56, result: { ...deposit, chainId } },
        logClaim,
        { result: logClaim, chainId: 56 },
      ]) {
        const result = expectReview(input)
        expect(result.chain).toBe(expected)
        if (expected === 'invalid') expect(result.reason).toMatch(/invalid chain ID/)
      }
    }
  })
  it('rejects files other than single receipts and conflicting RPC envelopes', () => {
    for (const input of [
      null,
      {},
      [deposit],
      'deposit',
      { result: null },
      { error: null, result: deposit },
      { jsonrpc: '1.0', result: deposit },
      { ...ordinary, result: deposit },
      { logs: [], result: deposit },
      { contractAddress: untrusted, result: deposit },
      { mnemonic: 'synthetic' },
      { ...deposit, removed: true },
      { ...deposit, contractAddress: deposit.from },
    ]) {
      expectReview(input)
    }
    for (const fields of [
      { result: { ...withdrawal, chainId: 1 } },
      { error: { code: -32000 } },
      { jsonrpc: '2.0' },
    ]) {
      const raw = { ...deposit, ...fields }
      const mixedLog = structuredClone(deposit)
      Object.assign(mixedLog.logs[0], fields)
      for (const result of [raw, mixedLog]) {
        const review = expectReview({ jsonrpc: '2.0', id: 1, result })
        expect(review.chain).toBe('invalid')
        expect(review.reason).toContain('nested or conflicting RPC fields')
        expect(review.txHash).toBeUndefined()
      }
    }
  })
  it('never trusts event labels or unvalidated metadata and does not mutate inputs', () => {
    const r = {
      ...structuredClone(ordinary),
      name: 'Wrapped',
      kind: 'deposit',
      token: 'FAKE',
      amount: '999',
    }
    Object.assign(r.logs[0], { eventName: 'Transfer', args: { value: '999' }, name: '<b>credit</b>' })
    const before = structuredClone(r)
    expect(parseReceipt(r)).toEqual(parseReceipt(ordinary))
    expect(r).toEqual(before)
  })
  it('rejects malformed receipt identity, status and target', () => {
    for (const [key, value] of Object.entries({
      status: '0x01',
      transactionHash: zero,
      blockHash: 'broken',
      blockNumber: '0x00',
      transactionIndex: '0x-1',
      from: word,
      to: untrusted,
      logs: [],
    })) {
      expectReview({ ...deposit, [key]: value })
    }
  })
  it('rejects mismatched log identity, including indices, timestamps and removed flags', () => {
    for (const [key, value] of Object.entries({
      transactionHash: word,
      blockHash: word,
      blockNumber: '0x0',
      chainId: 1,
      transactionIndex: '0x0',
      blockTimestamp: '0x0',
      removed: true,
      address: zero,
      logIndex: '0x01',
      data: '0xa',
      topics: [zero.slice(1)],
    })) {
      const r = structuredClone(deposit)
      Object.assign(r.logs[2], { [key]: value })
      expectReview(r)
    }
    const r = structuredClone(deposit)
    Object.assign(r.logs[2], { removed: 'false' })
    expectReview(r)
  })
  it('rejects removal of each required log even if indices are re-numbered', () => {
    for (const source of [deposit, withdrawal, execution]) {
      source.logs.forEach((_, i) => {
        if (source === deposit && i === 1) return // Approval is optional
        const r = structuredClone(source)
        r.logs.splice(i, 1)
        reindex(r)
        expectReview(r)
      })
    }
  })
  const changes: [string, (r: Receipt) => void][] = [
    [
      'wrong emitter for transfer',
      (r) => {
        r.logs[0].address = usdc.logs[0].address
      },
    ],
    [
      'wrong emitter for approval',
      (r) => {
        r.logs[1].address = untrusted
      },
    ],
    [
      'wrong emitter for wrapping',
      (r) => {
        r.logs[2].address = untrusted
      },
    ],
    [
      'wrong emitter for execution',
      (r) => {
        r.logs[8].address = untrusted
      },
    ],
    [
      'missing topics',
      (r) => {
        r.logs[2].topics.pop()
      },
    ],
    [
      'extra topics',
      (r) => {
        r.logs[8].topics.push(zero)
      },
    ],
    [
      'invalid address padding',
      (r) => {
        r.logs[0].topics[1] = '0xff' + r.logs[0].topics[1].slice(4)
      },
    ],
    [
      'uint128 overflow',
      (r) => {
        r.logs[2].data = word
      },
    ],
    [
      'non-empty execution payload',
      (r) => {
        r.logs[8].data = zero
      },
    ],
    [
      'trailing ABI bytes',
      (r) => {
        r.logs[0].data += '00'
      },
    ],
    [
      'malformed dynamic offset',
      (r) => {
        r.logs[6].data = r.logs[6].data.slice(0, 66) + word.slice(2) + r.logs[6].data.slice(130)
      },
    ],
    [
      'different forwarder input amount',
      (r) => {
        r.logs[3].data = r.logs[3].data.replace(r.logs[0].data.slice(2), zero.slice(2))
      },
    ],
    [
      'contradictory wallet',
      (r) => {
        r.logs[2].topics[2] = ordinary.logs[0].topics[1]
      },
    ],
    [
      'contradictory token',
      (r) => {
        r.logs[2].topics[1] = usdc.logs[2].topics[1]
      },
    ],
    [
      'zero amount',
      (r) => {
        r.logs[0].data = zero
        r.logs[2].data = zero
      },
    ],
    [
      'one unit difference',
      (r) => {
        r.logs[0].data = r.logs[0].data.slice(0, -1) + '1'
      },
    ],
    [
      'wrong direction',
      (r) => {
        const t = r.logs[0].topics
        ;[t[1], t[2]] = [t[2], t[1]]
      },
    ],
    [
      'unknown adapter version',
      (r) => {
        r.logs[4].topics[0] = word
      },
    ],
    [
      'duplicate index',
      (r) => {
        r.logs[1].logIndex = r.logs[0].logIndex
      },
    ],
    [
      'duplicate transfer',
      (r) => {
        r.logs.splice(1, 0, structuredClone(r.logs[0]))
        reindex(r)
      },
    ],
    [
      'duplicate execution',
      (r) => {
        r.logs.push(structuredClone(r.logs[8]))
        reindex(r)
      },
    ],
    [
      'mixed movements',
      (r) => {
        r.logs.splice(2, 0, { ...r.logs[2], topics: withdrawal.logs[1].topics })
        reindex(r)
      },
    ],
    [
      'swapped logs with new indices',
      (r) => {
        ;[r.logs[0], r.logs[2]] = [r.logs[2], r.logs[0]]
        reindex(r)
      },
    ],
  ]
  it.each(changes)('rejects %s', (_, change) => {
    const r = structuredClone(deposit)
    change(r)
    expectReview(r)
  })
  it('shows how a wallet can bind an existing receipt to chain and expected hash', () => {
    expect(inspectPublicDeposit(deposit, 56, deposit.transactionHash)).toEqual({
      state: 'public-deposit',
      amountBaseUnits: 2n * 10n ** 18n,
      token: 'USDT',
      privateCredit: 'unknown',
    })
    expect(inspectPublicDeposit(deposit, 1, deposit.transactionHash)).toEqual({ state: 'review' })
    expect(inspectPublicDeposit(deposit, 56, word)).toEqual({ state: 'review' })
  })
})
