# Evidence matrix

The classifier reads raw receipt data without labels, filenames, RPC calls or UI state. Examples are public, independent transactions. A local file receives the same pattern analysis with an unverified-source warning. Chain ID mismatches block BSC classification. Live provenance also requires the network and canonical block checks described in the [replay record](live-check.md).

| Evidence | Original reference | Display and decision |
| --- | --- | --- |
| Successful, isolated recognized token Approval, direct token target | 1 · log 376 | **Permission only.** An allowance of 36.128258818827467377 USDT was logged. No current allowance, deposit or Anoma affiliation follows. Look for a separate transaction. |
| Transfer to pinned forwarder, Approval, matching Wrapped and final adapter execution | 2 · logs 628, 629, 630 and 636 | **Deposit recorded.** 2 USDT. Log 629 says zero. It is an allowance, so movement comes from 628 and 630. Check the private account before considering another top-up. |
| Transfer from pinned forwarder, matching Unwrapped and final execution | 3 · logs 695, 696 and 702 | **Withdrawal recorded.** 0.471193719048080216 USDT. Check the public receiving wallet. |
| Recognized adapter-only bundle | 4 · log 244 ends the bundle | **Execution seen, no public top-up shown.** Review private activity. No private transfer or parties are inferred. |
| Same deposit pattern with another listed asset and a large allowance | 5 · logs 508, 509, 510 and 516 | **Deposit recorded.** 98.003 USDC. The actual allowance is below the maximum by exactly 98003000000000000000 base units. An exact maximum is tested separately with synthetic input. |
| Forwarder pattern involves an unlisted asset | 6 · logs 459 through 467 | **Needs review.** Unsupported token. Verify the contract separately. No ticker or conversion is invented. |
| Clean mined status zero | Synthetic | **Transaction reverted.** Check for other attempts. Surviving logs contradict this status and require review. |
| Invalid input, conflicting fields, unknown version, other route, mixed directions, multiple movements or missing evidence | Synthetic | **Needs review** with a specific reason and next check. No payment status is inferred from a transport error. |
| Deposit compared with 2.01 USDT | Example 2 with synthetic expectation | **Needs review.** Exactly 0.01 USDT less than expected. Check the chosen transaction and original entry. The cause is unknown. |

## Why a match is limited

The adapter and forwarder are pinned to the [manifest](manifest.md). In addition to the principal events, this release checks the observed forwarder call, action, paired payload tags and final commitment-root event. One matching pair is expected for a movement, three for the execution-only example. Only the observed direct routes and optional matching Permit2 approval on deposit are covered. A legitimate but different bundle may go to review. The parser does not reconstruct balances, verify cryptographic proofs or authenticate arbitrary receipt files.

Both listed tokens have 18 decimal places. The deposit is 2000000000000000000 base units. An expectation of 2010000000000000000 differs by 10000000000000000. The withdrawal is 471193719048080216 base units. A difference of one unit is shown as 0.000000000000000001. A token disagreement prevents a cross-asset difference calculation.

## Reproducible checks

- [Parser tests](../tests/parser.test.ts) check fixture integrity, original outcomes and independent synthetic mutations.
- [RPC tests](../tests/rpc.test.ts) exercise chain and block checks, missing receipts, transport errors, limits, stale data and cancellation.
- [Local tests](../tests/local.test.ts) cover exact comparison, support allowlists, JSON ambiguity and file boundaries.
- [Browser tests](../e2e) cover real form interactions, disclosure, support copying, privacy, keyboard operation, axe scans, long addresses and five viewport widths. The suite blocks, mocks or avoids external traffic. [Live checks](live-check.md) are separate.
- [Evaluation plan](evaluation.md) measures human interpretation and disclosure choices. No participant outcomes have been recorded.
