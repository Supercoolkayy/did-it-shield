import { useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Mail,
  Scale,
  AlertTriangle,
  ArrowUp,
  Files,
  FileInput,
  Radio,
  UserRound,
} from 'lucide-react'
import type { Analysis, Evidence } from './core/parser'
import { blank, display, compare, type Expectations } from './core/compare'
import { supportMessage } from './core/support'

export type RecordView = { a: Analysis } & (
  | { source: 'rpc'; checkedAt: string; confirmations: bigint }
  | { source: 'example' | 'file' }
  | { source: 'pair'; control: Analysis }
)

const labels = {
  pair: 'Public examples',
  example: 'Public example',
  file: 'Local file · Origin unverified',
  rpc: 'Observed via BSC RPC',
}
const sourceIcons = { pair: Files, example: FileText, file: FileInput, rpc: Radio }
const titles = {
  deposit: 'Deposit recorded',
  withdrawal: 'Withdrawal recorded',
  approval: 'Permission only',
  execution: 'Execution seen, no public top-up shown',
  reverted: 'Transaction reverted',
  review: 'Needs review',
}
const steps = {
  deposit: 'Check your private balance in AnomaPay before sending more money.',
  withdrawal: 'Look for the incoming transfer in the receiving wallet.',
  approval: 'Check your wallet history for a separate deposit.',
  execution: 'Open AnomaPay to check your private activity.',
  reverted: 'Check your wallet for any other attempts before you try again.',
  review: 'Check the original receipt in your wallet before sending more money.',
}

function mask(s: string, reveal = false) {
  return reveal ? s : s.slice(0, 6) + '…' + s.slice(-4)
}
function explain(a: Analysis, local: boolean) {
  switch (a.kind) {
    case 'deposit':
      return local
        ? 'This file shows a transfer into Anoma’s forwarder. It can’t confirm a private credit.'
        : 'The transfer reached Anoma’s forwarder. This receipt can’t confirm a private credit.'
    case 'withdrawal':
      return local
        ? 'This file shows a transfer from Anoma’s forwarder to a public wallet.'
        : 'Anoma’s forwarder sent the tokens to a public wallet. The amount and destination are public.'
    case 'approval':
      return 'This receipt shows a spending limit, with no deposit or known link to AnomaPay. The limit may have changed.'
    case 'execution':
      return 'This receipt shows activity on Anoma’s adapter. It shows no public deposit, withdrawal or private recipient.'
    case 'reverted':
      return 'This receipt reports a revert. Other attempts have their own receipts.'
    default:
      return a.reason
  }
}
function eventText(e: Evidence, a: Analysis, brief = false) {
  const value = e.value === undefined ? '' : display(e.value) + ' ' + a.token
  switch (e.name) {
    case 'Transfer':
      if (brief) return value + ' in'
      return value + (a.kind === 'deposit' ? ' into the forwarder.' : ' to a public wallet.')
    case 'Wrapped':
      if (brief) return 'Same wallet and amount'
      return value + ' from the same funding address.'
    case 'Unwrapped':
      return value + ' to the same receiving address.'
    case 'Approval':
      return e.value === 0n
        ? brief
          ? 'Zero allowance'
          : 'Zero allowance at this log.'
        : e.value! > 10n ** 70n
          ? 'The contract recorded a large spending limit.'
          : 'Spending limit of ' + value + '.'
    case 'TransactionExecuted':
      return brief ? 'Adapter ran' : 'Anoma’s adapter finished the transaction.'
  }
}
function Rows({
  a,
  details = false,
  reveal = false,
}: {
  a: Analysis
  details?: boolean
  reveal?: boolean
}) {
  return (
    <ol className="logs">
      {a.events.map((e) => (
        <li key={e.index}>
          <div className="event-id">
            <span>#{e.index}</span> <strong>{e.name}</strong>
          </div>
          <div>{eventText(e, a, !details)}</div>
          {details && reveal && (
            <div className="extra">
              <div>
                Emitter <code>{e.emitter}</code>
              </div>
              {e.from && (
                <div>
                  {e.name === 'Approval' ? 'Owner' : 'From'} <code>{e.from}</code>
                </div>
              )}
              {e.to && (
                <div>
                  {e.name === 'Approval' ? 'Spender' : 'To'} <code>{e.to}</code>
                </div>
              )}
              {e.value !== undefined && (
                <div>
                  Base units <code>{e.value.toString()}</code>
                </div>
              )}
            </div>
          )}
        </li>
      ))}
    </ol>
  )
}
function Pair({ a, control }: { a: Analysis; control: Analysis }) {
  return (
    <div className="pair">
      {[control, a].map((item, i) => (
        <div key={i}>
          <div className="pair-status">
            <span>Receipt {i ? 'B' : 'A'}</span> Success
          </div>
          <h2>{titles[item.kind]}</h2>
          <Rows a={item} />
          <p className="control-note">
            {i
              ? 'The transfer amount comes from #628. The zero in #629 is a spending limit.'
              : 'No USDT transfer appears here. This approval has no known link to AnomaPay.'}
          </p>
        </div>
      ))}
    </div>
  )
}

function EvidenceDetails({ a, label }: { a: Analysis; label?: string }) {
  const [reveal, toggle] = useState(false)
  if (!a.txHash) return null
  return (
    <details
      className="fold"
      onToggle={(e) => {
        if (!e.currentTarget.open) toggle(false)
      }}
    >
      <summary>
        <FileText />
        {label || 'Receipt evidence'} <ChevronDown />
      </summary>
      <div className="details-body">
        <div className="row meta-row">
          <strong>Block {a.block?.toString()}</strong>
          <button className="text" onClick={() => toggle(!reveal)}>
            {reveal ? <EyeOff /> : <Eye />}
            {reveal ? 'Hide identifiers' : 'Reveal identifiers'}
          </button>
        </div>
        <dl className={reveal ? 'revealed' : ''}>
          <div>
            <dt>Transaction hash</dt>
            <dd>{mask(a.txHash, reveal)}</dd>
          </div>
          {a.blockHash && (
            <div>
              <dt>Block hash</dt>
              <dd>{mask(a.blockHash, reveal)}</dd>
            </div>
          )}
          {a.submitter && (
            <div>
              <dt>Outer submitter</dt>
              <dd>{mask(a.submitter, reveal)}</dd>
            </div>
          )}
          {a.wallet && (
            <div>
              <dt>{a.kind === 'deposit' ? 'Funding' : 'Receiving'} address</dt>
              <dd>{mask(a.wallet, reveal)}</dd>
            </div>
          )}
        </dl>
        {a.wallet && (
          <p>
            A service can submit the transaction and pay the network fee. The transfer shows the{' '}
            {a.kind === 'deposit' ? 'funding' : 'receiving'} wallet.
          </p>
        )}
        <Rows a={a} details reveal={reveal} />
      </div>
    </details>
  )
}

function Visibility({ a }: { a: Analysis }) {
  return (
    <div className="visibility">
      <div>
        <h3>
          <Eye />
          Visible on BSC
        </h3>
        <p>
          {a.wallet ? (
            <>
              {a.kind === 'deposit' ? 'Funding' : 'Receiving'} address <code>{mask(a.wallet)}</code>,
              token and amount. A service may have paid the network fee.
            </>
          ) : a.kind === 'approval' ? (
            'The approving wallet, the spender and the limit at the time of approval.'
          ) : (
            'Public receipts show the transaction ID, the submitting address and the event logs.'
          )}
        </p>
      </div>
      <div>
        <h3>
          <UserRound />
          Only you can check in AnomaPay
        </h3>
        <p>
          Your private balance and any credit. A receipt can’t identify the owner or a later private
          recipient.
        </p>
      </div>
    </div>
  )
}

function Support({ message }: { message: string }) {
  const [feedback, setFeedback] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      setFeedback('Message copied.')
    } catch {
      setFeedback('Clipboard unavailable. Select the message and copy it manually.')
    }
  }
  return (
    <details className="fold" onToggle={() => setFeedback('')}>
      <summary>
        <Mail />
        Prepare a support message <ChevronDown />
      </summary>
      <div className="details-body">
        <p>Amounts, addresses and transaction IDs are left out. Nothing is sent.</p>
        <blockquote>{message}</blockquote>
        <button className="secondary" onClick={copy}>
          <Copy />
          Copy message
        </button>
        <span role="status" className="feedback">
          {feedback}
        </span>
      </div>
    </details>
  )
}
function comparison(a: Analysis, expected: Expectations, typing: boolean) {
  const result = compare(a, expected)
  const { fields } = result
  const partial = typing && /^\d+\.$/.test(expected.amount)
  const wallet = a.kind === 'deposit' ? 'Funding wallet' : 'Receiving wallet'
  const warnings: string[] = []
  if (fields.amount === 'Invalid' && !partial) warnings.push('Check the amount format.')
  if (fields.token === 'Differs') warnings.push('This receipt is in ' + a.token + '.')
  else if (result.difference) warnings.push(result.difference)
  if (fields.wallet === 'Differs') warnings.push(wallet + ' differs.')
  if (fields.wallet === 'Invalid') warnings.push('Check the wallet address format.')
  return { ...result, partial, wallet, warning: warnings.join(' ') }
}

function ExpectationsForm({
  expected,
  update,
  pair,
  result,
  onTyping,
}: {
  expected: Expectations
  update: (v: Expectations) => void
  pair: boolean
  result: ReturnType<typeof comparison>
  onTyping: (value: boolean) => void
}) {
  const [editing, edit] = useState(true)
  const amount = useRef<HTMLInputElement>(null)
  const comparing = Object.values(expected).some(Boolean)
  function field(key: keyof Expectations) {
    const status = result.fields[key]
    const pending = key === 'amount' && result.partial
    const invalid =
      key === 'wallet'
        ? 'Use 0x and 40 hex characters.'
        : 'Use a positive number or zero, with up to 18 decimal places.'
    return (
      <span
        className={'field-status ' + status}
        id={'comparison-' + key}
        hidden={!comparing || pending}
      >
        {status === 'Invalid' ? invalid : status}
      </span>
    )
  }
  return (
    <div className="details-body checks">
      <div className="compare-hint">
        <p>
          {pair
            ? 'What did you expect for receipt B?'
            : 'Fill in what you know. These details stay on this device.'}
        </p>
        {pair && (
          <button
            className="text preset"
            onClick={(event) => {
              const section = event.currentTarget.closest('details')
              update({ ...expected, token: 'USDT', amount: '2.01' })
              requestAnimationFrame(() => section?.scrollIntoView({ block: 'nearest' }))
            }}
          >
            Try 2.01 USDT
          </button>
        )}
      </div>
      <div className="fields">
        <label>
          Expected amount
          <input
            ref={amount}
            aria-label="Expected amount"
            aria-describedby={comparing && !result.partial ? 'comparison-amount' : undefined}
            aria-invalid={result.fields.amount === 'Invalid' && !result.partial}
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            value={expected.amount}
            onFocus={() => onTyping(true)}
            onBlur={() => onTyping(false)}
            onChange={(e) => update({ ...expected, amount: e.target.value })}
          />
          {field('amount')}
        </label>
        <label>
          Token
          <select
            aria-label="Expected token"
            aria-describedby={comparing ? 'comparison-token' : undefined}
            value={expected.token}
            onChange={(e) => update({ ...expected, token: e.target.value })}
          >
            <option value="">Select</option>
            <option>USDT</option>
            <option>USDC</option>
          </select>
          {field('token')}
        </label>
        <label>
          {result.wallet}
          <input
            aria-label={result.wallet + ' (expected public wallet)'}
            aria-describedby={comparing ? 'comparison-wallet' : undefined}
            aria-invalid={result.fields.wallet === 'Invalid'}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            placeholder="0x… optional"
            value={editing ? expected.wallet : mask(expected.wallet)}
            onFocus={(e) => {
              edit(true)
              requestAnimationFrame(() => e.target.select())
            }}
            onBlur={() => {
              if (expected.wallet.length > 10) edit(false)
            }}
            onChange={(e) => update({ ...expected, wallet: e.target.value })}
          />
          {field('wallet')}
        </label>
      </div>
      {comparing && (
        <>
          {result.warning && (
            <p className="warning comparison-note">
              <strong>{result.warning}</strong>
              {result.differs &&
                ' Check the original transaction and what you entered. The receipt doesn’t explain the difference.'}
            </p>
          )}
          <div className="row compare-tools">
            <button
              className="text"
              onClick={() => {
                edit(true)
                update(blank)
                amount.current?.focus()
              }}
            >
              Reset comparison
            </button>
            <button
              className="text"
              onClick={() => {
                document.getElementById('verdict')?.focus({ preventScroll: true })
                window.scrollTo(0, 0)
              }}
            >
              View verdict <ArrowUp />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export function Receipt({ view }: { view: RecordView }) {
  const { a, source } = view
  const SourceIcon = sourceIcons[source]
  const missing = source === 'file' && a.chain === 'missing'
  const [expected, update] = useState(blank)
  const [typing, onTyping] = useState(false)
  const [changed, markChanged] = useState(false)
  const [opened, expand] = useState(source === 'pair')
  const result = comparison(a, expected, typing)
  const pair = source === 'pair'
  const issue = result.review || a.kind === 'review' || a.kind === 'reverted'
  const title =
    result.partial && !result.warning
      ? 'Complete the amount'
      : result.review
        ? 'Needs review'
        : pair
          ? 'Only receipt B shows a deposit'
          : titles[a.kind]
  const step = result.review
    ? 'Check for a typing error or a different transaction before sending more money.'
    : steps[a.kind]
  const message = supportMessage(result.invalid ? 'review' : a.kind, result.differs)
  const announcement = !Object.values(expected).some(Boolean)
    ? 'Comparison cleared.'
    : result.partial
      ? ''
      : result.review
        ? 'Comparison needs review. Check the highlighted fields.'
        : 'The details you entered match the receipt.'
  return (
    <article className={'receipt' + (issue ? ' caution' : '')}>
      <div className="verdict">
        <div className="row provenance">
          <span id="source">
            <SourceIcon />
            {labels[source]}
          </span>
          {a.block !== undefined && <span>Block {a.block.toString()}</span>}
        </div>
        {missing && (
          <p id="chain-note" className="warning">
            Chain ID missing. Comparing this file with known BSC patterns only.
          </p>
        )}
        <h1 id="verdict" tabIndex={-1} aria-describedby={missing ? 'source chain-note' : 'source'}>
          {title}
        </h1>
        {!pair && a.amount !== undefined && (
          <div className="amount">
            {display(a.amount)} <span>{a.token}</span>
          </div>
        )}
        {result.warning && (
          <p className="difference">
            <AlertTriangle />
            {result.warning}
          </p>
        )}
        <p className="summary">
          {pair
            ? 'These receipts are unrelated. Both show an approval. Only B sent 2 USDT to Anoma’s forwarder. Neither confirms a private credit.'
            : explain(a, source === 'file')}
        </p>
        {source === 'rpc' && (
          <p className="observed">
            {view.checkedAt.replace('T', ' ').slice(0, 19)} UTC · Canonical block matched
            <br />
            {view.confirmations.toString()} confirmations · Finality not checked
          </p>
        )}
      </div>
      <div className="next">
        <div>
          <strong>Next step</strong>
          <p>{step}</p>
        </div>
        <a
          href="https://anomapay.app/"
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
        >
          Open AnomaPay <ArrowUpRight />
        </a>
      </div>
      {pair && <Pair a={a} control={view.control} />}
      {a.wallet && (
        <details className="fold" open={opened} onToggle={(e) => expand(e.currentTarget.open)}>
          <summary>
            <Scale />
            {pair ? 'Compare the deposit' : 'Compare expected details'} <ChevronDown />
          </summary>
          <ExpectationsForm
            result={result}
            onTyping={onTyping}
            pair={pair}
            expected={expected}
            update={(v) => {
              markChanged(true)
              update(v)
            }}
          />
        </details>
      )}
      <Visibility a={a} />
      <EvidenceDetails a={a} label={pair ? 'Receipt B evidence' : undefined} />
      {pair && <EvidenceDetails a={view.control} label="Receipt A evidence" />}
      <Support key={message} message={message} />
      <span className="sr" role="status">
        {changed ? announcement : ''}
      </span>
    </article>
  )
}
