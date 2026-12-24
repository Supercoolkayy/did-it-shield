import { afterEach, describe, expect, it, vi } from 'vitest'
import { ENDPOINT, isHash, lookup } from '../src/rpc'

// Synthetic provider responses only. The opt-in replay in scripts/live.ts uses real data.
const hash = '0x' + 'aB'.repeat(32)
const other = '0x' + '81'.repeat(32)
const blockHash = '0x' + '3c'.repeat(32)
const blockNumber = '0x17a'
const receipt = {
  transactionHash: hash.toLowerCase(),
  transactionIndex: '0x1',
  blockNumber,
  blockHash,
}
const block = { number: blockNumber, hash: blockHash, transactions: [other, hash] }
const pending = { hash, transactionIndex: null, blockNumber: null, blockHash: null }
const check = () => lookup(hash, new AbortController().signal)

function mock(...replies: unknown[]) {
  let calls = 0
  const fetcher = vi.fn(async (_url: string, _options: RequestInit) => {
    const reply = replies[calls++]
    if (reply instanceof Response) return reply
    if (reply instanceof Error) throw reply
    return Response.json({ jsonrpc: '2.0', id: calls, result: reply })
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('RPC consent boundary and identity', () => {
  it.each([
    '',
    '0x' + 'ff'.repeat(20),
    '0x' + 'a'.repeat(63),
    hash + ' ',
    hash + '\n',
    hash.slice(2),
    '0x' + 'y'.repeat(64),
  ])('rejects malformed input #%# before fetch', async (value) => {
    const fetcher = mock()
    expect(isHash(value)).toBe(false)
    expect(await lookup(value, new AbortController().signal)).toMatchObject({
      ok: false,
      code: 'invalid',
    })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('uses strict, ordered, credential-free reads at a single origin and records a UTC observation', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-02T00:00:00Z'))
    const fetcher = mock('0x38', receipt, block, '0x17d')
    expect(await check()).toEqual({
      ok: true,
      receipt,
      checkedAt: '2026-01-02T00:00:00.000Z',
      confirmations: 4n,
    })
    expect(ENDPOINT).toBe('https://bsc-dataseed.bnbchain.org/')
    expect(
      fetcher.mock.calls.map(([url, options]) => {
        expect(url).toBe(ENDPOINT)
        expect(options).toMatchObject({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          cache: 'no-store',
          redirect: 'error',
        })
        return JSON.parse(String(options.body))
      }),
    ).toEqual([
      { jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] },
      { jsonrpc: '2.0', id: 2, method: 'eth_getTransactionReceipt', params: [hash] },
      { jsonrpc: '2.0', id: 3, method: 'eth_getBlockByNumber', params: [blockNumber, false] },
      { jsonrpc: '2.0', id: 4, method: 'eth_blockNumber', params: [] },
    ])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not send a hash to a provider reporting a different chain', async () => {
    const fetcher = mock('0x1')
    expect(await check()).toMatchObject({ ok: false, code: 'wrongChain' })
    expect(fetcher).toHaveBeenCalledOnce()
    expect(fetcher.mock.calls[0]?.[1].body).not.toContain(hash)
  })

  it.each([
    ['wrong receipt', ['0x38', { ...receipt, transactionHash: other }], 'ambiguous'],
    ['chain conflict', ['0x38', { ...receipt, chainId: '0x61' }], 'wrongChain'],
    ['missing index', ['0x38', { ...receipt, transactionIndex: null }], 'ambiguous'],
    ['wrong chain format', ['0x038'], 'ambiguous'],
    ['invalid block number', ['0x38', { ...receipt, blockNumber: '0x0g' }], 'ambiguous'],
    ['missing block', ['0x38', receipt, null], 'stale'],
    ['stale block hash', ['0x38', receipt, { ...block, hash: other }], 'stale'],
    ['wrong block height', ['0x38', receipt, { ...block, number: '0x2' }], 'stale'],
    ['wrong position', ['0x38', receipt, { ...block, transactions: [hash, other] }], 'ambiguous'],
    ['duplicate transaction', ['0x38', receipt, { ...block, transactions: [hash, hash] }], 'ambiguous'],
    ['older chain head', ['0x38', receipt, block, '0x1'], 'stale'],
    ['missing head', ['0x38', receipt, block, null], 'ambiguous'],
  ] as const)('stops on %s', async (_scenario, replies, code) => {
    const fetcher = mock(...replies)
    expect(await check()).toMatchObject({ ok: false, code })
    expect(fetcher).toHaveBeenCalledTimes(replies.length)
  })
})

describe('absent receipt', () => {
  it.each([
    ['known pending', pending, 'pending'],
    ['known mined', { hash, blockHash, blockNumber, transactionIndex: '0x1' }, 'mined'],
    ['not known', null, 'notFound'],
    ['incomplete', { hash }, 'ambiguous'],
    ['conflicting block fields', { ...pending, blockHash }, 'ambiguous'],
    ['conflicting index', { ...pending, transactionIndex: '0x1' }, 'ambiguous'],
    ['other hash', { ...pending, hash: other }, 'ambiguous'],
    ['other chain', { ...pending, chainId: '0x1' }, 'wrongChain'],
  ] as const)('distinguishes %s', async (_scenario, tx, code) => {
    const fetcher = mock('0x38', null, tx)
    expect(await check()).toMatchObject({ ok: false, code })
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(fetcher.mock.calls[2]?.[0]).toBe(ENDPOINT)
    expect(JSON.parse(String(fetcher.mock.calls[2]?.[1].body))).toEqual({
      jsonrpc: '2.0',
      id: 3,
      method: 'eth_getTransactionByHash',
      params: [hash],
    })
  })
})

describe('transport and RPC failures', () => {
  it.each([
    ['HTTP 429', new Response('', { status: 429 }), 'rateLimited'],
    ['HTTP 503', new Response('', { status: 503 }), 'unavailable'],
    ['unreachable', new Error(hash), 'unavailable'],
    [
      'provider limit',
      Response.json({ id: 1, jsonrpc: '2.0', error: { code: -32005 } }),
      'rateLimited',
    ],
    [
      'provider error',
      Response.json({ id: 1, jsonrpc: '2.0', error: { message: hash } }),
      'unavailable',
    ],
    [
      'conflicting fields',
      Response.json({ id: 1, jsonrpc: '2.0', error: {}, result: '0x38' }),
      'ambiguous',
    ],
    ['wrong response id', Response.json({ id: 2, jsonrpc: '2.0', result: '0x38' }), 'ambiguous'],
    ['not JSON', new Response('<html>'), 'ambiguous'],
    [
      'duplicate key',
      new Response('{"id":1,"jsonrpc":"2.0","result":"0x1","result":"0x38"}'),
      'ambiguous',
    ],
    ['oversized content', new Response(' '.repeat(262145)), 'tooLarge'],
    ['oversized header', new Response('x', { headers: { 'Content-Length': '262145' } }), 'tooLarge'],
  ] as const)('reports %s without echoing data or retrying', async (_scenario, response, code) => {
    const fetcher = mock(response)
    const result = await check()
    expect(result).toMatchObject({ ok: false, code })
    expect(JSON.stringify(result)).not.toContain(hash)
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it('cancels a request that timed out', async () => {
    vi.useFakeTimers()
    const fetcher = vi.fn(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason))
        }),
    )
    vi.stubGlobal('fetch', fetcher)
    const result = check()
    await vi.advanceTimersByTimeAsync(15_000)
    expect(await result).toMatchObject({ ok: false, code: 'timeout' })
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it('does not fetch if the caller already cancelled', async () => {
    const fetcher = mock()
    expect(await lookup(hash, AbortSignal.abort())).toMatchObject({ ok: false, code: 'cancelled' })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('discards a late reply even if transport ignores cancellation', async () => {
    const fetcher = mock('0x38', receipt)
    const request = new AbortController()
    const result = lookup(hash, request.signal)
    request.abort()
    expect(await result).toMatchObject({ ok: false, code: 'cancelled' })
    expect(fetcher).toHaveBeenCalledOnce()
  })
})
