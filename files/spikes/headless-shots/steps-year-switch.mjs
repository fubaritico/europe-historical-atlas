// The steps of a change of date in the atlas (ATLAS-635, 2026-12-15): the century chosen in the list, timed until the
// selector is no longer busy, with the files fetched meanwhile. A step is { name, run, profile?, top?, rest? }.
// usage: node measure-page.mjs https://europe-historical-atlas.netlify.app/atlas/ steps-year-switch.mjs
const choose = (year) => `async () => {
  const group = () => document.querySelector('.atlas-century [role=group]')
  const since = performance.now()
  document.querySelector('.atlas-century [aria-haspopup=listbox]')?.click()
  await new Promise((r) => setTimeout(r, 50))
  const option = [...document.querySelectorAll('[role=option]')].find((o) => (o.getAttribute('aria-label') ?? '').includes('${year}'))
  if (!option) return 'no option for ${year}: ' + [...document.querySelectorAll('[role=option]')].map((o) => o.getAttribute('aria-label')).join(' | ')
  const t0 = performance.now()
  option.click()
  await new Promise((r) => setTimeout(r, 30))
  while (group()?.getAttribute('aria-busy') === 'true') await new Promise((r) => setTimeout(r, 5))
  const settled = Math.round(performance.now() - t0)
  const files = performance.getEntriesByType('resource').filter((e) => e.startTime >= t0)
  const kb = Math.round(files.reduce((s, e) => s + (e.transferSize || 0), 0) / 1024)
  const slow = files.sort((a, b) => b.duration - a.duration).slice(0, 6).map((e) => e.name.split('/').slice(-2).join('/') + ' ' + Math.round(e.duration) + 'ms@' + Math.round(e.startTime - t0))
  return { settled, files: files.length, kb, slow, shown: group()?.textContent?.slice(0, 60), opened: Math.round(t0 - since) }
}`
export const waitSeconds = 25
export const steps = [
  { name: 'the year first shown', run: `() => document.querySelector('.atlas-century [role=group]')?.textContent` },
  { name: '→ 1400, not prepared', profile: true, top: 16, rest: 6000, run: choose(1400) },
  { name: '→ 500, not prepared', profile: true, top: 16, rest: 6000, run: choose(500) },
  { name: '→ 1400 again, kept', profile: true, top: 10, rest: 6000, run: choose(1400) },
  { name: '→ 1300, a neighbour', rest: 3000, run: choose(1300) },
]
