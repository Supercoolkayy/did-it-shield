import { expect, test, type Page } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import examples from '../src/fixtures/bsc-receipts.json' with { type: 'json' }

async function guard(page: Page) {
  const external: string[] = []
  const logs: string[] = []
  const errors: string[] = []
  page.on('console', (m) => logs.push(m.text()))
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('request', (req) => {
    const u = new URL(req.url())
    if (u.protocol !== 'file:' && u.hostname !== '127.0.0.1') external.push(u.origin)
  })
  await page
    .context()
    .route(/^https?:\/\//, (route) =>
      new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort(),
    )
  return async (sensitive: string[] = []) => {
    const persisted = await page.evaluate(async () =>
      JSON.stringify({
        href: location.href,
        session: sessionStorage,
        local: localStorage,
        cookies: document.cookie,
        history: history.state,
        db: await indexedDB.databases(),
        caches: await caches.keys(),
        resources: performance.getEntriesByType('resource').map((e) => e.name),
      }),
    )
    for (const marker of sensitive)
      expect([persisted, ...logs, ...errors].join('')).not.toContain(marker)
    expect(errors).toEqual([])
    expect(logs).toEqual([])
    expect(external).toEqual([])
    expect(new URL(page.url()).search).toBe('')
    expect(new URL(page.url()).hash).toBe('')
  }
}
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const pair = 'Example Compare two successful transactions'
const clear = 'Clear this check'
async function upload(page: Page, body: unknown) {
  await page.locator('input[type="file"]').setInputFiles({
    name: 'synthetic-private-name.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(body)),
  })
}

test('example to support copy with no outbound traffic', async ({ page, context }) => {
  const audit = await guard(page)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await button(page, pair).click()
  await expect(page.locator('.pair-status')).toHaveCount(2)
  await expect(page.locator('.pair')).toContainText('Zero allowance')
  await expect(page.locator('.pair')).toContainText('2 USDT')
  await expect(page.locator('.pair')).toContainText('#629')
  await expect(page.locator('.pair')).toContainText('#628')
  await expect(page.locator('.pair')).toContainText('#630')
  await expect(page.locator('.pair')).toContainText('#636')
  await page.getByLabel('Expected amount').fill('2.01')
  await expect(page.locator('#verdict')).toHaveText('Needs review')
  await expect(page.locator('.difference')).toHaveText('0.01 USDT less than expected')
  await page.getByText('Prepare a support message').click()
  const copy = page.locator('blockquote')
  await expect(copy).not.toContainText(/\d|0x|USDT|USDC|log|https|hash/i)
  await button(page, 'Copy message').click()
  await expect(page.getByText('Message copied.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await copy.innerText())
  await button(page, clear).click()
  await expect(page.locator('blockquote')).toHaveCount(0)
  await expect(page.locator('#hash')).toHaveValue('')
  await audit(['2.01'])
})

test('raw local file, masking, comparison, clearing and URL / storage / console privacy', async ({
  page,
}) => {
  const audit = await guard(page)
  await page.goto('/')
  const address = '0x' + 'beef'.repeat(10)
  const hash = '0x' + 'baf1'.repeat(16)
  const amount = '2.000000000000000001'
  const record = {
    ...examples[1],
    transactionHash: hash,
    logs: examples[1].logs.map((log) => ({ ...log, transactionHash: hash })),
  }
  await page.getByLabel('Transaction hash').fill(hash)
  await upload(page, record)
  await expect(page.getByText('Local file · Origin unverified')).toBeVisible()
  await expect(page.getByText(/known BSC patterns/)).toBeVisible()
  await expect(page.locator('#verdict')).toHaveText('Deposit recorded')
  await expect(page.locator('body')).not.toContainText(hash)
  await page.getByText('Receipt evidence').click()
  await button(page, 'Reveal identifiers').click()
  await expect(page.locator('article')).toContainText(hash)
  await button(page, 'Hide identifiers').click()
  await expect(page.locator('article')).not.toContainText(hash)
  await page.getByText('Compare expected details').click()
  await page.getByLabel('Expected public wallet').fill(address)
  await page.getByLabel('Expected amount').fill(amount)
  await expect(page.locator('.difference')).toContainText('0.000000000000000001 USDT')
  await page.getByLabel('Expected token').selectOption('USDC')
  await expect(page.locator('.Differs')).toHaveCount(3)
  await expect(page.locator('#verdict')).toHaveText('Needs review')
  const link = page.getByRole('link', { name: 'Open AnomaPay' })
  await expect(link).toHaveAttribute('href', 'https://anomapay.app/')
  await expect(link).toHaveAttribute('rel', /noreferrer/)
  await page.getByText('Prepare a support message').click()
  await expect(page.locator('blockquote')).not.toContainText(
    /\d|baf1|beef|synthetic|private-name|https|USDC|USDT/,
  )
  await button(page, clear).click()
  await expect(page.locator('#hash')).toHaveValue('')
  await expect(page.locator('input[type=file]')).toHaveValue('')
  await upload(page, { jsonrpc: '2.0', id: 1, result: record })
  await page.getByText('Compare expected details').click()
  await expect(page.locator('.Omitted')).toHaveCount(3)
  await expect(page.locator('blockquote')).toContainText('public deposit')
  await audit([address, hash, amount, 'synthetic-private-name'])
})

test('invalid files replace prior evidence and never request a hash', async ({ page }) => {
  const audit = await guard(page)
  await page.goto('/')
  await upload(page, { ...examples[1], chainId: '0x1' })
  await expect(page.locator('#verdict')).toHaveText('Needs review')
  await expect(page.locator('.summary')).toContainText('different chain')
  await upload(page, examples[1])
  await upload(page, { crypto: {} })
  await expect(page.getByRole('alert')).toContainText('backup')
  await expect(page.locator('.drop')).toHaveAccessibleDescription(/backup/)
  await expect(page.locator('#hash')).not.toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('#hash')).not.toHaveAttribute('aria-describedby')
  await expect(page.locator('article')).toHaveCount(0)
  await upload(page, 'x'.repeat(262145))
  await expect(page.getByRole('alert')).toContainText('256 KiB')
  await upload(page, { ...examples[1], status: '<script>bad()</script>' })
  await expect(page.locator('#verdict')).toHaveText('Needs review')
  await expect(page.locator('body')).not.toContainText('bad()')
  await audit()
})

test('hash correction and clearing are local and keep the input in reach', async ({ page }) => {
  const audit = await guard(page)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  const field = page.getByLabel('Transaction hash')
  await field.fill('0x123')
  await button(page, 'Look up transaction').click()
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(field).toHaveAccessibleDescription(/64 hexadecimal/)
  await expect(page.locator('.drop')).not.toHaveAttribute('aria-describedby')
  const sample = '0x' + '2c'.repeat(32)
  await field.fill(sample)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(button(page, clear)).toBeInViewport()
  await button(page, clear).click()
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('')
  await audit([sample])
})

test('all six public examples with a disconnected portable file', async ({ page, context }) => {
  const errors: string[] = []
  const outbound: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('request', (req) => {
    if (!req.url().startsWith('file:')) outbound.push(req.method())
  })
  await context.setOffline(true)
  // Use the same explicit clipboard access as the hosted copy test.
  // A separate test exercises the manual fallback when access is denied.
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(pathToFileURL(resolve('portable/Did-It-Shield.html')).href)
  const wordmark = page.getByRole('img', { name: 'Did It Shield?' })
  await expect(wordmark).toBeVisible()
  await wordmark.evaluate((img) => (img as HTMLImageElement).decode())
  await expect(button(page, 'Look up transaction')).toHaveCount(0)
  await expect(page.getByText('Hash lookup is unavailable offline.')).toBeVisible()
  await expect(page.getByLabel('Transaction hash')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 880 })
    await expect(page.locator('.drop')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (process.env.CAPTURE)
      await page.screenshot({
        animations: 'disabled',
        path: process.env.CAPTURE + '/offline-' + width + '.png',
        fullPage: true,
      })
  }
  await button(page, 'Privacy').click()
  await expect(page.getByRole('dialog')).toContainText('Live lookup is disabled')
  await expect(page.getByRole('dialog')).not.toContainText('Check on BSC')
  await page.keyboard.press('Escape')
  await button(page, pair).click()
  await button(page, 'Try 2.01 USDT').click()
  await expect(page.locator('.difference')).toContainText('0.01 USDT')
  await page.getByText('Prepare a support message').click()
  await expect(page.locator('blockquote')).toBeVisible()
  await expect(page.locator('blockquote')).not.toContainText(/\d|USDT/)
  await button(page, 'Copy message').click()
  await expect(page.getByText('Message copied.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    await page.locator('blockquote').innerText(),
  )
  for (const [i, kind] of [
    'Permission only',
    'Deposit recorded',
    'Withdrawal recorded',
    'Execution seen',
    'Deposit recorded',
    'Needs review',
  ].entries()) {
    await button(
      page,
      [
        'Approval only',
        '2 USDT deposit',
        'USDT withdrawal',
        'Adapter execution',
        '98.003 USDC deposit',
        'Unsupported token',
      ][i],
    ).click()
    await expect(page.locator('#verdict')).toContainText(kind)
  }
  await expect(page.locator('.summary')).toContainText('Unsupported token')
  await expect(page.locator('.amount')).toHaveCount(0)
  await upload(page, examples[2])
  await expect(page.locator('.amount')).toHaveText('0.471193719048080216 USDT')
  await button(page, clear).click()
  await expect(page.locator('.drop')).toBeFocused()
  expect(outbound).toEqual([])
  expect(errors).toEqual([])
})

test('drag and drop reads one receipt locally and help opens without navigation', async ({ page }) => {
  const audit = await guard(page)
  await page.goto('/')
  await button(page, 'How to get a receipt file').click()
  await expect(page.getByRole('dialog')).toContainText('eth_getTransactionReceipt')
  await page.keyboard.press('Escape')
  const dataTransfer = await page.evaluateHandle((receipt) => {
    const dt = new DataTransfer()
    dt.items.add(new File([receipt], 'sample.json', { type: 'application/json' }))
    return dt
  }, JSON.stringify(examples[4]))
  const area = page.locator('.drop')
  await area.dispatchEvent('dragover', { dataTransfer })
  await area.dispatchEvent('drop', { dataTransfer })
  await expect(page.locator('#verdict')).toHaveText('Deposit recorded')
  await expect(page.locator('.amount')).toHaveText('98.003 USDC')
  await expect(page.locator('.provenance')).toContainText('Origin unverified')
  await audit()
})

test('keyboard-only example, native disclosure, privacy and clear', async ({ page }) => {
  await page.goto('/')
  await expect(button(page, 'Did It Shield?')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Did It Shield?')).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  for (
    let i = 0;
    i < 10 && !(await button(page, pair).evaluate((e) => e === document.activeElement));
    i++
  )
    await page.keyboard.press('Tab')
  await expect(button(page, pair)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#verdict')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Open AnomaPay' })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await expect(page.getByLabel('Expected amount')).toBeHidden()
  await button(page, clear).press('Enter')
  await expect(page.getByLabel('Transaction hash')).toBeFocused()
})

test('file provenance, missing network, contradictory claims and conflicting responses', async ({
  page,
}) => {
  const audit = await guard(page)
  await page.goto('/')
  const verdict = page.locator('#verdict')
  await upload(page, examples[1])
  await expect(verdict).toBeFocused()
  await expect(verdict).toHaveAccessibleDescription(/Local file.*Origin unverified.*Chain ID missing/)
  await expect(page.locator('.summary')).toContainText('This file shows')
  await upload(page, { ...examples[1], chainId: 'not-a-chain' })
  await expect(verdict).toHaveText('Needs review')
  await expect(page.locator('.summary')).toContainText('invalid chain ID')
  await expect(page.locator('#chain-note')).toHaveCount(0)
  await upload(page, { jsonrpc: '2.0', id: 1, result: { ...examples[1], error: { code: -32000 } } })
  await expect(verdict).toHaveText('Needs review')
  await expect(page.locator('.summary')).toContainText('conflicting RPC')
  await expect(page.locator('.amount')).toHaveCount(0)
  await audit()
})

test('mobile comparison stays readable through editing, reviewing and starting over', async ({
  page,
}) => {
  const audit = await guard(page)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await button(page, pair).click()
  await button(page, 'Try 2.01 USDT').click()
  const feedback = page.locator('.comparison-note')
  const amount = page.getByLabel('Expected amount')
  await expect(feedback).toBeInViewport({ ratio: 1 })
  await expect(feedback).toContainText('0.01 USDT less than expected')
  await button(page, 'View verdict').click()
  await expect(page.locator('#verdict')).toBeFocused()
  await expect(page.locator('#verdict')).toBeInViewport()
  await button(page, 'Reset comparison').click()
  await expect(amount).toBeFocused()
  await expect(page.getByText('Comparison cleared.', { exact: true })).toBeAttached()
  await amount.fill('2.')
  await expect(amount).toHaveAttribute('aria-invalid', 'false')
  await amount.press('Tab')
  await expect(amount).toHaveAccessibleDescription(/18 decimal places/)
  await amount.fill('2.0')
  await expect(page.locator('#verdict')).toHaveText('Only receipt B shows a deposit')
  const wallet = page.getByRole('textbox', { name: /Funding wallet/ })
  await wallet.fill('0x1234')
  await expect(wallet).toHaveAccessibleDescription(/40 hex characters/)
  const other = '0x' + 'ab'.repeat(20)
  await wallet.fill(other)
  await wallet.press('Tab')
  await expect(wallet).not.toHaveValue(other)
  await expect(feedback).toContainText('Funding wallet differs')
  await expect(feedback).not.toContainText(/amount|token/)
  await button(page, 'Check another receipt').click()
  await expect(page.locator('#hash')).toBeVisible()
  await page.getByLabel('Choose a public example').selectOption('2')
  await page.getByText('Compare expected details').click()
  await expect(page.getByRole('textbox', { name: /Receiving wallet/ })).toHaveValue('')
  await expect(amount).toHaveValue('')
  await audit([other])
})

test('a denied clipboard leaves the sanitized text available for manual copying', async ({ page }) => {
  const audit = await guard(page)
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.goto('/')
  await button(page, pair).click()
  await button(page, 'Try 2.01 USDT').click()
  await page.getByText('Prepare a support message').click()
  await button(page, 'Copy message').click()
  await expect(page.locator('.feedback')).toContainText('copy it manually')
  await expect(page.locator('blockquote')).not.toContainText(/\d|0x|USDT|USDC|hash|https/i)
  await audit(['2.01'])
})

for (const width of [390, 1440]) {
  test('axe accessibility and contrast checks at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    async function check() {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(
        results.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]),
      ).toEqual([])
    }
    await check()
    await button(page, 'Privacy').click()
    await check()
    await page.keyboard.press('Escape')
    await page.locator('#hash').fill('0x' + 'af'.repeat(32))
    await button(page, 'Look up transaction').click()
    await check()
    await page.keyboard.press('Escape')
    await button(page, pair).click()
    await button(page, 'Try 2.01 USDT').click()
    await page.getByText('Prepare a support message').click()
    await check()
    await upload(page, examples[2])
    await page.getByText('Receipt evidence').click()
    await check()
  })
}
