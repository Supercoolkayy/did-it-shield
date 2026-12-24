# Privacy and threat model

## What the checker protects

A public transaction may still be sensitive when associated with a person, IP address or support conversation. A local receipt can include arbitrary metadata. The expected wallet, amount and token can tell a third party what the user intended to do.

| Boundary | What crosses it | Controls and limits |
| --- | --- | --- |
| Page hosting | The site host can see a visitor’s IP, request headers and ordinary static asset URLs. | The production build ships its own scripts, styles, icons and examples. It has no analytics, remote assets, service worker or error reporter. The portable edition loads from disk and its content policy forbids network connections. |
| Local processing | Receipt bytes, typed fields and example selections stay in the tab. | No URL state, analytics, browser storage, clipboard reads or automatic hash requests. The file input is cleared on selection. Clear aborts in-flight work, resets the form and destroys the result subtree, including drafts and reveals. The app also drops state on page hide. |
| Public RPC | After explicit consent the fixed BNB provider sees the requesting IP, hash and block reads. The browser may send an Origin header. | No request on typing or preview. No credentials, referrer, redirects, caching by the app, retry or fallback. The 15-second budget covers the whole check. Cancellation cannot retract a request already received by the provider. |
| External navigation | A deliberate link opens the official [AnomaPay site](https://anomapay.app/) in a separate tab. | No identifiers in the link. No referrer or opener. The external site has its own logging and trust model. No account is queried here. |
| Support | Only fixed prose goes to the clipboard on an explicit click. | No user-controlled fragments, event text, URLs or template interpolation. Clipboard access can be blocked. Select the preview manually in that case. The clipboard may persist, sync or be visible to other apps. No support service is contacted. |

## Handling adversarial data

- File extensions are a convenience. The checker verifies a single receipt or JSON-RPC envelope. It rejects oversized files before reading, ambiguous duplicate JSON keys, malformed UTF-8, excessive nesting and common wallet backup fields. These checks cannot identify every possible backup. Never use recovery material.
- The parser treats names and notes as untrusted. It verifies status, block, addresses, identity, order, signatures, emitting contracts, ABI layouts and related event values. It rejects nested RPC responses and conflicting envelope fields. A malformed chain claim blocks classification. A missing chain ID permits a local pattern comparison with an explicit warning. Even a complete chain-56 receipt from disk has unverified origin.
- RPC responses have bounded streamed bodies. A null receipt triggers a second query through the same provider. Only a matching, explicitly unmined transaction yields pending. Receipt identity, block hash and membership must agree before classification. Confirmations count the inclusion block. Neither provider honesty nor chain finality follows from these checks.
- React renders text. Static review reasons replace raw decoder errors and provider messages. No raw log viewer or arbitrary HTML is accepted. Revealing details intentionally exposes public addresses, identifiers and values to anyone looking at the screen.
- Amounts are integers in base units. Quantity comparisons use no floating point or rounding. A mismatch requires review and gives no fee explanation. Different tokens are not subtracted from each other.
- Upgrades, new routes and other assets can invalidate these patterns. See the [version boundary](manifest.md). Even a genuine event cannot establish identity, ownership, private credit, balance or a later private recipient.

## Deployment and residual risk

Use a trusted device and an independently verified build. A malicious host can replace its own files, including a meta CSP. A browser extension, OS clipboard manager, screenshot tool, developer console or compromised runtime can observe inputs. Clearing the app is a logical reset, not forensic erasure. Browser history may retain the page visit and the OS may remember the file picker location. A user can paste a secret into any textbox. A 32-byte secret can resemble a hash, so use only a public transaction ID.

For web deployment, serve only `dist/` over HTTPS with no injected scripts or form collection. The generated HTML restricts connections to the approved provider and sets a no-referrer policy. Set `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and an HTTP `Content-Security-Policy: frame-ancestors 'none'` at the host. Revalidate index.html on deploy. Hashed assets contain public code and example data only. Check cache behavior and CORS on the actual release origin. Header support varies by host. The embedded policy cannot set frame-ancestors.
