import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeHelp,
  FileSignature,
  Layers,
  ChevronDown,
  CircleHelp,
  Eye,
  FileUp,
  CopyCheck,
  WalletMinimal,
  Trash2,
  X,
  WifiOff,
} from 'lucide-react'
import { parseReceipt } from './core/parser'
import fixtures from './fixtures/bsc-receipts.json'
import { isHash, lookup } from './rpc'
import { inspectFile } from './file'
import { Network, Sculpture, Barcode } from './Art'
import wordmark from './identity/did-it-shield.svg?inline'
import { Modal, type Sheet } from './Modal'
import { Receipt, type RecordView } from './Receipt'
import './style.css'

const offline = import.meta.env.MODE === 'offline'
const examples = [
  'Approval only',
  '2 USDT deposit',
  'USDT withdrawal',
  'Adapter execution',
  '98.003 USDC deposit',
  'Unsupported token',
]
const compareLabel = 'Compare two successful transactions'
const exampleIcons = [FileSignature, ArrowDownLeft, ArrowUpRight, Layers, ArrowDownLeft, BadgeHelp]
type Selection = number | 'pair'
function Featured({ onSelect, active }: { onSelect: (v: Selection) => void; active?: Selection }) {
  return (
    <button
      className="featured"
      aria-description="Uses two unrelated public examples."
      aria-pressed={active === 'pair'}
      onClick={() => onSelect('pair')}
    >
      <span className="compare-icon">
        <CopyCheck />
        <span>Example</span>
      </span>{' '}
      <span className="feature-label">{compareLabel}</span>
      <ArrowUpRight />
    </button>
  )
}

function Examples({
  onSelect,
  active,
  compact,
}: {
  onSelect: (v: Selection) => void
  active?: Selection
  compact: boolean
}) {
  const [more, expand] = useState(false)
  return (
    <section className="examples" aria-label="Public examples">
      <div className="sample-head">
        <h2>Example receipts</h2>
        {!compact && (
          <button className="text more" aria-expanded={more} onClick={() => expand(!more)}>
            {more ? 'Show fewer examples' : 'View all 6 examples'}
            <ChevronDown />
          </button>
        )}
      </div>
      {compact && <Featured onSelect={onSelect} active={active} />}
      <div className="sample-list">
        {examples.slice(0, compact || more ? 6 : 3).map((label, i) => {
          const Icon = exampleIcons[i]
          return (
            <button
              className="sample"
              key={label}
              onClick={() => onSelect(i)}
              aria-pressed={active === i}
            >
              <span className="sample-icon">
                <Icon aria-hidden="true" />
              </span>
              <span>{label}</span>
              <ArrowRight />
            </button>
          )
        })}
      </div>
      <div className="sample-picker">
        <select
          className="sample-select"
          aria-label="Choose a public example"
          value={active ?? ''}
          onChange={(e) => onSelect(e.target.value === 'pair' ? 'pair' : Number(e.target.value))}
        >
          <option disabled value="">
            Choose an example
          </option>
          {compact && <option value="pair">Compare two receipts</option>}
          {examples.map((label, i) => (
            <option value={i} key={label}>
              {label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" />
      </div>
    </section>
  )
}

function App() {
  const [view, setView] = useState<RecordView | null>(null)
  const [active, setActive] = useState<Selection>()
  const [hash, setHash] = useState('')
  const [sheet, setSheet] = useState<Sheet>()
  const [problem, setProblem] = useState('')
  const [fileError, setFileError] = useState('')
  const [notice, announce] = useState('')
  const [busy, setBusy] = useState<'rpc' | 'file'>()
  const [drag, setDrag] = useState(false)
  const [revision, revise] = useState(0)
  const [inputOpen, openInput] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const openFile = useRef<HTMLButtonElement>(null)
  const operation = useRef<AbortController | null>(null)
  const focusResult = useRef(false)
  const compact = Boolean(view)

  useEffect(() => {
    if (sheet || !view || !focusResult.current) return
    focusResult.current = false
    window.scrollTo(0, 0)
    document.getElementById('verdict')?.focus({ preventScroll: true })
  }, [sheet, view])

  function stop() {
    operation.current?.abort()
    operation.current = null
    setBusy(undefined)
    setProblem('')
    setFileError('')
    announce('')
  }
  function clear() {
    stop()
    setSheet(undefined)
    setView(null)
    setActive(undefined)
    setHash('')
    openInput(false)
    setDrag(false)
    if (file.current) file.current.value = ''
    announce('Check cleared.')
    requestAnimationFrame(() => {
      window.scrollTo(0, 0)
      const firstControl = offline ? openFile.current : input.current
      firstControl?.focus({ preventScroll: true })
    })
  }
  useEffect(() => {
    const reset = () => {
      stop()
      setSheet(undefined)
      setView(null)
      setActive(undefined)
      setHash('')
      openInput(false)
    }
    window.addEventListener('pagehide', reset)
    return () => window.removeEventListener('pagehide', reset)
  }, [])
  function show(result: RecordView, selection?: Selection) {
    stop()
    focusResult.current = true
    setHash('')
    setView(result)
    setActive(selection)
    revise((n) => n + 1)
    openInput(false)
    announce(result.source === 'pair' ? 'Example comparison ready.' : 'Receipt check ready.')
  }
  function example(index: Selection) {
    if (index === 'pair')
      show({ source: 'pair', control: parseReceipt(fixtures[0]), a: parseReceipt(fixtures[1]) }, index)
    else show({ source: 'example', a: parseReceipt(fixtures[index]) }, index)
  }
  function preview(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    stop()
    if (!isHash(hash)) {
      setProblem(
        /^0x[0-9a-f]{40}$/i.test(hash)
          ? 'That looks like a wallet address. Use the transaction hash instead.'
          : 'Enter 0x followed by exactly 64 hexadecimal characters.',
      )
      input.current?.focus()
      return
    }
    if (offline) {
      setProblem('Live lookup is disabled in the offline file. Open a receipt or choose an example.')
      return
    }
    setSheet('consent')
  }
  function begin(type: 'rpc' | 'file') {
    stop()
    setView(null)
    setActive(undefined)
    const control = new AbortController()
    operation.current = control
    setBusy(type)
    announce(type === 'rpc' ? 'Checking BNB Smart Chain…' : 'Reading receipt…')
    return control.signal
  }
  async function confirm() {
    if (offline || sheet !== 'consent') return
    setSheet(undefined)
    const signal = begin('rpc')
    const result = await lookup(hash, signal)
    if (signal.aborted) return
    stop()
    if (result.ok)
      show({
        source: 'rpc',
        a: parseReceipt(result.receipt),
        checkedAt: result.checkedAt,
        confirmations: result.confirmations,
      })
    else setProblem(result.message)
  }
  async function read(files: FileList | null) {
    if (!files?.length) return
    const chosen = files[0]
    const multiple = files.length > 1
    if (file.current) file.current.value = ''
    const signal = begin('file')
    try {
      if (multiple) throw Error('Open one receipt file at a time.')
      const a = await inspectFile(chosen)
      if (!signal.aborted) show({ source: 'file', a })
    } catch (err) {
      if (signal.aborted) return
      stop()
      setFileError(
        err instanceof Error ? err.message : 'Cannot open this file. Choose a receipt JSON file.',
      )
      openFile.current?.focus()
    }
  }
  function cancel() {
    stop()
    setSheet(undefined)
    if (busy === 'file') {
      announce('File check cancelled.')
      openFile.current?.focus()
    } else if (busy === 'rpc') {
      announce('Lookup cancelled. The provider may have received the hash.')
      input.current?.focus()
    } else announce('Lookup cancelled. Nothing was sent.')
  }
  const clearHash = !compact && !offline && Boolean(hash || problem)
  return (
    <>
      <header className={compact ? 'has-receipt' : undefined}>
        <div className="shell row">
          <button className="brand" onClick={clear}>
            <img src={wordmark} alt="Did It Shield?" width="770" height="110" />
          </button>
          <div className="nav">
            <span className="network">
              <Network />
              BNB Smart Chain
            </span>
            <button
              className="privacy"
              onClick={() => setSheet('privacy')}
              aria-label="Privacy"
              title="Privacy"
            >
              <Eye />
              <span>Privacy</span>
            </button>
            {compact && (
              <button
                className="clear"
                onClick={clear}
                aria-label="Clear this check"
                title="Clear this check"
              >
                <Trash2 />
                <span>Clear this check</span>
              </button>
            )}
          </div>
        </div>
      </header>
      <main className={'shell' + (offline ? ' portable' : '')}>
        <div className={compact ? 'results' : 'start'}>
          {!compact && (
            <>
              <div className="intro">
                <h1>
                  <span>Should I</span> <span>top up</span> <span>again?</span>
                </h1>
                <Sculpture />
                <p>Check what your BNB Smart Chain transaction did before you send more money.</p>
              </div>
            </>
          )}
          {view && <Receipt key={revision} view={view} />}
          <div className={'desk' + (inputOpen ? ' opened' : '')}>
            {compact && (
              <button
                className="mobile-edit text"
                onClick={() => openInput(!inputOpen)}
                aria-expanded={inputOpen}
              >
                Check another receipt
                <ChevronDown />
              </button>
            )}
            <section className="entry" aria-label="Check a transaction">
              <div className="entry-title row">
                <h2>{offline ? 'Open a receipt' : 'Check a receipt'}</h2>
                <Barcode />
              </div>
              {!offline && (
                <form autoComplete="off" onSubmit={preview}>
                  <div className="row labelrow">
                    <label htmlFor="hash">Transaction hash</label>
                    <button
                      className="text"
                      type="button"
                      onClick={() => setSheet('hash')}
                      aria-label="Where to find it"
                      title="Where to find the hash"
                    >
                      <CircleHelp />
                      <span>Where to find it</span>
                    </button>
                  </div>
                  <div className="lookup-row">
                    <div className="hash-field">
                      <input
                        id="hash"
                        placeholder="Paste transaction hash (0x…)"
                        value={hash}
                        ref={input}
                        onChange={(e) => {
                          stop()
                          setHash(e.target.value)
                        }}
                        spellCheck={false}
                        autoCapitalize="none"
                        autoComplete="off"
                        aria-invalid={problem && !isHash(hash) ? true : undefined}
                        aria-describedby={problem ? 'issue' : undefined}
                      />
                      {clearHash && (
                        <button
                          type="button"
                          aria-label="Clear this check"
                          title="Clear this check"
                          onClick={clear}
                        >
                          <X />
                        </button>
                      )}
                    </div>
                    {busy === 'rpc' ? (
                      <button
                        key="cancel"
                        type="button"
                        className="secondary lookup"
                        onClick={(e) => {
                          e.preventDefault()
                          cancel()
                        }}
                      >
                        <X />
                        Cancel lookup
                      </button>
                    ) : (
                      <button
                        key="submit"
                        type="submit"
                        className="primary lookup"
                        aria-label="Look up transaction"
                      >
                        <span>
                          Look up<span className="long-label"> transaction</span>
                        </span>
                        <ArrowRight />
                      </button>
                    )}
                  </div>
                  {problem && (
                    <p role="alert" id="issue">
                      {problem}
                    </p>
                  )}
                </form>
              )}
              {notice && busy !== 'file' && (!view || hash) && <p className="notice">{notice}</p>}
              <input
                type="file"
                ref={file}
                hidden
                accept=".json,application/json"
                onChange={(e) => read(e.target.files)}
              />
              {!offline && (
                <div className="or" aria-hidden="true">
                  or
                </div>
              )}
              <div className="file-row">
                <button
                  ref={openFile}
                  aria-describedby={fileError ? 'file-error' : undefined}
                  className={'drop' + (drag ? ' drag' : '')}
                  onClick={() => file.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDrag(true)
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDrag(false)
                    read(e.dataTransfer.files)
                  }}
                >
                  <FileUp />
                  <span>
                    <strong>Open receipt file</strong>
                    <small>JSON file · Up to 256 KiB</small>
                  </span>
                </button>
                <button
                  className="text file-help"
                  aria-label="How to get a receipt file"
                  title="How to get a receipt file"
                  onClick={() => setSheet('file')}
                >
                  <CircleHelp />
                  <span>How to get a receipt file</span>
                </button>
              </div>
              {fileError && (
                <p id="file-error" role="alert">
                  {fileError}
                </p>
              )}
              {busy === 'file' && (
                <div className="row file-progress">
                  <span>{notice}</span>
                  <button className="text" onClick={cancel}>
                    Cancel file check
                  </button>
                </div>
              )}
              {!compact && (
                <p className="assurance">
                  <WalletMinimal aria-hidden="true" />
                  No wallet connection required.
                </p>
              )}
              {offline && (
                <p className="offline">
                  <WifiOff />
                  Hash lookup is unavailable offline.
                </p>
              )}
              {!compact && !clearHash && (fileError || busy === 'file') && (
                <button className="text reset" onClick={clear}>
                  <Trash2 />
                  Clear this check
                </button>
              )}
            </section>
            {!compact && <Featured onSelect={example} />}
            <Examples
              key={compact ? 'result' : 'home'}
              onSelect={example}
              active={active}
              compact={compact}
            />
          </div>
        </div>
        <span role="status" className="sr">
          {notice}
        </span>
      </main>
      <footer>
        <div className="shell row">
          <span className="independent">
            <img alt="" src={wordmark} width="770" height="110" />
            <span>Independent tool for AnomaPay users</span>
          </span>
          <button className="text" onClick={() => setSheet('privacy')}>
            How your data is used <ArrowRight />
          </button>
        </div>
      </footer>
      {sheet && (
        <Modal
          sheet={sheet}
          close={() => (sheet === 'consent' ? cancel() : setSheet(undefined))}
          confirm={confirm}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
