// Optional browser check. Run node scripts/lap.cjs with Playwright and Chromium installed.
const assert = require('node:assert/strict')
const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { chromium } = require('playwright')
const { route, right, roadAt, CHECKPOINTS } = require('../src/environment/circuit.js')

const out = process.argv.slice(2).find(arg => !arg.startsWith('--')) || '.vite/evidence/driver'
const laps = process.argv.includes('--twice') ? 2 : 1
const overtake = process.argv.includes('--overtake')
const targetSpeed = process.argv.includes('--traffic') ? 23.75 : 21
const viewport = process.argv.includes('--full-hd') ? { width: 1920, height: 1080 } : { width: 1280, height: 720 }
const report = { errors: [], gates: [], impacts: [], maxOffset: 0, maxInputInterval: 0, peakKmh: 0 }
report.viewport = viewport
report.targetMps = overtake ? 'variable' : targetSpeed
mkdirSync(out, { recursive: true })

// Inject a read-only snapshot into the served module. All actions use the keyboard.
async function telemetry(request) {
  const response = await request.fetch()
  const body = (await response.text())
    .replace('{ scene, render } = createScene', '{ scene, render, renderer } = createScene')
    .replace('let steering = 0', `let steering = 0
      window.readCar = () => {
        const { x, y, z } = car.translation()
        const q = car.rotation()
        return { x, y, z, yaw: 2 * Math.atan2(q.y, q.w), steering, speed: groundSpeed(car),
          lap: laps.lap, passed: laps.passed, missed: laps.missed, last: laps.last,
          health: damage.health, elapsed: race.elapsed, memory: { ...renderer.info.memory },
          rivals: rivals.map(r => ({ number: r.number, lap: r.laps.lap, recoveries: r.recoveries })) }
      }`)
  await request.fulfill({ response, body })
}

// Hold the right side off the grid, cross behind car 63 and pass on the left.
// Straighten before each crest. Use short boosts downhill, on steel and at the finish.
function racingLine(index) {
  const shift = (a, b) => Math.min(1, Math.max(0, (index - a) / (b - a)))
  const lane = 2.95 * (1 - shift(45, 60)) - 3.35 * (shift(61, 80) - shift(147, 175))
  const jump = index > 268 && index < 293 || index > 872 && index < 902
  const boost = index > 684 && index < 707 || index > 431 && index < 445 || index > 966 && index < 983
  const pace = index < 78 ? 21.85 : boost ? 35 : jump ? 28.25 : 27.65
  return { lane, pace, boost }
}

function controls(state, index) {
  const j = (Math.round(index) + 7) % route.length
  const { lane, pace, boost } = overtake ? racingLine(index) : { lane: 0, pace: targetSpeed, boost: false }
  const target = route[j].clone().addScaledVector(right[j], lane)
  const angle = Math.atan2(target.x - state.x, state.z - target.z) + state.yaw
  const error = Math.atan2(Math.sin(angle), Math.cos(angle)) - 0.08 * state.steering
  return { w: state.speed < pace, a: error < -0.015, d: error > 0.015, Shift: boost }
}

async function driveLap(page) {
  const capture = name => page.screenshot({ path: join(out, name + '.png') })
  await page.locator('#menu[open]').waitFor()
  await page.waitForFunction(() => typeof window.readCar === 'function')
  await page.click('#race')
  await page.waitForFunction(() => /^[1-3]$/.test(document.querySelector('#countdown').textContent))
  await capture('start')
  assert.equal(await page.locator('#lap-number').textContent(), 'LAP 01')
  const samples = process.argv.includes('--no-shots') ? [] : [170, 290, 405, 433, 513, 590, 683, 702, 765, 886]
  await page.evaluate(() => {
    window.intervals = []
    window.slowFrames = []
    const clock = document.querySelector('#race-time')
    let previous
    function track(now) {
      if (clock.textContent !== '00:00.00') {
        if (previous) {
          const ms = now - previous
          window.intervals.push(ms)
          if (ms >= 50 && window.slowFrames.length < 30) {
            const { x, z, elapsed, memory } = window.readCar()
            window.slowFrames.push({ ms: Math.round(ms), x, z, elapsed, memory })
          }
        }
        previous = now
      }
      requestAnimationFrame(track)
    }
    requestAnimationFrame(track)
  })
  const held = new Set()
  const shots = []
  let state
  while (true) {
    const previous = state
    state = await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(window.readCar()))))
    const at = roadAt(state.x, state.z)
    if (previous) {
      const interval = state.elapsed - previous.elapsed
      report.maxInputInterval = Math.max(report.maxInputInterval, interval)
      if (state.health < previous.health) report.impacts.push({ ...at, interval, previous, state })
    }
    assert.ok(at && !state.missed && state.elapsed < 140 * laps, JSON.stringify(state))
    if (state.lap > laps) break
    const keys = controls(state, at.index)
    for (const [key, down] of Object.entries(keys)) {
      if (down === held.has(key)) continue
      if (down) {
        await page.keyboard.down(key)
        held.add(key)
      } else {
        await page.keyboard.up(key)
        held.delete(key)
      }
    }
    if (Math.abs(at.offset) > report.maxOffset) {
      report.maxOffset = Math.abs(at.offset)
      report.widest = { ...at, state }
    }
    report.peakKmh = Math.max(report.peakKmh, state.speed * 3.6)
    const passed = (state.lap - 1) * CHECKPOINTS.length + state.passed
    if (passed > report.gates.length) {
      const hud = await page.locator('#checkpoint').textContent()
      assert.equal(passed, report.gates.length + 1)
      assert.equal(hud, state.passed === CHECKPOINTS.length ? 'Cross the finish line'
        : 'Next checkpoint  ' + String(state.passed + 1).padStart(2, '0') + ' / ' + CHECKPOINTS.length)
      report.gates.push({ ...state, hud })
      console.log('Gate', state.passed, 'at', state.elapsed.toFixed(2), 's', state.health + '% armour')
    }
    if (samples.length && state.passed && at.index >= samples[0]) {
      shots.push(capture('sample-' + samples.shift()).catch(e => report.errors.push(e.message)))
    }
  }
  for (const key of held) await page.keyboard.up(key)
  report.frameIntervals = await page.evaluate(() => {
    const values = window.intervals.sort((a, b) => a - b)
    const percentile = f => +values[Math.ceil(values.length * f) - 1].toFixed(2)
    return { samples: values.length, medianMs: percentile(0.5), p95Ms: percentile(0.95), p99Ms: percentile(0.99),
      maxMs: percentile(1), over50Ms: values.filter(ms => ms >= 50).length }
  })
  report.slowFrames = await page.evaluate(() => window.slowFrames)
  await Promise.all(shots)
  await capture('finish')
  report.finish = state
  report.hud = await page.locator('#results').textContent()
  assert.equal(report.gates.length, CHECKPOINTS.length * laps)
  assert.equal(await page.locator('#lap-number').textContent(), 'LAP 0' + (laps + 1))
  assert.match(report.hud, /Last.+\nBest.+/)
  assert.ok(state.last > 0 && report.peakKmh > 50)
  if (overtake) {
    assert.ok(report.peakKmh > 120 && state.health === 100)
    assert.ok(state.rivals.every(r => r.lap < state.lap && !r.recoveries))
  }
  if (process.argv.includes('--record')) await page.waitForTimeout(1400)
  await page.keyboard.press('r')
  await page.waitForFunction(() => document.querySelector('#lap-number').textContent === 'LAP 01')
  assert.equal(await page.locator('#speed').textContent(), '000')
  assert.equal(await page.locator('#race-time').textContent(), '00:00.00')
  await capture('restart')
}

async function main() {
  const { createServer } = await import('vite')
  const browser = await chromium.launch({ channel: 'chromium', args: ['--force-high-performance-gpu'] })
  let dev, page
  try {
    dev = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } })
    await dev.listen()
    const recordVideo = process.argv.includes('--record') ? { dir: out, size: viewport } : undefined
    page = await browser.newPage({ viewport, recordVideo })
    page.setDefaultTimeout(90000)
    page.on('pageerror', e => report.errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()) })
    page.on('response', r => { if (r.status() >= 400) report.errors.push(r.url() + ' ' + r.status()) })
    page.on('requestfailed', r => report.errors.push(r.url() + ' ' + r.failure().errorText))
    await page.route('**/src/main.js', telemetry)
    await page.goto(dev.resolvedUrls.local[0])
    await driveLap(page)
    assert.deepEqual(report.errors, [])
    console.log(report.hud, 'Max offset', report.maxOffset.toFixed(2), 'm')
    console.log('Frame intervals', report.frameIntervals, 'Resident assets', report.finish.memory)
  } catch (error) {
    report.errors.push(error.message)
    await page?.screenshot({ path: join(out, 'failure.png') })
    throw error
  } finally {
    const recording = page?.video()
    await page?.close()
    if (recording) report.video = await recording.path()
    writeFileSync(join(out, 'lap.json'), JSON.stringify(report, null, 2))
    await browser.close()
    await dev?.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
