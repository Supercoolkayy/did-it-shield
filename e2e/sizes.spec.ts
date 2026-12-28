import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const dest = process.env.CAPTURE
if (dest) mkdirSync(dest, { recursive: true })

for (const width of [320, 390, 768, 1024, 1440]) {
  test('Usable layout at ' + width + 'px with public examples', async ({ page }) => {
    const height = width < 500 ? 844 : 900
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.locator('.intro')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const identity = page.getByRole('img', { name: 'Did It Shield?' })
    await expect(identity).toBeVisible()
    expect(await identity.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    const logo = await identity.boundingBox()
    const privacy = await page.getByRole('button', { name: /Privacy/ }).boundingBox()
    expect(logo!.x + logo!.width).toBeLessThan(privacy!.x)
    const header = await page.getByRole('banner').boundingBox()
    expect(logo!.width / logo!.height).toBeCloseTo(770 / 110, 2)
    expect(logo!.y - header!.y).toBeGreaterThanOrEqual(8)
    expect(header!.y + header!.height - (logo!.y + logo!.height)).toBeGreaterThanOrEqual(8)
    await expect(page.locator('.intro h1')).toHaveText('Should I top up again?')
    await expect(page.locator('.intro h1')).toBeInViewport()
    await page.locator('link[rel="icon"]').evaluate(async (link) => {
      const icon = new Image()
      icon.src = (link as HTMLLinkElement).href
      await icon.decode()
    })
    expect(
      await page.evaluate(() => {
        const loaded = [...document.fonts].filter((font) => font.status === 'loaded')
        return loaded.map((font) => font.family.replaceAll('"', '') + ' ' + font.style).sort()
      }),
    ).toEqual(['DM Sans normal'])
    async function check(name: string) {
      const tooWide = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      )
      expect(tooWide, name).toBe(false)
      if (dest)
        await page.screenshot({
          animations: 'disabled',
          path: dest + '/' + name + '-' + width + '.png',
          fullPage: true,
        })
    }
    await page.locator('.sculpture img').evaluate((node: HTMLImageElement) => node.decode())
    const illustrative = await page.locator('.sculpture').boundingBox()
    const copy = await page.locator('.intro p').boundingBox()
    if (width <= 980) expect(illustrative!.y + illustrative!.height + 4).toBeLessThan(copy!.y)
    await check('home')
    await page.getByRole('button', { name: 'Compare two successful transactions' }).first().click()
    await expect(page.locator('#verdict')).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Clear this check' })).toBeInViewport()
    if (width <= 700)
      await expect(page.getByLabel('Choose a public example').locator('option:checked')).toHaveText(
        'Compare two receipts',
      )
    await check('comparison')
    await page.getByRole('button', { name: 'Try 2.01 USDT' }).click()
    await expect(page.locator('#verdict')).toHaveText('Needs review')
    await page.getByText('Prepare a support message').click()
    await check('review')
    await page.getByRole('button', { name: 'Clear this check' }).click()
    if (width <= 700) await page.getByLabel('Choose a public example').selectOption('2')
    else await page.getByRole('button', { name: 'USDT withdrawal' }).click()
    await expect(page.locator('.amount')).toHaveText('0.471193719048080216 USDT')
    await page.getByText('Receipt evidence').click()
    await page.getByRole('button', { name: 'Reveal identifiers' }).click()
    if (width >= 768) {
      const hash = page.locator('dl.revealed dd').first()
      const lines = await hash.evaluate(
        (el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
      )
      expect(lines, 'Keep the full transaction hash together when space allows').toBeLessThan(1.1)
    }
    await check('withdrawal')
  })
}

test('the header and hash help remain usable between phone and tablet widths', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 640],
    [390, 680],
    [635, 670],
    [1024, 700],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.getByRole('button', { name: 'Look up transaction' })).toBeInViewport({ ratio: 1 })
    await expect(
      page.getByRole('button', { name: 'Compare two successful transactions' }),
    ).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  const widths = [280, 365, 366, 580, 581, 700, 701, 780, 781, 900, 901]
  async function checkHeader(width: number) {
    await page.setViewportSize({ width, height: 844 })
    const mark = await page.getByRole('img', { name: 'Did It Shield?' }).boundingBox()
    const actions = await page.locator('header .nav').boundingBox()
    expect(mark!.width, 'Readable lettering at ' + width).toBeGreaterThanOrEqual(145)
    expect(actions!.x - mark!.x - mark!.width, 'Header gap at ' + width).toBeGreaterThanOrEqual(10)
    expect(actions!.x + actions!.width, 'Actions fit at ' + width).toBeLessThanOrEqual(width)
  }
  for (const width of widths) {
    await checkHeader(width)
    const label = page.locator('label[for="hash"]')
    const rect = await label.boundingBox()
    const lineHeight = await label.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight))
    expect(rect!.height, 'Single line at ' + width).toBeLessThan(lineHeight + 6)
    const help = await page.getByRole('button', { name: 'Where to find it' }).boundingBox()
    expect(rect!.x + rect!.width).toBeLessThan(help!.x)
    expect(help!.height).toBeGreaterThanOrEqual(44)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.getByRole('button', { name: 'Compare two successful transactions' }).first().click()
  await expect(page.getByRole('button', { name: 'Clear this check' })).toBeVisible()
  for (const width of widths) await checkHeader(width)
})
