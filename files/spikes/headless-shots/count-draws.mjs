// Counts what the atlas draws in a frame — draw calls and triangles — at a place and several zooms, in a headless
// Chrome (port 9379). A count is exact with or without a graphics card, where a headless timing is not (ATLAS-638).
// The indexed draws on 32-bit indices are listed apart: the relief and the countries' fills, the large geometries.
// usage: node count-draws.mjs <baseUrl> [waitSeconds] [zooms, comma separated] [place: lyon | rome | poitiers]
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [base, waitArg = '30', zoomsArg = '0,0.5,0.8,1', place = 'lyon'] = process.argv.slice(2)
const profile = mkdtempSync(join(tmpdir(), 'eha-headless-'))
const PORT = 9379
const PLACES = { poitiers: [0.335, 46.58], rome: [12.4828, 41.9], lyon: [4.84, 45.76] }
const BBOX = { west: -45, south: 11.178401873711783, east: 78.75, north: 76.84081641443098 }
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
const WIDTH = 12
const depth = (WIDTH * (merc(BBOX.north) - merc(BBOX.south))) / (((BBOX.east - BBOX.west) * Math.PI) / 180)
const world = ([lon, lat]) => [
  ((lon - BBOX.west) / (BBOX.east - BBOX.west) - 0.5) * WIDTH,
  0,
  ((merc(BBOX.north) - merc(lat)) / (merc(BBOX.north) - merc(BBOX.south)) - 0.5) * depth,
]

// Runs in the page before anything else: counts each frame's draws, a frame being what one animation callback draws.
const PROBE = `(() => {
  const frames = []
  let now = null
  const proto = WebGL2RenderingContext.prototype
  const count = (triangles, wide) => {
    if (now === null) return
    now.calls += 1
    now.triangles += triangles
    if (wide !== null) now.wide.push(wide)
  }
  const tri = (mode, n) => (mode === 4 ? n / 3 : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0)
  const wrap = (name, read) => {
    const original = proto[name]
    proto[name] = function (...args) {
      count(...read(args))
      return original.apply(this, args)
    }
  }
  wrap('drawElements', ([mode, n, type]) => [tri(mode, n), type === 5125 ? n / 3 : null])
  wrap('drawArrays', ([mode, , n]) => [tri(mode, n), null])
  wrap('drawElementsInstanced', ([mode, n, , , instances]) => [tri(mode, n) * instances, null])
  wrap('drawArraysInstanced', ([mode, , n, instances]) => [tri(mode, n) * instances, null])
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      now = { calls: 0, triangles: 0, wide: [] }
      callback(time)
      frames.push(now)
      if (frames.length > 120) frames.shift()
      now = null
    })
  window.__draws = () => frames.filter((frame) => frame.calls > 0).slice(-30)
})()`

const chrome = spawn(
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1400,900', '--no-first-run', 'about:blank'],
  { stdio: 'ignore' }
)
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

async function pageSocket() {
  for (let tries = 0; tries < 50; tries++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
      const page = pages.find((each) => each.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {
      // not up yet
    }
    await sleep(200)
  }
  throw new Error('chrome did not start')
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0

try {
  const socket = new WebSocket(await pageSocket())
  await new Promise((done) => socket.addEventListener('open', done))
  let id = 0
  const waiting = new Map()
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.id && waiting.has(message.id)) {
      waiting.get(message.id)(message.result)
      waiting.delete(message.id)
    }
  })
  const send = (method, params = {}) =>
    new Promise((done) => {
      id += 1
      waiting.set(id, done)
      socket.send(JSON.stringify({ id, method, params }))
    })
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE })
  const rows = []
  for (const zoom of zoomsArg.split(',').map(Number)) {
    const state = JSON.stringify({ target: world(PLACES[place]), zoom })
    const script = await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `sessionStorage.setItem('europe-map:map-camera', ${JSON.stringify(state)})`,
    })
    await send('Page.navigate', { url: base })
    await sleep(Number(waitArg) * 1000)
    const answer = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__draws())', returnByValue: true })
    const frames = JSON.parse(answer.result.value)
    const last = frames.at(-1) ?? { wide: [] }
    const wide = [...last.wide].sort((a, b) => b - a)
    rows.push({
      zoom,
      frames: frames.length,
      'draw calls': median(frames.map((frame) => frame.calls)),
      'k triangles': Math.round(median(frames.map((frame) => frame.triangles)) / 1000),
      'wide draws': wide.length,
      'largest wide draw (k tri)': Math.round((wide[0] ?? 0) / 1000),
      'other wide draws (k tri)': Math.round(wide.slice(1).reduce((sum, n) => sum + n, 0) / 1000),
    })
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier })
  }
  console.table(rows)
  socket.close()
} finally {
  chrome.kill()
  await new Promise((done) => setTimeout(done, 500))
  rmSync(profile, { recursive: true, force: true })
}
