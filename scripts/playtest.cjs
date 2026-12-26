// Run after npm run build. Playwright is an optional, development-only dependency.
const assert = require('node:assert/strict')
const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { chromium } = require('playwright')

const out = process.argv.slice(2).find(arg => !arg.startsWith('--')) || '.vite/playtest'
mkdirSync(out, { recursive: true })
const problems = []
const report = { problems, launches: [], survey: {} }

async function race(page, url) {
  await page.goto(url)
  await page.locator('#menu[open]').waitFor()
  assert.equal(await page.locator('#loading').count(), 0)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'race')
  report.adapter = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER)
  })
  const text = id => page.locator('#' + id).textContent()
  const capture = name => page.screenshot({ path: join(out, name + '.png') })
  await capture('garage-entry')
  await page.click('#garage')
  await page.click('#stripes')
  await page.click('#back')
  await page.click('#race')
  await page.waitForFunction(() => /^[123]$/.test(document.querySelector('#countdown').textContent))
  await page.keyboard.press('Escape')
  await page.locator('#menu[open]').waitFor()
  const paused = await text('countdown')
  await page.waitForTimeout(1100)
  assert.equal(await text('countdown'), paused)
  assert.equal(await text('race-time'), '00:00.00')
  await page.click('#race')
  await page.keyboard.down('w')
  await page.waitForFunction(() => +document.querySelector('#speed').textContent > 5)
  await page.keyboard.down('Shift')
  await page.waitForFunction(() => parseInt(document.querySelector('#nitro').textContent) < 90)
  await page.keyboard.up('Shift')
  await page.waitForFunction(() => document.querySelector('#checkpoint').textContent.includes('Next checkpoint'))
  await page.keyboard.up('w')
  await capture('launch')
  await page.keyboard.press('r')
  await page.waitForFunction(() => document.querySelector('#race-time').textContent === '00:00.00')
  assert.equal(await text('nitro'), '100%')
  assert.equal(await text('health'), '100%')
  assert.equal(await text('speed'), '000')
  await capture('restart')

  if (!process.argv.includes('--timings')) return
  await page.setViewportSize({ width: 1920, height: 1080 })
  for (let run = 0; run < 3; run++) {
    if (run) await page.keyboard.press('r')
    await page.waitForFunction(() => document.querySelector('#race-time').textContent === '00:00.00')
    await page.keyboard.down('w')
    const intervals = await page.evaluate(() => new Promise(resolve => {
      const clock = document.querySelector('#race-time')
      const samples = []
      let previous
      function sample(now) {
        if (clock.textContent !== '00:00.00') {
          if (previous) samples.push(now - previous)
          previous = now
        }
        if (clock.textContent >= '00:03.00') resolve(samples.sort((a, b) => a - b))
        else requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    }))
    await page.keyboard.up('w')
    assert.ok(intervals.length > 5)
    const percentile = f => +intervals[Math.ceil(intervals.length * f) - 1].toFixed(2)
    report.launches.push({ samples: intervals.length, medianMs: percentile(0.5), p95Ms: percentile(0.95) })
  }
}

async function survey(page, url) {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto(url + 'scripts/course.html', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('output')?.value.includes('draws'))
  await page.addStyleTag({ content: 'form {opacity:0}' })
  const samples = await page.evaluate(async () => {
    const { START, CHECKPOINTS } = await import('/src/environment/circuit.js')
    return [START, ...CHECKPOINTS]
  })
  const frame = async (i, name) => {
    await page.locator('#sample').fill(String(i))
    const stats = await page.locator('output').textContent()
    assert.ok(stats.startsWith('#' + i + ' '), stats)
    report.survey[name] = stats
    await page.locator('canvas').screenshot({ path: join(out, name + '.png') })
  }
  for (const [gate, sample] of samples.entries()) await frame(sample, 'gate-' + gate)
  for (const i of [20, 91, 101, 166, 180, 202, 267, 352, 390, 433, 454, 512, 535, 590, 634, 684, 702,
    765, 777, 809, 834, 874, 912]) {
    await frame(i, 'view-' + i)
  }
  await page.locator('#weather').fill('6')
  await frame(454, 'wind')
  await page.locator('#weather').fill('0')
  if (process.argv.includes('--scan')) {
    report.scan = await page.evaluate(async () => {
      const sample = document.querySelector('#sample')
      const stats = document.querySelector('output').dataset
      const peak = { draws: 0, triangles: 0, count: 0 }
      for (let i = 0; i <= Number(sample.max); i++) {
        if (i % 3 === 0) await new Promise(requestAnimationFrame)
        sample.value = String(i)
        sample.dispatchEvent(new Event('input', { bubbles: true }))
        if (+stats.calls > peak.draws) Object.assign(peak, { draws: +stats.calls, drawsAt: i })
        if (+stats.triangles > peak.triangles) Object.assign(peak, { triangles: +stats.triangles, trianglesAt: i })
        peak.count++
      }
      return peak
    })
  }
  for (const layer of ['lines', 'bounds', 'terrain']) await page.check('#' + layer)
  await frame(681, 'overlays')
  report.memory = await page.evaluate(() => JSON.parse(document.querySelector('output').dataset.memory))
}

async function main() {
  const { createServer, preview } = await import('vite')
  const browser = await chromium.launch({ channel: 'chromium', args: ['--force-high-performance-gpu'] })
  let dev, build
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    page.setDefaultTimeout(90000)
    page.on('pageerror', e => problems.push(e.message))
    page.on('console', m => { if (m.type() === 'error') problems.push(m.text()) })
    page.on('response', r => { if (r.status() >= 400) problems.push(r.url() + ' ' + r.status()) })
    page.on('requestfailed', r => problems.push(r.url() + ' ' + r.failure().errorText))
    const config = { host: '127.0.0.1', port: 0 }
    build = await preview({ preview: config })
    await race(page, build.resolvedUrls.local[0])
    dev = await createServer({ server: { ...config, hmr: false, watch: null }, cacheDir: '.vite/survey-cache' })
    await dev.listen()
    await survey(page, dev.resolvedUrls.local[0])
    assert.deepEqual(problems, [])
  } finally {
    console.log(report)
    writeFileSync(join(out, 'browser.json'), JSON.stringify(report, null, 2))
    await browser.close()
    await dev?.close()
    await build?.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
