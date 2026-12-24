# BSC contract manifest

Source review · 23 December 2026 · Did It Shield? 1.0

## Scope

BNB Smart Chain mainnet uses chain ID **56** (`0x38`). [BNB Chain's RPC directory](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) lists the only provider used by this app, `https://bsc-dataseed.bnbchain.org/`. The chain identifier comes from the provider during a live check. Local files can only assert a chain or omit it. No address identifies a chain by itself.

The following addresses were checked against the **production** entries for chain 56 in the two pinned deployments and the token lists below. Addresses are shown in lowercase for comparison.

| Role | Address | Source version or decimals |
| --- | --- | --- |
| Anoma protocol adapter proxy | `0x96f77c57a9fd3c3bd9fa249ded3d81335bfd053b` | [Production deployment](https://github.com/anoma/pa-evm/blob/701a468e592e5673c48bfe45e0d18c41e2af5d39/crates/bindings/deployments.json#L13-L16) · [adapter source 2.0.2](https://github.com/anoma/pa-evm/blob/701a468e592e5673c48bfe45e0d18c41e2af5d39/contracts/src/ProtocolAdapter.sol#L45) |
| Anoma ERC20 forwarder proxy | `0x4902fdf89caa9f5957892367fe6ef2fa65daa607` | [Production deployment](https://github.com/anoma/anomapay-erc20-forwarder/blob/efae722f725a9cb34354062dccbaf054212a773b/crates/bindings/deployments.json#L13-L16) · [forwarder source 2.0.0](https://github.com/anoma/anomapay-erc20-forwarder/blob/efae722f725a9cb34354062dccbaf054212a773b/contracts/src/ERC20Forwarder.sol#L72) |
| Permit2, spender in the sampled deposits | `0x000000000022d473030f116ddee9f6b43ac78ba3` | [Forwarder constant](https://github.com/anoma/anomapay-erc20-forwarder/blob/efae722f725a9cb34354062dccbaf054212a773b/contracts/src/ERC20Forwarder.sol#L69) |
| USDT on BSC | `0x55d398326f99059ff775485246999027b3197955` | 18 |
| USDC on BSC | `0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d` | 18 |

Both token addresses, labels and precisions agree in [Anoma's registry for eip155:56](https://github.com/anoma/risc0-kind-trees/blob/694b4bc194189c8f61b608deaac6254ff3f83dcb/crates/kind-trees/data/tokens.json#L89-L116) and [BNB Chain's SDK asset registry](https://github.com/bnb-chain/bnbagent-sdk/blob/9ccb752beeaabe699810aac748e028dac965d247/typescript/src/networks/assets.ts#L418-L436). Each displayed unit is exactly 10¹⁸ base units. Generic examples for other networks may use six decimals. The app never imports a ticker or precision from a receipt.

## Event definitions

The signatures below omit parameter names and indexing, as required for topic zero. Topic counts include the signature. The complete source declarations are in [ERC-20](https://eips.ethereum.org/EIPS/eip-20#events), [ERC20Forwarder.sol](https://github.com/anoma/anomapay-erc20-forwarder/blob/efae722f725a9cb34354062dccbaf054212a773b/contracts/src/ERC20Forwarder.sol#L72-L84) and [IProtocolAdapter.sol](https://github.com/anoma/pa-evm/blob/701a468e592e5673c48bfe45e0d18c41e2af5d39/contracts/src/interfaces/IProtocolAdapter.sol#L92-L137).

| Signature | Expected emitter | Indexed values in order | Topics | Data |
| --- | --- | --- | ---: | --- |
| `Approval(address,address,uint256)` | Listed token | owner, spender | 3 | 32-byte allowance |
| `Transfer(address,address,uint256)` | Listed token | from, to | 3 | 32-byte movement |
| `Wrapped(address,address,uint128)` | Forwarder | token, from | 3 | 32-byte word, upper 128 bits zero |
| `Unwrapped(address,address,uint128)` | Forwarder | token, to | 3 | 32-byte word, upper 128 bits zero |
| `TransactionExecuted(bytes32)` | Adapter | transactionId | 2 | Empty |

Only a matching, positive, ordered transfer and wrap or unwrap on the direct adapter route support a movement. The [forwarder implementation](https://github.com/anoma/anomapay-erc20-forwarder/blob/efae722f725a9cb34354062dccbaf054212a773b/contracts/src/ERC20Forwarder.sol) transfers through Permit2 before emitting a wrap. For an unwrap it transfers to the receiver first. Approval values play no role in calculating a movement.

The pinned adapter interface also defines `ForwarderCallExecuted`, `ResourcePayload`, `DiscoveryPayload` and `ActionExecuted`. [ICommitmentTree.sol](https://github.com/anoma/pa-evm/blob/701a468e592e5673c48bfe45e0d18c41e2af5d39/contracts/src/interfaces/ICommitmentTree.sol) defines `CommitmentTreeRootAdded`. These events help distinguish the observed bundles. Their presence alone cannot identify a private recipient. The adapter's indexed transaction ID and the BSC transaction hash are distinct fields.

The [decoder](../src/core/events.ts) derives each topic from the canonical signature using viem. The five principal topic-zero values below were reproduced with `toEventSelector` and compared with the supplied bytes.

```text
Approval             0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925
Transfer             0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef
Wrapped              0xa2012c479fe0240c5077c8e739841de4d4c0e6e809f651087ecf37cfc49f1265
Unwrapped            0x913c7ddda7bb2ef1a6490bd8ca12ced1ae8d832e1f6ed559b4766af855a5ea26
TransactionExecuted  0x862d83c6c5af275e697bfd4e27c8323c196b44bdd011dd9aaab6db0ec9943dce
```

## Version boundary

The [six supplied receipts](sources.md) cover individual blocks ranging from 140600240 to 140663885. This is a sparse sample. The versions above identify source files. The application does **not** reconstruct proxy upgrade history, verify deployed bytecode at every height or prove that an implementation was active for a particular block. A proxy can change behavior while retaining its address and event shapes. Unrecognized bundles require review. Staging and legacy deployments, other networks, other assets and indirect calls are outside this coverage.

Before widening coverage, inspect the relevant historical implementation and upgrade boundaries, recheck the production proxy entries and token contracts, confirm the ABI and indexed fields against pinned source, and add independent receipts and negative tests. Update this manifest and rerun the offline and live checks separately.
