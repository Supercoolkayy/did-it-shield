# Did It Shield? · Receipt checker redesign

The December 27, 2026 redesign keeps the approved lettering in black. The first screen pairs a chrome receipt with the transaction checker and a clearly labeled public example. The same paper edges, type, and color cues continue into the result, comparison, file flow, privacy notice and offline edition.

[Desktop](screenshots/home-1440.png) · [Phone](screenshots/home-390.png) · [Comparison](screenshots/comparison-1440.png) · [Mismatch](screenshots/review-390.png) · [Long amount and identifiers](screenshots/withdrawal-768.png) · [Offline](screenshots/offline-320.png)

## Verification

The Windows run used Node 24.24.0 and headless Chrome. Type checking and formatting passed. All 109 unit tests and 26 Playwright tests passed, without skips or retries. The browser suite used local provider fixtures. It covered the offline file with networking disabled, all six public examples, local files, keyboard controls, consent, privacy, cancellation and support text. It captured 23 screenshots across widths of 320, 390, 768, 1024 and 1440 pixels. The short viewport checks also included 635 by 670 pixels and 1280 by 720 pixels.

During testing, the comparison button received a visible and accessible example label. The layout now reserves space for both main actions on short screens and separates the chrome illustration from the description. Text stays opaque while disclosures open. Automated axe checks passed at 390 and 1440 pixels. The run covered browser viewports on Windows. Physical phones and other browser engines remain untested for this revision.

A separate live check used the supplied public 2 USDT example with the production files served locally. On December 27 at 05:55:54 UTC, the chain, transaction receipt, block at height 140655361 and latest height requests to BNB Chain all returned HTTP 200. The canonical block matched. Chrome displayed **Deposit recorded** and **2 USDT**. The checker also revealed the expected public reference and copied the sanitized support message. Private account credit and finality remain outside this observation.

## Reproducing the checks

Follow the [build and test instructions](../README.md) to build both editions. Run the browser tests against a local server. The optional live check uses the public sample hash and the BNB Chain endpoint.
