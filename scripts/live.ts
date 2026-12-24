// Opt-in only. This script has no user input and can check only the public reference below.
import { ENDPOINT, lookup } from '../src/rpc'
import { parseReceipt } from '../src/core/parser'

const hash = '0x0c25b628fbf53fbf23dde9fc650eae09589c0d1791efaa7ed01f1f4c4204b30c'
const expectedBlockHash = '0xb6c8bff54c51b7d0968ca40d99e770adcccabd1a29d1babc752ed1696946b50d'
const observed = await lookup(hash, new AbortController().signal)
const reference = { endpoint: ENDPOINT, publicTransaction: hash }

if (!observed.ok) {
  console.log({
    ...reference,
    attemptedAt: new Date().toISOString(),
    status: 'unverified',
    code: observed.code,
  })
  process.exitCode = 1
} else {
  // Only successful lookups have passed chain, hash, block and transaction index checks.
  const analysis = parseReceipt(observed.receipt)
  const matches =
    analysis.block === 140655361n &&
    analysis.blockHash?.toLowerCase() === expectedBlockHash &&
    analysis.kind === 'deposit' &&
    analysis.token === 'USDT' &&
    analysis.amount === 2n * 10n ** 18n
  console.log({
    ...reference,
    checkedAt: observed.checkedAt,
    chainId: 56,
    height: analysis.block?.toString(),
    blockHash: analysis.blockHash,
    canonicalHashMatches: true,
    confirmations: observed.confirmations.toString(),
    finality: 'not checked',
    verdict: analysis.kind,
    token: analysis.token,
    baseUnits: analysis.amount?.toString(),
    matchesReference: matches,
  })
  if (!matches) process.exitCode = 1
}
