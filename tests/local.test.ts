import { it, expect, describe, vi } from 'vitest'
import { compare, units, display, blank } from '../src/core/compare'
import { messages, supportMessage } from '../src/core/support'
import { parseReceipt } from '../src/core/parser'
import { readJSON } from '../src/core/json'
import { inspectFile, limit } from '../src/file'
import fixtures from '../src/fixtures/bsc-receipts.json'
const deposit = parseReceipt(fixtures[1])

describe('Local expectation check', () => {
  it('keeps every digit and shows one base unit', () => {
    const c = compare(deposit, { ...blank, amount: '2.000000000000000001' })
    expect(c.difference).toBe('0.000000000000000001 USDT less than expected')
    expect(c.fields).toEqual({ wallet: 'Omitted', token: 'Omitted', amount: 'Differs' })
    expect(display(471193719048080216n)).toBe('0.471193719048080216')
    expect(units('0')).toBe(0n)
    expect(units('0002.00')).toBe(2n * 10n ** 18n)
  })
  it('compares wallet, amount and token independently', () => {
    expect(compare(deposit, { wallet: deposit.wallet!, amount: '2.00', token: 'USDT' }).fields).toEqual(
      { wallet: 'Matches', token: 'Matches', amount: 'Matches' },
    )
    const wrong = compare(deposit, { wallet: '0x' + '1'.repeat(40), amount: '2.01', token: 'USDC' })
    expect(wrong.fields).toEqual({ wallet: 'Differs', amount: 'Differs', token: 'Differs' })
    expect(wrong.difference).toBe('')
    expect(wrong.review).toBe(true)
    expect(compare(deposit, { ...blank, wallet: 'invalid' }).fields.wallet).toBe('Invalid')
    expect(compare(deposit, { ...blank, amount: '2.01' }).difference).toBe(
      '0.01 USDT less than expected',
    )
    expect(compare(deposit, { ...blank, amount: '1.99' }).difference).toBe(
      '0.01 USDT more than expected',
    )
  })
  it.each([
    '-1',
    '1.',
    '+01',
    '1e18',
    '1,2',
    ' 2',
    '.03',
    '0.0000000000000000001',
    '∞',
    '9'.repeat(79),
    '2\n',
  ])('rejects %j', (value) => {
    expect(units(value)).toBeNull()
    expect(compare(deposit, { ...blank, amount: value }).invalid).toBe(true)
  })
})
describe('Support allowlist', () => {
  it.each(Object.entries(messages))('excludes identifiers and financial details in %s', (_, s) => {
    expect(s).not.toMatch(/\d|https?|USDT|USDC|block|hash|log|file|\.json|[a-f]{6,}|[:/@]/i)
    expect(s).toMatch(/\?$/)
  })
  it('uses only fixed text, replacing the verdict on mismatch', () => {
    expect(supportMessage('deposit', false)).toBe(messages.deposit)
    expect(supportMessage('deposit', true)).toBe(messages.mismatch)
  })
})
describe('Files', () => {
  it('checks the file size before reading', async () => {
    const file = new File(['0'.repeat(limit + 1)], 'receipt.json')
    const spy = vi.spyOn(file, 'arrayBuffer')
    await expect(inspectFile(file)).rejects.toThrow('256 KiB')
    expect(spy).not.toHaveBeenCalled()
  })
  it('detects duplicate keys even when escaped and limits nesting', () => {
    expect(() => readJSON('{"status":1,"\\u0073tatus":0}')).toThrow()
    expect(() => readJSON('['.repeat(65) + ']'.repeat(65))).toThrow()
    expect(readJSON('[{"x":"}"},{"x":"\\""}]')).toHaveLength(2)
  })
  it('refuses backups and malformed input', async () => {
    await expect(
      inspectFile(
        new File(
          [JSON.stringify({ result: { ...fixtures[1], nested: { privateKey: 'test' } } })],
          'file.json',
        ),
      ),
    ).rejects.toThrow('backup')
    await expect(inspectFile(new File(['{"crypto":{}}'], 'file.json'))).rejects.toThrow('backup')
    await expect(inspectFile(new File(['{'], 'file.json'))).rejects.toThrow('JSON')
    await expect(inspectFile(new File(['{}'], 'file.txt'))).rejects.toThrow('.json')
  })
  it('opens a raw receipt and a JSON-RPC envelope', async () => {
    for (const item of [fixtures[1], { jsonrpc: '2.0', id: 1, result: fixtures[1] }]) {
      expect((await inspectFile(new File([JSON.stringify(item)], 'receipt.json'))).kind).toBe('deposit')
    }
  })
})
