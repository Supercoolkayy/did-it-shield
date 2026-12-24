import { test, expect, type Page } from '@playwright/test'
import examples from '../src/fixtures/bsc-receipts.json' with { type: 'json' }

// Synthetic identities on a copy of the public log bundle. No request goes to a real RPC.
const endpoint = 'https://bsc-dataseed.bnbchain.org/'
const hash = '0x' + 'ab'.repeat(32)
const secondHash = '0x' + 'cd'.repeat(32)
const identity = { transactionHash: hash, transactionIndex: '0x0' }
const receipt = {
  ...examples[1],
  ...identity,
  logs: examples[1].logs.map((log) => ({ ...log, ...identity })),
}
const replies: Record<string, unknown> = {
  eth_chainId: '0x38',
  eth_getTransactionReceipt: receipt,
  eth_getBlockByNumber: {
    number: receipt.blockNumber,
    hash: receipt.blockHash,
    transactions: [hash],
  },
  eth_blockNumber: '0x' + (BigInt(receipt.blockNumber) + 6n).toString(16),
}

function gate() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

async function openChecker(page: Page, mode: 'success' | 'offline' | 'rateLimit' | 'late' = 'success') {
  const calls: string[] = []
  const unexpected: string[] = []
  const blocked = gate()
  const resume = gate()
  const sent = gate()
  await page.context().route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return route.continue()
    if (req.url() !== endpoint || req.method() !== 'POST') {
      unexpected.push(req.method() + ' ' + url.origin)
      return route.abort()
    }
    const { id, method, params } = req.postDataJSON()
    calls.push(method)
    const headers = await req.allHeaders()
    expect(headers).not.toHaveProperty('referer')
    expect(headers).not.toHaveProperty('cookie')
    expect(headers).not.toHaveProperty('authorization')
    if (mode === 'offline') return route.abort('internetdisconnected')
    const cors = { 'Access-Control-Allow-Origin': '*' }
    if (mode === 'rateLimit') return route.fulfill({ status: 429, headers: cors })
    const late = mode === 'late' && method === 'eth_getTransactionReceipt' && params[0] === hash
    if (late) {
      blocked.release()
      await resume.promise
    }
    let result = replies[method]
    if (params[0] === secondHash && method === 'eth_getTransactionReceipt') result = null
    if (params[0] === secondHash && method === 'eth_getTransactionByHash') {
      result = { hash: secondHash, blockHash: null, blockNumber: null, transactionIndex: null }
    }
    await route.fulfill({ json: { jsonrpc: '2.0', id, result }, headers: cors })
    if (late) sent.release()
  })
  await page.goto('/')
  await expect(page).toHaveTitle(/Did It Shield\?/)
  const field = page.getByRole('textbox', { name: 'Transaction hash' })
  const lookup = page.getByRole('button', { name: 'Look up transaction' })
  const consent = page.getByRole('dialog')
  const check = consent.getByRole('button', { name: 'Check on BSC' })
  await expect(field).toHaveValue('')
  expect(calls).toEqual([])
  expect(unexpected).toEqual([])
  async function preview(value = hash) {
    await field.fill(value)
    await lookup.click()
    await expect(consent).toBeVisible()
    await expect(consent).toContainText('bsc-dataseed.bnbchain.org')
    await expect(consent).toContainText('IP address and transaction hash')
  }
  return { calls, unexpected, field, lookup, consent, check, preview, blocked, resume, sent }
}

test('an address, malformed hash, typing, preview and cancellation all stay local', async ({
  page,
}) => {
  const app = await openChecker(page)
  for (const value of ['0x' + 'ab'.repeat(20), '0xBAD']) {
    await app.field.fill(value)
    await app.lookup.click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(app.consent).toBeHidden()
  }
  await app.field.clear()
  await app.field.pressSequentially(hash)
  await app.lookup.click()
  await expect(app.consent).toBeVisible()
  await app.consent.getByRole('button', { name: 'Cancel' }).click()
  await expect(app.consent).toBeHidden()
  await app.preview()
  await page.keyboard.press('Escape')
  await expect(app.consent).toBeHidden()
  expect(app.calls).toEqual([])
  expect(app.unexpected).toEqual([])
})

test('consent warns about private keys and Escape preserves an existing comparison', async ({
  page,
}) => {
  const app = await openChecker(page)
  await page.getByRole('button', { name: 'Compare two successful transactions' }).click()
  await page.getByRole('button', { name: 'Try 2.01 USDT' }).click()
  const verdict = page.locator('#verdict')
  await expect(verdict).toHaveText('Needs review')
  await app.preview()
  await expect(app.consent.getByText(/private key/i)).toBeVisible()
  await expect(app.consent).toContainText(/(?:never|do not|don['’]t)[^.]*private key/i)
  await page.keyboard.press('Escape')
  await expect(app.consent).toBeHidden()
  await expect(app.lookup).toBeFocused()
  await expect(app.field).toHaveValue(hash)
  await expect(verdict).toHaveText('Needs review')
  await expect(page.getByLabel('Expected amount')).toHaveValue('2.01')
  await expect(page.locator('.difference')).toContainText('0.01 USDT')
  expect(app.calls).toEqual([])
  expect(app.unexpected).toEqual([])
})

test('Privacy stays open when the lookup finishes and closing it focuses the verdict', async ({
  page,
}) => {
  const app = await openChecker(page, 'late')
  await app.preview()
  await app.check.click()
  await app.blocked.promise
  const privacy = page.getByRole('dialog', { name: /Privacy/i })
  try {
    await page.getByRole('button', { name: 'Privacy', exact: true }).click()
    await expect(privacy).toBeVisible()
  } finally {
    app.resume.release()
  }
  // The result is in the inert page behind the modal until the user closes it.
  const verdict = page.locator('#verdict')
  await expect(verdict).toHaveText('Deposit recorded')
  await expect(privacy).toBeVisible()
  await expect(privacy.and(page.locator(':focus-within'))).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(privacy).toBeHidden()
  await expect(verdict).toBeFocused()
  expect(app.unexpected).toEqual([])
})

test('explicit consent starts a read-only check and separates observation from finality', async ({
  page,
}) => {
  const app = await openChecker(page)
  await app.preview()
  expect(app.calls).toEqual([])
  await app.check.click()
  await expect(page.getByRole('heading', { name: 'Deposit recorded' })).toBeVisible()
  await expect(page.getByText('Observed via BSC RPC', { exact: false }).first()).toBeVisible()
  await expect(page.locator('body')).toContainText(/7 confirmations/i)
  await expect(page.locator('body')).toContainText(/finality/i)
  expect(app.calls).toEqual([
    'eth_chainId',
    'eth_getTransactionReceipt',
    'eth_getBlockByNumber',
    'eth_blockNumber',
  ])
  expect(app.unexpected).toEqual([])
  expect(page.url()).not.toContain(hash)
  expect(page.url()).not.toContain('?')
})

test('cancel lookup stops a native fetch and leaves the hash available for review', async ({
  page,
}) => {
  const app = await openChecker(page, 'late')
  await app.preview()
  await app.check.click()
  await app.blocked.promise
  const cancelled = page.waitForEvent('requestfailed', (req) => req.url() === endpoint)
  await page.getByRole('button', { name: 'Cancel lookup' }).click()
  app.resume.release()
  await cancelled
  await expect(app.consent).toBeHidden()
  await expect(page.getByRole('status')).toContainText('Lookup cancelled')
  await expect(app.field).toHaveValue(hash)
  await expect(app.lookup).toBeEnabled()
  expect(app.calls).toEqual(['eth_chainId', 'eth_getTransactionReceipt'])
  expect(app.unexpected).toEqual([])
})

for (const [mode, message] of [
  ['offline', 'BSC RPC unavailable'],
  ['rateLimit', 'limiting requests'],
] as const) {
  test(`${mode} is explained without a verdict or a fallback provider`, async ({ page }) => {
    const app = await openChecker(page, mode)
    await app.preview()
    await app.check.click()
    await expect(page.getByText(message, { exact: false }).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Deposit recorded' })).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText(/failed payment|zero balance|payment failed/i)
    expect(app.calls).toEqual(['eth_chainId'])
    expect(app.unexpected).toEqual([])
  })
}

test('clearing in flight aborts work and a late reply cannot replace a newer pending check', async ({
  page,
}) => {
  // Simulate a transport that receives but ignores the AbortSignal. Verify the
  // UI still cancels its first lookup and refuses a late successful receipt.
  await page.addInitScript(() => {
    const request = window.fetch.bind(window)
    window.fetch = (input, init) => {
      if (String(input) !== 'https://bsc-dataseed.bnbchain.org/') return request(input, init)
      init?.signal?.addEventListener(
        'abort',
        () => {
          document.documentElement.dataset.aborted = 'yes'
        },
        { once: true },
      )
      return request(input, { ...init, signal: undefined })
    }
  })
  const app = await openChecker(page, 'late')
  await app.preview()
  await app.check.click()
  await app.blocked.promise
  await page.getByRole('button', { name: 'Clear this check' }).click()
  await expect(app.field).toHaveValue('')
  await expect(page.locator('html')).toHaveAttribute('data-aborted', 'yes')
  await app.preview(secondHash)
  await app.check.click()
  const pending = page.getByText('Pending on this provider', { exact: false }).first()
  await expect(pending).toBeVisible()
  const arrived = page.waitForResponse((response) => response.url() === endpoint)
  app.resume.release()
  await app.sent.promise
  await (await arrived).finished()
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  )
  await expect(pending).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Deposit recorded' })).toHaveCount(0)
  expect(app.calls).toEqual([
    'eth_chainId',
    'eth_getTransactionReceipt',
    'eth_chainId',
    'eth_getTransactionReceipt',
    'eth_getTransactionByHash',
  ])
  expect(app.unexpected).toEqual([])
})
