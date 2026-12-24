// Explicit network test. This public sample is the only input.
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { strict as assert } from 'node:assert'
const server = await preview({ preview: { port: 42877, host: '127.0.0.1', strictPort: true } })
let browser
try {
  browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined })
  const page = await browser.newPage()
  const network = []
  page.on('response', (r) => {
    if (r.url() === 'https://bsc-dataseed.bnbchain.org/' && r.request().method() === 'POST') {
      network.push([r.request().postDataJSON().method, r.status()])
    }
  })
  await page.goto('http://127.0.0.1:42877/')
  await page
    .getByLabel('Transaction hash')
    .fill('0x0c25b628fbf53fbf23dde9fc650eae09589c0d1791efaa7ed01f1f4c4204b30c')
  await page.getByRole('button', { name: 'Look up transaction' }).click()
  assert.equal(network.length, 0)
  await page.getByRole('button', { name: 'Check on BSC' }).click()
  await page.locator('#issue, #verdict').first().waitFor({ timeout: 25000 })
  console.log(network)
  if (await page.locator('#issue').count()) throw Error(await page.locator('#issue').innerText())
  assert.equal(await page.locator('#verdict').innerText(), 'Deposit recorded')
  assert.equal(await page.locator('.amount').innerText(), '2 USDT')
  console.log(await page.locator('.verdict').innerText())
  await page.getByText('Receipt evidence').click()
  await page.getByRole('button', { name: 'Reveal identifiers' }).click()
  assert.ok(
    (await page.locator('dl').innerText()).includes(
      '0xb6c8bff54c51b7d0968ca40d99e770adcccabd1a29d1babc752ed1696946b50d',
    ),
  )
  await page.getByText('Prepare a support message').click()
  assert.doesNotMatch(await page.locator('blockquote').innerText(), /\d|https?|USDT|USDC/)
  await page.getByRole('button', { name: 'Copy message' }).click()
  await page.getByText('Message copied.').waitFor({ timeout: 5000 })
  console.log('Public reference and support copy verified in the production UI')
} finally {
  await browser?.close()
  await server.close()
}
