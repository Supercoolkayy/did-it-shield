# Sources and attribution

Independent project · Protocol source review on 23 December 2026 · HackQuest requirements rechecked on 24 December 2026

## Public data

[The immutable fixture file](../src/fixtures/bsc-receipts.json) contains the six raw BNB Smart Chain mainnet `eth_getTransactionReceipt` results supplied in the build specification. Its uncompressed SHA-256 is `64b83d1a2aed17a7a3fa20374bdead63c31e16ad570431655d4b72b386d6a917`. This verifies fidelity to the supplied bytes. A separate [live check](live-check.md) records what could be observed through the configured provider.

Each example stands alone. Matching block heights establish no relationship. The first example is an ordinary token approval with no established Anoma affiliation. The links below identify the **public examples only** and open external websites. Reviewing examples in the app requires no explorer access.

| Array position | Block | BscScan reference | Anoma Explorer reference |
| ---: | ---: | --- | --- |
| 1 | 140655361 | [Approval only](https://bscscan.com/tx/0x905aabdf48402cd2426e612faac7df869904c4d96da4eef8e8a23e297a7c6011) | Unrelated control |
| 2 | 140655361 | [USDT deposit](https://bscscan.com/tx/0x0c25b628fbf53fbf23dde9fc650eae09589c0d1791efaa7ed01f1f4c4204b30c) | [Execution log 636](https://explorer.anoma.net/transactions/56_0x0c25b628fbf53fbf23dde9fc650eae09589c0d1791efaa7ed01f1f4c4204b30c_636) |
| 3 | 140656146 | [USDT withdrawal](https://bscscan.com/tx/0xde73506d852645045f282bf7a70ca8be4dabe08a36256c804fffeb10570eb51f) | [Execution log 702](https://explorer.anoma.net/transactions/56_0xde73506d852645045f282bf7a70ca8be4dabe08a36256c804fffeb10570eb51f_702) |
| 4 | 140600240 | [Adapter execution](https://bscscan.com/tx/0x571b11a41ac70208082902759b5bc9ca68677d3ffc2a7915bf57b9fe6fcdc3e7) | [Execution log 244](https://explorer.anoma.net/transactions/56_0x571b11a41ac70208082902759b5bc9ca68677d3ffc2a7915bf57b9fe6fcdc3e7_244) |
| 5 | 140663541 | [USDC deposit](https://bscscan.com/tx/0x94c4849245ce5f448de5ab2b078c4acf2c5a7866c7612b0ee3b9cb273bafc0c7) | [Execution log 516](https://explorer.anoma.net/transactions/56_0x94c4849245ce5f448de5ab2b078c4acf2c5a7866c7612b0ee3b9cb273bafc0c7_516) |
| 6 | 140663885 | [Asset outside coverage](https://bscscan.com/tx/0xe14ea78a67da768f40511a4fba2a7eeb2048005fe2d2d2ab47f7a4169d186957) | [Execution log 467](https://explorer.anoma.net/transactions/56_0xe14ea78a67da768f40511a4fba2a7eeb2048005fe2d2d2ab47f7a4169d186957_467) |

**Catalogue correction.** In example 5 the supplied description calls the allowance the maximum. Decoding the original data at log 509 yields `(2^256 − 1) − 98003000000000000000`. The allowance is **near** the maximum. Logs 508 and 510 independently agree on 98.003 USDC. In example 2 log 629 contains exactly zero while logs 628 and 630 both show 2 USDT. The raw file is unchanged.

## Protocol and privacy

- [Contract manifest](manifest.md) records the pinned Anoma deployments, ABI sources, BNB Chain network documentation and both token registries.
- [AnomaPay architecture](https://docs.anoma.net/anoma-pay-architecture) explains why a transaction service can be the public submitter while another address supplies tokens.
- [Privacy guarantees](https://docs.anoma.net/anoma-pay-privacy-guarantees) distinguish what a public observer sees at entry and exit from what processing services can see.
- [Transfers](https://docs.anoma.net/transfers) describe the roles of the forwarder and Permit2. [Resources](https://docs.anoma.net/resources) explain why a receipt alone cannot determine the recipient's current spendable balance. This app never asks for keys or decrypts private resources.
- The [BNB Privacy Hackathon listing](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) links to [AnomaPay](https://anomapay.app/) and describes the privacy education track. No sponsorship or endorsement is implied.

## Design and software

The [wordmark](../src/identity/did-it-shield.svg) uses original SVG paths. The three i’s and the question mark share an angled dot. The [receipt mark](../src/identity/receipt-mark.svg) and [browser icon](../src/identity/favicon.svg) use the first two letters. The [chrome receipt illustration](../src/identity/chrome-receipt.webp) was generated with AI for this project and is embedded as a local WebP image.

Headings, controls and body text use the variable version of DM Sans (weights 100–1000). The static and standalone builds bundle the font from `@fontsource-variable/dm-sans` and include the SIL Open Font License 1.1. No font service receives a request.

The [MIT license](../LICENSE) covers original project code. Public receipt data, third-party software and product names retain their respective provenance and terms. The interface uses [React and React DOM](https://github.com/facebook/react), [viem](https://github.com/wevm/viem) for event handling and [Lucide](https://lucide.dev/license) for interface icons. The receipt mark is original. Exact dependency versions and license metadata are recorded in [package-lock.json](../package-lock.json).
