# Did It Shield?

An independent, read-only AnomaPay receipt checker for BNB Smart Chain. It helps answer **Should I top up again?** A successful wallet transaction may describe a permission change. A public deposit shows movement into the forwarder. Only the account holder can check actual private credit in AnomaPay.

## 60-second quick start

1. [Open Did It Shield?](https://supercoolkayy.github.io/did-it-shield/) in your browser. For an offline copy, run the build commands below and open `portable/Did-It-Shield.html` from disk.
2. Choose **Compare two successful transactions**. Both receipts came from block 140655361. The unrelated approval has no established link to AnomaPay. Receipt B has a zero allowance event and a 2 USDT movement.
3. Under **Compare the deposit**, choose **Try 2.01 USDT**. The verdict changes to **Needs review**. The public movement is exactly 0.01 USDT less than expected. The receipt cannot explain why.
4. Open **Prepare a support message**. Check the text and choose **Copy message**. It leaves out amounts, token names and identifiers. Nothing is sent. **Clear this check** resets the app.

![Did It Shield? transaction lookup and example receipts](docs/screenshots/home-1440.png)

[Desktop comparison](docs/screenshots/comparison-1440.png) · [Mobile review](docs/screenshots/review-390.png) · [Screenshots](docs/verification.md) · [Redesign checks](docs/redesign.md)

The [wordmark](src/identity/did-it-shield.svg) uses custom lowercase lettering. The first two letters form the [small mark](src/identity/receipt-mark.svg). Use the [transparent PNG](docs/wordmark.png) for slides. Both app builds bundle DM Sans and the [chrome receipt illustration](src/identity/chrome-receipt.webp).

## Run from source

Use Node 24 with npm on Windows or Linux. Run these commands from the directory containing `package.json`. No API key, wallet, signature or account is needed.

```sh
npm ci
npm run dev
```

Open the loopback URL printed by Vite. Stop it with Ctrl+C. For production or a disk copy, run the following.

```sh
npm run build
npm run build:offline
npm run preview -- --port 42878 --strictPort
```

Open [the local preview](http://127.0.0.1:42878/) while the server is running. If the port is occupied, use the existing demo if it is yours or choose another unused port. For a build already on disk, a static server such as `python -m http.server 42878 --bind 127.0.0.1 --directory dist` also works. The production build uses relative assets and needs HTTP. The standalone export is the file to double-click.

| Output | Use |
| --- | --- |
| `dist/` | Serve this directory only. It includes the production HTML, JS, CSS and software notices. Live lookup is opt-in. |
| `portable/Did-It-Shield.html` | Self-contained HTML with embedded CSS, scripts, receipts and software notices. Live lookup is disabled. |
| `docs/screenshots/` | Public examples only, with the five requested viewport widths. |
| `../evaluation-receipts/` | Run `npm run evaluation` to create or verify six individual public JSON files here. Open a file in either edition to try the file flow. |

## Check a receipt

- **Local file** accepts one UTF-8 `.json` file up to 256 KiB. Use your wallet or explorer’s receipt export, or save the output of `eth_getTransactionReceipt` from a BSC node. Keep the complete result object or its JSON-RPC response envelope. Transaction summaries, screenshots, wallet backups and lists of transfers are unsuitable. The file stays on the device. A chain claim in a file is unverified. A missing chain ID permits only a comparison with known BSC patterns.
- **Live check** accepts a public transaction hash with 64 hexadecimal digits following `0x`. Review the privacy prompt. Only **Check on BSC** contacts `https://bsc-dataseed.bnbchain.org/`. The provider sees the IP address and transaction hash. No fallback provider is used. Check the network and transaction in your wallet when a result is ambiguous. Never paste a private key or recovery phrase.
- **Results** distinguish public deposits, withdrawals, permissions, execution, reverts and cases needing review. Compare the public wallet, token and amount locally. The transfer identifies the public funding or receiving address. The outer submitter can be a service. A mismatch takes priority, even when the public evidence is otherwise consistent.
- **Private activity** must be checked separately at [AnomaPay](https://anomapay.app/). The link carries no transaction data. Do not repeat a payment based solely on a receipt.

## Test

The deterministic browser suite expects both builds. It starts its own local production server on 42876. Allow Playwright to install Chromium once. On a minimal Linux image use `npx playwright install --with-deps chromium`.

```sh
npm run typecheck
npm test
npm run build
npm run build:offline
npx playwright install chromium
npm run test:e2e
```

To use an installed Chrome instead, set `$env:PW_CHANNEL='chrome'` in PowerShell or `export PW_CHANNEL=chrome` on Linux. Set `CAPTURE` to `docs/screenshots` only when deliberately refreshing the public sample screenshots. CI runs on Node 24 for Windows and Linux without live checks.

The following **optional live tests** transmit the second supplied public hash to the named provider. The browser test uses the production build and a separate local server on 42877. The test copies a fixed support message in the headless browser. Confirmation counts change over time.

```sh
npm run live
npm run live:browser
```

## Integrate the parser

Import `parseReceipt` from [src/core/parser.ts](src/core/parser.ts) with its sibling TypeScript modules and the locked viem dependency. It accepts an unknown raw JSON object or result envelope, performs no I/O and returns an `Analysis`. Use [readJSON](src/core/json.ts) at a text boundary to reject duplicate keys. Quantities in `Analysis` use bigint. Keep provenance, chain verification, canonical block membership and private account checks separate. The [integration example](examples/integration.ts) binds an existing receipt to a trusted chain and expected public hash.

## Evidence and scope

- [Evidence matrix](docs/evidence.md) and [contract manifest](docs/manifest.md) explain the conservative direct-adapter patterns, token decimals, recorded version boundaries and review cases.
- [Threat model](docs/threat-model.md) and [source attribution](docs/sources.md) cover privacy, hosting and the correction to the USDC allowance description.
- [Verification record](docs/verification.md) and [live replay](docs/live-check.md) distinguish deterministic tests from actual network observations.
- [Five-person evaluation](docs/evaluation.md) describes a proposed study. No participant results have been collected.
- Original code is [MIT licensed](LICENSE). The app is independent and carries no endorsement.
