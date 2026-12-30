import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  imageFilePath,
  imagesManifestPath,
} from '@europe-historical-atlas/core/editor/referenceImageFile'

import {
  MAX_POLICY_HEADER,
  assemble,
  atlasRules,
  defaultPaths,
  domainPolicy,
  headersFile,
  inlineScriptHashes,
  isReferenceImageFile,
  pagePolicy,
  policyHeader,
  withPagePolicy,
} from './assemble'

import type { AssemblyPaths } from './assemble'

/**
 * A script's source as a policy names it, computed here the way a browser does.
 * @param text - the script's text
 * @returns its `'sha256-…'` source
 */
function sourceOf(text: string): string {
  return `'sha256-${createHash('sha256').update(text).digest('base64')}'`
}

/** A page as React Router pre-renders one: two inline scripts, one module of its own. */
const PAGE = [
  '<html><head><script>window.__reactRouterContext = {"basename":"/"};</script>',
  '<script type="module" src="/assets/entry.js"></script></head>',
  '<body><script type="module" async="">import "/assets/root.js";</script></body></html>',
].join('')

/** The atlas's rules, as `packages/atlas/deploy/headers` writes them: caching only, no policy. */
const ATLAS = [
  '# a comment',
  '/assets/*',
  '  Cache-Control: public, max-age=31536000, immutable',
  '/heightmaps/*',
  '  Cache-Control: public, max-age=86400',
  '',
].join('\n')

/**
 * The value of one directive of a policy.
 * @param policy - the policy
 * @param name - the directive's name
 * @returns the directive, its name included
 */
function directive(policy: string, name: string): string | undefined {
  return policy.split('; ').find((part) => part.startsWith(`${name} `))
}

/** The atlas's built page: its inline script, the one that draws the loading screen's pictures (ATLAS-523). */
const ATLAS_PAGE = '<html><body><script>draw()</script>map</body></html>'

describe('assemble', () => {
  let work = ''

  beforeEach(() => {
    work = mkdtempSync(join(tmpdir(), 'site-assembly-'))
  })

  afterEach(() => {
    rmSync(work, { recursive: true, force: true })
  })

  /**
   * Two builds and the atlas's rules on disk, as `pnpm build` leaves them.
   * @returns the assembly's paths, its output not yet written
   */
  function builds(): AssemblyPaths {
    const siteBuild = join(work, 'site')
    const atlasBuild = join(work, 'atlas')
    mkdirSync(join(siteBuild, 'a-propos'), { recursive: true })
    mkdirSync(join(siteBuild, 'assets'), { recursive: true })
    mkdirSync(join(atlasBuild, 'assets'), { recursive: true })
    writeFileSync(join(siteBuild, 'index.html'), PAGE)
    writeFileSync(join(siteBuild, 'a-propos', 'index.html'), '<script>about()</script>')
    writeFileSync(join(siteBuild, '__spa-fallback.html'), '<script>fallback()</script>')
    writeFileSync(join(siteBuild, 'assets', 'root.js'), '')
    writeFileSync(join(siteBuild, 'assets', 'stray.html'), '<script>never()</script>')
    writeFileSync(join(atlasBuild, 'index.html'), ATLAS_PAGE)
    writeFileSync(join(atlasBuild, 'assets', 'main.js'), '')
    const atlasHeaders = join(work, 'headers')
    writeFileSync(atlasHeaders, ATLAS)
    return { siteBuild, atlasBuild, atlasHeaders, out: join(work, 'out') }
  }

  describe('happy path', () => {
    it('lays the site at the root and the atlas under /atlas, with _headers and the map’s address', () => {
      const paths = builds()
      expect(assemble(paths)).toBe(5)
      expect(readFileSync(join(paths.out, 'index.html'), 'utf8')).toBe(withPagePolicy(PAGE))
      expect(readFileSync(join(paths.out, 'atlas', 'index.html'), 'utf8')).toBe(
        withPagePolicy(ATLAS_PAGE)
      )
      expect(existsSync(join(paths.out, 'atlas', 'assets', 'main.js'))).toBe(true)
      expect(readFileSync(join(paths.out, '_redirects'), 'utf8')).toBe(
        '/atlas/:year  /atlas/index.html  200\n'
      )
      const headers = readFileSync(join(paths.out, '_headers'), 'utf8')
      expect(headers).toContain('/atlas/heightmaps/*')
      // The hashes are in each page, never in the header (2026-12-14: 190 KB of them, 502 on every path).
      expect(headers).not.toContain('sha256-')
      expect(readFileSync(join(paths.out, 'index.html'), 'utf8')).toContain(
        sourceOf('window.__reactRouterContext = {"basename":"/"};')
      )
      // The atlas's own inline script — the loading screen's draw (ATLAS-523) — allowed by its hash in its page.
      expect(readFileSync(join(paths.out, 'atlas', 'index.html'), 'utf8')).toContain(
        sourceOf('draw()')
      )
    })

    it('leaves out the reference images a map keeps beside its files, and ships the map’s own', () => {
      const paths = builds()
      const years = join(paths.atlasBuild, 'years', '1400')
      mkdirSync(join(years, 'images'), { recursive: true })
      writeFileSync(join(years, 'borders.json'), '{}')
      writeFileSync(join(years, 'images.json'), '{}')
      writeFileSync(join(years, 'images', 'a-1.json'), '{}')
      assemble(paths)

      const shipped = join(paths.out, 'atlas', 'years', '1400')
      expect(existsSync(join(shipped, 'borders.json'))).toBe(true)
      expect(existsSync(join(shipped, 'images.json'))).toBe(false)
      expect(existsSync(join(shipped, 'images'))).toBe(false)
    })

    it('hashes a page’s inline scripts as a browser does, and leaves its own files to self', () => {
      expect(inlineScriptHashes(PAGE)).toEqual([
        sourceOf('window.__reactRouterContext = {"basename":"/"};'),
        sourceOf('import "/assets/root.js";'),
      ])
    })
  })

  describe('variants', () => {
    it('gives every HTML file of the folder its own policy — a page a build adds later included', () => {
      // The header's 'unsafe-inline' relies on it: a page without its <meta> would run any inline script.
      const paths = builds()
      writeFileSync(
        join(paths.atlasBuild, 'bench.html'),
        '<html><head></head><body><script>b()</script></body></html>'
      )
      expect(assemble(paths)).toBe(6)
      for (const file of [
        'index.html',
        'a-propos/index.html',
        '__spa-fallback.html',
        'assets/stray.html',
        'atlas/index.html',
        'atlas/bench.html',
      ]) {
        expect(readFileSync(join(paths.out, file), 'utf8')).toContain(
          'http-equiv="Content-Security-Policy"'
        )
      }
      expect(readFileSync(join(paths.out, 'atlas', 'bench.html'), 'utf8')).toContain(
        sourceOf('b()')
      )
    })

    it('lets a page run its own inline scripts by their hash, and no other inline script', () => {
      expect(pagePolicy(["'sha256-a'", "'sha256-b'"])).toBe(
        "script-src 'self' 'sha256-a' 'sha256-b'"
      )
      expect(pagePolicy([])).toBe("script-src 'self'")
      expect(pagePolicy(["'sha256-a'"])).not.toContain('unsafe-inline')
    })

    it('leaves scripts to each page’s policy in the domain’s, and keeps every other rule there', () => {
      const policy = domainPolicy()
      expect(directive(policy, 'script-src')).toBe("script-src 'self' 'unsafe-inline'")
      expect(directive(policy, 'worker-src')).toBe("worker-src 'self'")
      expect(directive(policy, 'frame-ancestors')).toBe("frame-ancestors 'none'")
      expect(policy).not.toContain('sha256-')
    })

    it('lays a page’s policy first in its head, before its first script, the page otherwise unchanged', () => {
      const page = withPagePolicy(PAGE)
      const meta = `<meta http-equiv="Content-Security-Policy" content="${pagePolicy(inlineScriptHashes(PAGE))}">`
      expect(page).toBe(PAGE.replace('<head>', `<head>${meta}`))
      expect(page.indexOf(meta)).toBeLessThan(page.indexOf('<script'))
      expect(inlineScriptHashes(page)).toEqual(inlineScriptHashes(PAGE))
    })

    it('reads a head with attributes, else lays the policy after <html>, else at the start', () => {
      const meta = withPagePolicy('<script>a()</script>').slice(0, '<meta'.length)
      expect(meta).toBe('<meta')
      expect(
        withPagePolicy('<html lang="fr"><head data-x="1"><script>a()</script></head></html>')
      ).toMatch(/^<html lang="fr"><head data-x="1"><meta [^>]+><script>/)
      expect(withPagePolicy('<html lang="fr"><body><script>a()</script></body></html>')).toMatch(
        /^<html lang="fr"><meta [^>]+><body>/
      )
    })

    it('keeps a head’s opening <meta charset> first, the policy right after it and before any script', () => {
      // React Router's pages open their head with it; the browser reads it only in the first 1 024 bytes.
      const page = '<html><head><meta charSet="utf-8"/><script>a()</script></head></html>'
      expect(withPagePolicy(page)).toMatch(
        /^<html><head><meta charSet="utf-8"\/><meta http-equiv="Content-Security-Policy" [^>]+><script>/
      )
    })

    it('lays the atlas’s paths under /atlas and leaves its comments and headers as written', () => {
      expect(atlasRules(ATLAS).split('\n')).toEqual([
        '# a comment',
        '/atlas/assets/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '/atlas/heightmaps/*',
        '  Cache-Control: public, max-age=86400',
        '',
      ])
    })

    it('gives every path one header policy — the domain’s, on /* — small, whatever the number of pages', () => {
      const headers = headersFile(ATLAS)
      const rules = headers.split('\n').filter((line) => line.startsWith('/'))
      expect(rules).toEqual(['/*', '/atlas/assets/*', '/atlas/heightmaps/*', '/assets/*'])
      expect(headers.match(/Content-Security-Policy/g)).toHaveLength(1)
      const policy = /Content-Security-Policy: (.*)/.exec(headers)?.[1] ?? ''
      expect(policy).toBe(domainPolicy())
      expect(policy.length).toBeLessThan(1000)
    })
  })

  describe('managed errors', () => {
    it('stops the assembly on a policy header the host would refuse — 502 on every path', () => {
      const huge = `script-src 'self' ${Array.from({ length: 3514 }, (_, i) => sourceOf(String(i))).join(' ')}`
      expect(() => policyHeader(huge)).toThrow(/over 8192: the host would refuse every response/)
      expect(policyHeader('x'.repeat(MAX_POLICY_HEADER))).toHaveLength(MAX_POLICY_HEADER)
    })

    it.each(['siteBuild', 'atlasBuild', 'atlasHeaders'] as const)(
      'refuses to assemble without its %s, and writes nothing',
      (missing) => {
        const paths = { ...builds(), [missing]: join(work, 'absent') }
        expect(() => assemble(paths)).toThrow(/cannot assemble the deploy folder/)
        expect(existsSync(paths.out)).toBe(false)
      }
    )
  })

  // L4: N/A — the builds are ours, read whole; a file that cannot be read throws as Node throws it.

  describe('edge cases', () => {
    it('names the images exactly where the Cartographer keeps them', () => {
      expect(isReferenceImageFile(`years/${imagesManifestPath('1400')}`)).toBe(true)
      expect(isReferenceImageFile(`years/${imageFilePath('1400', 'a-1', 'image/png')}`)).toBe(true)
      expect(isReferenceImageFile(`years/${imageFilePath('1400', 'a-1', 'image/jpeg')}`)).toBe(true)
      expect(isReferenceImageFile(`years/${imageFilePath('1400', 'registry', 'image/png')}`)).toBe(
        true
      )
    })

    it('names them in the maps folder the atlas build names too', () => {
      expect(isReferenceImageFile(`maps/1400-k3f.9a/images.json`)).toBe(true)
      expect(isReferenceImageFile(`maps/1400-k3f.9a/images/a-1.png`)).toBe(true)
    })

    it('does not take a year’s own files, nor a file merely named like the images', () => {
      for (const file of ['borders.json', 'registry.json', 'territories.json', 'images.js']) {
        expect(isReferenceImageFile(`years/1400/${file}`)).toBe(false)
      }
      expect(isReferenceImageFile('years/1400/imagesbis/a.json')).toBe(false)
      expect(isReferenceImageFile('maps/1400-k3f.9a/territories.json')).toBe(false)
      expect(isReferenceImageFile('images.json')).toBe(false)
      expect(isReferenceImageFile('assets/images/a.png')).toBe(false)
    })

    it('empties a deploy folder left by an earlier assembly', () => {
      const paths = builds()
      mkdirSync(paths.out, { recursive: true })
      writeFileSync(join(paths.out, 'stale.html'), 'old')
      assemble(paths)
      expect(existsSync(join(paths.out, 'stale.html'))).toBe(false)
    })

    it('names a script repeated in a page once', () => {
      const twice = '<script>a()</script><script>a()</script>'
      expect(inlineScriptHashes(twice)).toEqual([sourceOf('a()')])
    })

    it('hashes an empty inline script, which a browser still runs', () => {
      expect(inlineScriptHashes('<script></script>')).toEqual([sourceOf('')])
    })

    it('finds the builds and writes site-dist/ from the repository’s root', () => {
      expect(defaultPaths('/repo')).toEqual({
        siteBuild: '/repo/packages/site/build/client',
        atlasBuild: '/repo/packages/atlas/dist',
        atlasHeaders: '/repo/packages/atlas/deploy/headers',
        out: '/repo/site-dist',
      })
    })
  })
})
