import type { Analysis } from './parser'

// No interpolation. The only data crossing this boundary is the verdict key.
export const messages = {
  deposit: 'I see a public deposit. Where can I check if it reached my private account?',
  withdrawal: 'My receipt shows a withdrawal. How can I check if it reached the receiving wallet?',
  approval: 'My receipt only shows an approval. Where should I look for a separate deposit?',
  execution:
    'The receipt shows a successful transaction, but I don’t see a top-up. What should I check?',
  review: 'I can’t tell what happened from the receipt. What should I check before I try again?',
  reverted: 'This transaction reverted. How can I check if another attempt went through?',
  mismatch: 'The receipt doesn’t match what I expected. What should I check before I send more?',
} as const
export function supportMessage(kind: Analysis['kind'], mismatch: boolean) {
  return messages[mismatch ? 'mismatch' : kind]
}
