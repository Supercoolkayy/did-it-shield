import { useLayoutEffect, useRef } from 'react'
import { X, ArrowRight } from 'lucide-react'
import { ENDPOINT } from './rpc'

export type Sheet = 'privacy' | 'hash' | 'file' | 'consent'
const offline = import.meta.env.MODE === 'offline'
const info = {
  hash: {
    title: 'Where’s my transaction hash?',
    body: (
      <>
        <p>
          In your wallet, select BNB Smart Chain. Open the transaction in your activity and copy the
          hash. Some wallets call it a transaction ID.
        </p>
        <p>
          A hash starts with <code>0x</code> followed by 64 characters (0–9 and A–F). A wallet address
          has only 40 characters after <code>0x</code>.
        </p>
        <strong>Never paste a private key or recovery phrase.</strong>
      </>
    ),
  },
  file: {
    title: 'How to get a receipt file',
    body: (
      <>
        <p>
          Open the transaction in your wallet or block explorer. If it offers a JSON receipt, save it as
          a <code>.json</code> file. The size limit is 256 KiB.
        </p>
        <p>
          If you use a BSC node, call <code>eth_getTransactionReceipt</code> with the transaction hash.
          Save the full response or just the <code>result</code> object.
        </p>
        <p>
          The provider sees your IP address and hash when you request the receipt. This checker reads
          the saved file on your device and can’t verify where it came from.
        </p>
        <strong>Never open a wallet backup here.</strong>
      </>
    ),
  },
  privacy: {
    title: 'Privacy & data',
    body: (
      <>
        <h3>On this device</h3>
        <p>
          Files, examples and comparisons stay in this tab. The checker keeps no history, uses no
          analytics and can’t access your wallet. Clearing a check leaves copied text on your clipboard.
        </p>
        <h3>{offline ? 'Offline copy' : 'On the web'}</h3>
        <p>
          {offline
            ? 'This file opens from disk. Live lookup is disabled.'
            : 'The web host sees your IP address when the page loads.'}{' '}
          The AnomaPay link opens a separate site without sending your receipt.
        </p>
        {!offline && (
          <>
            <h3>Optional BSC lookup</h3>
            <p>
              If you choose “Check on BSC”, <b>bsc-dataseed.bnbchain.org</b> sees your IP address and
              transaction hash. It may keep a record of both.
            </p>
          </>
        )}
        <h3>What a receipt can show</h3>
        <p>
          Anyone can see the amount and public address of a deposit or withdrawal. The receipt can’t
          tell you who owns the wallet, whether a private account received the money, its current
          balance or who received a later private transfer.
        </p>
      </>
    ),
  },
  consent: {
    title: 'Check this hash on BSC?',
    body: (
      <>
        <p id="consent-provider">
          BNB Chain’s public provider, <strong>{new URL(ENDPOINT).hostname}</strong>, will see your{' '}
          <strong>IP address and transaction hash</strong>. It may store them together.
        </p>
        <p id="key-warning" className="key-warning">
          Use the transaction ID from your wallet activity.{' '}
          <strong>Never enter a private key or recovery phrase.</strong>
        </p>
        <p>The checker verifies the network and block. It can’t read your private balance.</p>
        <p>To keep the hash on this device, cancel and open a saved receipt.</p>
      </>
    ),
  },
}

export function Modal({
  sheet,
  close,
  confirm,
}: {
  sheet: Sheet
  close: () => void
  confirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  const data = info[sheet]
  return (
    <dialog
      aria-labelledby="sheet-title"
      aria-describedby={sheet === 'consent' ? 'consent-provider key-warning' : undefined}
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <section>
        <div className="row">
          <h2 id="sheet-title">{data.title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {data.body}
        {sheet === 'consent' ? (
          <div className="actions">
            <button className="secondary" onClick={close}>
              Cancel
            </button>
            <button className="primary" onClick={confirm}>
              Check on BSC <ArrowRight />
            </button>
          </div>
        ) : (
          <button className="primary done" onClick={close}>
            Done
          </button>
        )}
      </section>
    </dialog>
  )
}
