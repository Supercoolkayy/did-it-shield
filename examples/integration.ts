import { parseReceipt } from '../src/core/parser'

/**
 * A wallet already has a raw eth_getTransactionReceipt result, a trusted
 * chain ID from its transport and the expected hash. No further I/O here.
 * The host checks canonical block membership and freshness separately.
 */
export function inspectPublicDeposit(receipt: unknown, chainId: number, expectedHash: string) {
  const analysis = parseReceipt({ result: receipt, chainId })
  if (
    analysis.kind !== 'deposit' ||
    !/^0x[\da-fA-F]{64}$/.test(expectedHash) ||
    analysis.txHash !== expectedHash.toLowerCase()
  ) {
    return { state: 'review' as const }
  }
  return {
    state: 'public-deposit' as const,
    token: analysis.token,
    amountBaseUnits: analysis.amount,
    privateCredit: 'unknown' as const,
  }
}
