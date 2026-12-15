import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  fileFor,
  headersFor,
  readHeaderRules,
  readRewrites,
  rewriteFor,
  ruleCovers,
  serve,
} from './serve'

import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'

/** A `_headers` as the assembly writes it: the domain's policy, then a rule of the atlas's. */
const HEADERS = [
  '# — the domain —',
  '/*',
  "  Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-a'",
  '  X-Content-Type-Options: nosniff',
  '',
  '/atlas/heightmaps/*',
  '  Cache-Control: public, max-age=31536000, immutable',
].join('\n')

/**
 * A deploy folder: a page, a page in its folder, the atlas's page and a file.
 * @returns its path
 */
function deployFolder(): string {
  const root = mkdtempSync(join(tmpdir(), 'site-dist-'))
  mkdirSync(join(root, 'a-propos'))
  mkdirSync(join(root, 'atlas'))
  writeFileSync(join(root, 'index.html'), '<p>home</p>')
  writeFileSync(join(root, 'a-propos', 'index.html'), '<p>about</p>')
  writeFileSync(join(root, 'mentions.html'), '<p>legal</p>')
  writeFileSync(join(root, 'atlas', 'index.html'), '<p>map</p>')
  writeFileSync(join(root, 'atlas', 'app.js'), 'run()')
  writeFileSync(join(root, '_headers'), HEADERS)
  writeFileSync(join(root, '_redirects'), '/atlas/:year  /atlas/index.html  200\n')
  return root
}

/** The server of a test, closed after it. */
let server: Server | null = null

afterEach(() => {
  server?.close()
  server = null
  vi.restoreAllMocks()
})

/**
 * Serve a folder on a free port.
 * @param root - the folder
 * @returns its address
 */
async function served(root: string): Promise<string> {
  server = serve(root, 0)
  const listening = server
  await new Promise((done) => listening.once('listening', done))
  return `http://127.0.0.1:${String((listening.address() as AddressInfo).port)}`
}

describe('serve', () => {
  describe('happy path', () => {
    it('answers a page with its file and every header of its rules, the policy among them', async () => {
      const base = await served(deployFolder())
      const response = await fetch(`${base}/atlas/`)
      expect(response.status).toBe(200)
      expect(await response.text()).toBe('<p>map</p>')
      expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8')
      expect(response.headers.get('content-security-policy')).toBe(
        "default-src 'self'; script-src 'self' 'sha256-a'"
      )
    })
  })

  describe('variants', () => {
    it.each([
      ['a folder’s page', '/a-propos', 'a-propos/index.html'],
      ['a folder’s page, its slash written', '/a-propos/', 'a-propos/index.html'],
      ['a page without its extension', '/mentions', 'mentions.html'],
      ['the home', '/', 'index.html'],
    ])('finds %s as Netlify’s pretty URLs do', (_, path, expected) => {
      const root = deployFolder()
      expect(fileFor(root, path)).toBe(join(root, expected))
    })

    // ATLAS-618: the map's address is the atlas's page, which reads its year from it.
    it('answers the map’s address with the atlas’s page, and a file under /atlas with the file', async () => {
      const base = await served(deployFolder())
      const page = await fetch(`${base}/atlas/1200`)
      const file = await fetch(`${base}/atlas/app.js`)
      expect([page.status, await page.text(), await file.text()]).toEqual([
        200,
        '<p>map</p>',
        'run()',
      ])
    })

    it('reads a placeholder as one segment, never deeper nor empty', () => {
      const rules = readRewrites(
        '# the map\n/atlas/:year  /atlas/index.html  200\n/old  /new  301\n'
      )
      expect(rules).toEqual([{ from: '/atlas/:year', to: '/atlas/index.html' }])
      expect(
        ['/atlas/1200', '/atlas/1200/', '/atlas/years/1200', '/atlas/', '/sources/1200'].map(
          (path) => rewriteFor(rules, path)
        )
      ).toEqual(['/atlas/index.html', '/atlas/index.html', null, null, null])
    })

    it('sends a deeper rule’s headers on top of the domain’s', () => {
      const headers = headersFor(readHeaderRules(HEADERS), '/atlas/heightmaps/dem.bin')
      expect(headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable')
      expect(headers.get('X-Content-Type-Options')).toBe('nosniff')
    })
  })

  describe('managed errors', () => {
    it('answers a path no file answers with a real 404', async () => {
      const base = await served(deployFolder())
      const response = await fetch(`${base}/atlas/years/1100/missing.json`)
      expect(response.status).toBe(404)
    })

    it('refuses a _headers line that no rule owns', () => {
      expect(() => readHeaderRules('  X-Frame-Options: DENY')).toThrow(/no rule or no header owns/)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a path whose escapes cannot be read with a 400, and keeps serving', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const base = await served(deployFolder())
      expect((await fetch(`${base}/%E0%A4%A`)).status).toBe(400)
      expect((await fetch(`${base}/atlas/`)).status).toBe(200)
    })

    it('never answers a file outside the folder', () => {
      expect(fileFor(deployFolder(), '/../../etc/passwd')).toBeNull()
      expect(fileFor(deployFolder(), '/%2e%2e/%2e%2e/etc/passwd')).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('reads a rule’s path with * as anything, and its other signs as written', () => {
      expect(ruleCovers('/*', '/atlas/app.js')).toBe(true)
      expect(ruleCovers('/atlas/*.js', '/atlas/app.js')).toBe(true)
      expect(ruleCovers('/atlas/app.js', '/atlas/appXjs')).toBe(false)
    })

    it('reads an empty _headers as no rule', () => {
      expect(readHeaderRules('')).toEqual([])
    })
  })
})
