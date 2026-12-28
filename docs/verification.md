# Local verification record · 24 December 2026

The release checks below cover the earlier design. The screenshot links now show the [December 27 redesign](redesign.md).

Tested locally on Windows with Node 24.24.0, npm 11.6.2 and Playwright using installed Chrome in headless mode. The local production site and portable file passed. No public site, account, private balance or participant was involved.

## Test results

| Check | Observed result |
| --- | --- |
| Supplied receipts | All six matched the [evidence matrix](evidence.md). The 46,725 original bytes match SHA-256 `64b83d1a2aed17a7a3fa20374bdead63c31e16ad570431655d4b72b386d6a917`. |
| Installation and builds | Installed 121 packages in a clean directory from the lockfile and npm cache. Strict TypeScript and formatting checks passed. All four static files and the standalone HTML were byte-identical across the clean and working builds. |
| Vitest | **109 passed** across three files. 41 parser, 43 RPC and 25 local input, comparison and redaction tests. |
| Playwright | **26 passed** in the full release run and all 26 passed again in the clean directory. 12 local, keyboard, accessibility and privacy tests, eight simulated provider scenarios and six layout tests. |
| Accessibility | Ten scans using the selected WCAG A/AA rules reported zero violations. Home, privacy, consent, mismatch with support open, and withdrawal with evidence open at 390 and 1440 px. Also exercised keyboard navigation, focus restoration and form errors. Automated checks cannot establish full conformance. |
| Browser privacy | No external requests from the monitored examples or file checks. No RPC requests during typing, preview or cancellation before consent. Checked synthetic markers against logs, errors, URLs, resource names, browser storage and caches. |
| Offline | Opened the portable HTML directly in a disconnected browser. Exercised all six examples, the local withdrawal, 2.01 comparison, support preview, explicit copy and clear. No outbound requests observed. |
| Support | Compared the actual browser clipboard with the redacted preview in a controlled test. Confirmed an unavailable clipboard leaves the preview available for manual copy. The app itself does not read the clipboard. |
| Live BSC | Node and Chrome observed the public 2 USDT deposit and matched the canonical block hash from the same provider. See [live replay](live-check.md) for the hash, UTC times, chain 56, block 140655361 and confirmation counts. The other five cases were checked locally. |
| Trial pack | Each individual JSON file loaded in the local reader with the same result as its source fixture. Rejoining the six objects reproduced the original catalogue byte for byte. |

## Issues fixed and checked

- Conflicting RPC fields inside a receipt could survive the outer envelope checks. Nested and hybrid responses now return **Needs review**. Malformed chain claims no longer trigger a contradictory missing-chain warning.
- Canceling consent preserves the previous comparison. A delayed result no longer dismisses the privacy dialog. Focus moves to the new verdict when the reader closes that dialog.
- The 320 px comparison test checks that **Try 2.01 USDT** brings the exact 0.01 shortfall into view. A partial decimal can be completed before validation on blur. Wallet and token problems identify the field that differs. Reset returns focus to the amount.
- The full public hash now fits together on tablet and desktop at the tested widths. On phones identifiers wrap inside the receipt. The result comes before the secondary form in keyboard order.
- The public example, unverified file and provider result have distinct accessible source descriptions. The consent dialog warns against pasting a private key. The portable privacy dialog explains why lookup is unavailable.

## Visual review

Chrome captures use only the supplied public examples. The test suite checks the wordmark, icon, DM Sans, both Newsreader styles, horizontal overflow and initial verdict position. It also checks the header and hash help at eleven widths from 280 to 901 px. At 320 × 640, 390 × 680, 635 × 670 and 1280 × 720 it checks that the entire lookup and comparison buttons fit in the first viewport. The withdrawal review includes all 18 decimal places and the unmasked public identifiers.

Offline first screen at [320 px](screenshots/offline-320.png), [390 px](screenshots/offline-390.png) and [1440 px](screenshots/offline-1440.png).

| CSS width | First screen | Two receipts | Mismatch and support | Withdrawal and identifiers |
| ---: | --- | --- | --- | --- |
| 320 | [Home](screenshots/home-320.png) | [Compare](screenshots/comparison-320.png) | [Review](screenshots/review-320.png) | [Evidence](screenshots/withdrawal-320.png) |
| 390 | [Home](screenshots/home-390.png) | [Compare](screenshots/comparison-390.png) | [Review](screenshots/review-390.png) | [Evidence](screenshots/withdrawal-390.png) |
| 768 | [Home](screenshots/home-768.png) | [Compare](screenshots/comparison-768.png) | [Review](screenshots/review-768.png) | [Evidence](screenshots/withdrawal-768.png) |
| 1024 | [Home](screenshots/home-1024.png) | [Compare](screenshots/comparison-1024.png) | [Review](screenshots/review-1024.png) | [Evidence](screenshots/withdrawal-1024.png) |
| 1440 | [Home](screenshots/home-1440.png) | [Compare](screenshots/comparison-1440.png) | [Review](screenshots/review-1440.png) | [Evidence](screenshots/withdrawal-1440.png) |

## Release commands

Node 24 was available on the system. The work session used a local npm 11.6.2 wrapper on PATH and an existing package cache. The cache and test output paths below are relative to the local workspace. For a new machine use the [README setup](../README.md#run-from-source).

In a fresh copy of the source with no installed packages, built output or generated HTML, run the following PowerShell commands.

```powershell
npm ci --offline --no-fund --no-audit --cache ../npm-cache
npm run typecheck
npm test -- --maxWorkers=1 --testTimeout=60000
npm run build
npm run build:offline
npm run evaluation
$env:PW_CHANNEL='chrome'
npm run test:e2e -- --output ../clean-release-tests --timeout 120000
```

In the working project, the release checks used these commands. The test server binds to loopback port 42876. Screenshot capture includes public examples only.

```powershell
node node_modules/prettier/bin/prettier.cjs --check src tests e2e scripts package.json
npm run typecheck
npm test -- --maxWorkers=1 --testTimeout=60000
npm run build
npm run build:offline
$env:PW_CHANNEL='chrome'
$env:CAPTURE='docs/screenshots'
npm run test:e2e -- --output ../../work/release-tests --timeout 120000
```

After inspecting the narrower preview, the last style adjustment kept the question on one line in short phone and split-pane windows. Both builds were regenerated, the clean copy was checked again and the expanded browser suite ran with screenshot capture unset.

```powershell
$env:PW_CHANNEL='chrome'
npm run test:e2e -- --output ../../work/compact-release --timeout 120000
```

The separate live checks used the second public example. They require network access. Only the host and provider used in this test were exercised.

```powershell
npm run live
$env:PW_CHANNEL='chrome'
npm run live:browser
```

## Limits

Chrome ran on Windows, including emulated viewport sizes. Physical phones, Safari, Firefox and the Linux CI job were not exercised. The live checks used one public BSC provider from a local origin. They cannot establish finality, private account credit or availability from a future hosted origin. No personal wallet or real user data was used. See [live observations](live-check.md) for network checks.
