# BSC replay record

The app’s read-only client and parser reproduced the **2 USDT public deposit** from the second supplied example. The live request retrieved a new receipt. The script compared the observed block and decoded movement with the supplied public reference.

| Observation | Result |
| --- | --- |
| UTC completion | 2026-12-23T21:28:51.319Z |
| Endpoint | `https://bsc-dataseed.bnbchain.org/` |
| Network | BNB Smart Chain mainnet, `eth_chainId` returned `0x38` (56) |
| Public transaction | [0x0c25b628fbf53fbf23dde9fc650eae09589c0d1791efaa7ed01f1f4c4204b30c](https://explorer.anoma.net/transactions/56_0x0c25b628fbf53fbf23dde9fc650eae09589c0d1791efaa7ed01f1f4c4204b30c_636) |
| Height | 140655361 |
| Block hash | `0xb6c8bff54c51b7d0968ca40d99e770adcccabd1a29d1babc752ed1696946b50d` |
| Consistency | Receipt hash matched the requested transaction. The provider’s canonical block at that height had the same block hash and listed this transaction once at the receipt’s index. |
| Confirmations | 441410, counted from the inclusion block through the observed head |
| Finality | Not checked |
| Decoded result | Deposit of 2 USDT, exactly `2000000000000000000` base units |

One provider supplied both the receipt and the canonical block. Agreement checks internal consistency. It cannot independently authenticate the provider, prove finality, identify the owner or verify private credit.

## Reproduce the observation

After installing dependencies, run `npm run live` from the project root. The recorded invocation was `node --import tsx scripts/live.ts` with Node 24. The script accepts no user data. It sends the fixed public hash to the named provider, which sees the network address of the caller. It exits unsuccessfully on a lookup error or a reference mismatch. Confirmation counts change as the chain grows. The deterministic test suite does not call the live endpoint.

The restricted environment initially returned a DNS error (`ENOTFOUND`). An approved run with network access resolved the same endpoint. A separate CORS preflight for `http://127.0.0.1:5173` returned HTTP 204 with POST allowed. These observations cover Node and the preflight response. Browser connectivity still depends on the local network and the provider’s availability.

## Production interface replay

At **2026-12-23 21:43:19 UTC**, a separate headless Chrome run used the production build at `http://127.0.0.1:42877/`. With `PW_CHANNEL=chrome`, `npm run live:browser` entered the same public reference and clicked through the consent dialog. The browser received HTTP 200 for `eth_chainId`, `eth_getTransactionReceipt`, `eth_getBlockByNumber` and `eth_blockNumber`. The UI displayed **Observed via BSC RPC**, block 140655361, **Deposit recorded**, **2 USDT** and 443337 confirmations. The revealed block hash matched the reference above. The script also checked the support preview and received the success indication after the Copy action. No message was sent. The check made no finality or private-credit claim.

## Recheck on 24 December 2026

Both checks fetched the same public transaction from the provider above. They agreed on BSC chain 56, block 140655361, its canonical hash and a public deposit of **2 USDT**.

| UTC completion | Command | Confirmations | Evidence |
| --- | --- | ---: | --- |
| 2026-12-24T18:16:49.184Z | `npm run live` with Node 24.24.0 | 607725 | The provider listed the transaction once at the receipt’s index. The parser returned exactly `2000000000000000000` base units. The reference comparison passed. |
| 2026-12-24T18:17:09Z | `npm run live:browser` with `PW_CHANNEL=chrome` | 607770 | The production interface showed **Observed via BSC RPC**, **Deposit recorded** and **2 USDT**. Revealing the identifiers confirmed the block hash matched the reference. |
| 2026-12-24T18:28:13.751Z | `npm run live` after parser changes | 609246 | The same public example matched the network, block hash, transaction index and exact 2 USDT amount. |
| 2026-12-24T18:28:24Z | `npm run live:browser` in the redesigned app | 609269 | All four provider requests returned HTTP 200. The new interface displayed **Deposit recorded**, **2 USDT**, the matching block and the finality limitation. The evidence and support checks passed. |

Headless Chrome used a temporary server on `127.0.0.1:42877`. After **Check on BSC**, the provider returned HTTP 200 for all four requests in the production replay. The support preview passed the redaction check and **Copy message** displayed **Message copied.** The script did not read the clipboard or send a message.

The confirmation counts reflect the observed head at each check. None of the runs assessed finality or private credit. The other five examples were reviewed locally. All six local outcomes matched the [evidence matrix](evidence.md), and the [fixture checksum](sources.md) matched the supplied data.

## Protocol references

The [BNB Chain endpoint list](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) identifies the mainnet provider and chain ID. The [JSON-RPC reference](https://ethereum.org/en/developers/docs/apis/json-rpc/) describes receipt, transaction, block and head fields. For a null receipt, the app checks the same hash at the same provider. It reports pending only for a matching transaction whose block number, block hash and transaction index are all explicitly null.
