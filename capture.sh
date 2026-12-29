#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CAPTURE_URL="${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
CAPTURE_DIR="${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence directory}"
/usr/bin/time -p bash -n "$PROJECT_DIR/capture.sh"
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p node --input-type=module - "$CAPTURE_URL" "$CAPTURE_DIR" <<'NODE'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'

const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
if (process.platform === 'linux') process.env.DISPLAY ||= ':' + readFileSync(join(runtime, 'display'), 'utf8').trim()
const [url, output] = process.argv.slice(2)
const time = async (label, action) => {
  const start = performance.now()
  try { return await action() }
  finally { console.log(`time ${label}: ${((performance.now() - start) / 1000).toFixed(2)}s`) }
}
const failure = (message, code) => Object.assign(new Error(message), { exitCode: code })
let browser
let exitCode = 0
try {
  browser = await time('launch browser', () => chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }))
    .catch(error => { throw failure(`Browser launch failed: ${error.message}`, 75) })

  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const page = await time(`${name} page`, () => browser.newPage({ viewport: { width, height } }))
      .catch(error => { throw failure(`Could not create ${name} page: ${error.message}`, 75) })
    page.setDefaultTimeout(20000)
    const pageErrors = []
    page.on('pageerror', error => pageErrors.push(error.message))
    page.on('response', response => {
      if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) {
        pageErrors.push(`HTTP ${response.status()} ${response.url()}`)
      }
    })

    let response
    try {
      response = await time(`${name} navigation`, () => page.goto(url, { waitUntil: 'load', timeout: 45000 }))
    } catch (error) {
      await page.close().catch(() => {})
      throw failure(`Navigation failed for ${name}: ${error.message}`, 75)
    }
    if (!response?.ok()) {
      const status = response?.status()
      await page.close().catch(() => {})
      throw failure(`Preview returned HTTP ${status ?? 'no response'} for ${name}`, !status || [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1)
    }

    try {
      await time(`${name} app readiness`, async () => {
        await page.waitForFunction(() => document.readyState === 'complete' && document.body && document.documentElement)
        await page.locator('#game').waitFor({ state: 'attached' })
        await page.locator('.topbar .brand').waitFor({ state: 'attached' })
        await page.waitForFunction(() => {
          const canvas = document.querySelector('#game')
          if (!canvas || canvas.width < 2 || canvas.height < 2) return false
          const ctx = canvas.getContext('2d')
          if (!ctx) return false
          const { data } = ctx.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1)
          return data[3] > 0
        }, { timeout: 15000 })
        await page.waitForFunction(() => document.fonts.status === 'loaded')
      })
    } catch (error) {
      await page.close().catch(() => {})
      throw failure(`App did not render correctly in ${name}: ${error.message}`, 1)
    }

    await time(`${name} screenshot`, () => page.screenshot({
      path: join(output, `final-${name}.png`), fullPage: false, timeout: 30000
    })).catch(error => { throw failure(`Screenshot failed for ${name}: ${error.message}`, browser.isConnected() ? 1 : 75) })
    await page.close().catch(error => { throw failure(`Could not close ${name} page: ${error.message}`, 75) })
    if (pageErrors.length) throw failure(`${name} rendering errors: ${pageErrors.join('; ')}`, 1)
    console.log(`Captured ${name}: ${width}x${height} from ${url}`)
  }
} catch (error) {
  console.error(error)
  exitCode = error.exitCode || 1
} finally {
  if (browser) {
    try { await time('close browser', () => browser.close()) }
    catch (error) { console.error(`Browser cleanup failed: ${error.message}`); exitCode ||= 75 }
  }
}
process.exitCode = exitCode
NODE
