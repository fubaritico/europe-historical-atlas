import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  LOADING_PICTURES_ID,
  LOADING_SHELL_ID,
} from '@europe-historical-atlas/core/data/interstitial'

import { PICTURES_PER_VISIT, drawScript, loadingShell, shellTags } from './loadingShell'

import type { InterstitialPicture } from '@europe-historical-atlas/core/data/interstitial'
import type { HtmlTagDescriptor, IndexHtmlTransformContext, ResolvedConfig } from 'vite'

/**
 * A picture as the build makes it.
 * @param id - its name
 * @returns the picture
 */
function picture(id: string): InterstitialPicture {
  return {
    id,
    avif: `/atlas/images/interstitial/${id}-800.avif 800w`,
    webp: `/atlas/images/interstitial/${id}-800.webp 800w`,
    src: `/atlas/images/interstitial/${id}-800.webp`,
    position: '50% 50%',
  }
}

/** Six pictures, more than a visit shows. */
const POOL = ['a', 'b', 'c', 'd', 'e', 'f'].map(picture)

/**
 * Run the page's script as the page does — its text, evaluated — over this test's document.
 */
function runPageScript(): void {
  runInNewContext(drawScript(), { document, Math, JSON, console })
}

/**
 * Lay the pictures' element in the page as the build writes it, then run the page's script.
 * @param text - the element's text
 * @returns the element
 */
function runInPage(text: string): Element {
  const pool = document.createElement('script')
  pool.type = 'application/json'
  pool.id = LOADING_PICTURES_ID
  pool.textContent = text
  document.body.append(pool)
  runPageScript()
  return pool
}

/**
 * A tag's children as text.
 * @param tag - the tag
 * @returns its children
 */
function childrenOf(tag: HtmlTagDescriptor | undefined): string {
  return typeof tag?.children === 'string' ? tag.children : ''
}

/**
 * Run the plugin's page transform over a valid manifest, as the build or the dev server does.
 * @param command - `build` or `serve`
 * @param bundle - the build's files, by name
 * @returns the tags it gives the page
 */
function transformed(
  command: 'build' | 'serve',
  bundle: Record<string, unknown>
): HtmlTagDescriptor[] {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-shell-'))
  const manifest = join(dir, 'manifest.json')
  writeFileSync(
    manifest,
    JSON.stringify({
      version: 1,
      images: [
        {
          id: 'loin',
          focus: [0.5, 0.5],
          files: {
            avif: [{ width: 800, file: 'loin-800.avif' }],
            webp: [{ width: 800, file: 'loin-800.webp' }],
          },
        },
      ],
    })
  )
  const plugin = loadingShell({ manifest, folder: '/atlas/images/interstitial/' })
  const configResolved = plugin.configResolved as (config: Partial<ResolvedConfig>) => void
  configResolved({ command, base: '/atlas/' })
  const transform = plugin.transformIndexHtml as {
    handler: (html: string, context: Partial<IndexHtmlTransformContext>) => HtmlTagDescriptor[]
  }
  return transform.handler('', {
    bundle: bundle as NonNullable<IndexHtmlTransformContext['bundle']>,
  })
}

afterEach(() => {
  document.head.replaceChildren()
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('loadingShell', () => {
  describe('happy path', () => {
    it('draws a visit’s pictures in the page and asks the browser for the first at once', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const pool = runInPage(JSON.stringify(POOL))
      expect(
        (JSON.parse(pool.textContent ?? '') as InterstitialPicture[]).map((p) => p.id)
      ).toEqual(['a', 'b', 'c', 'd'])
      const link = document.head.querySelector('link[rel="preload"]')
      expect(link?.getAttribute('as')).toBe('image')
      expect(link?.getAttribute('type')).toBe('image/avif')
      expect(link?.getAttribute('imagesrcset')).toBe('/atlas/images/interstitial/a-800.avif 800w')
      expect(link?.getAttribute('imagesizes')).toBe('100vw')
    })

    it('writes the screen into the built page first, then the pictures and their script, and preloads its faces', () => {
      const tags = shellTags(POOL, true, ['/atlas/assets/cinzel-latin-400-normal-x.woff2'])
      const [hide, shell, pictures, script, face] = tags
      expect(hide).toEqual({
        tag: 'style',
        children: `#${LOADING_SHELL_ID}{visibility:hidden}`,
        injectTo: 'head',
      })
      expect(shell?.attrs).toEqual({ id: LOADING_SHELL_ID, class: 'atlas-interface' })
      expect(childrenOf(shell)).toContain('atlas-loading-screen')
      expect(childrenOf(shell)).toContain('Europe Historicλl λtlλs')
      expect(pictures?.attrs).toEqual({ type: 'application/json', id: LOADING_PICTURES_ID })
      expect(JSON.parse(childrenOf(pictures))).toEqual(POOL)
      expect(childrenOf(script)).toBe(drawScript())
      expect(face).toEqual({
        tag: 'link',
        attrs: {
          rel: 'preload',
          as: 'font',
          type: 'font/woff2',
          href: '/atlas/assets/cinzel-latin-400-normal-x.woff2',
          crossorigin: '',
        },
        injectTo: 'head',
      })
      expect(tags.slice(1, 4).every((tag) => tag.injectTo === 'body-prepend')).toBe(true)
    })
  })

  describe('variants', () => {
    it('gives the dev server’s page the same screen, its sheets loaded by a script of their own ahead of the atlas’s', () => {
      const tags = shellTags(POOL, false, ['/atlas/assets/cinzel-latin-400-normal-x.woff2'])
      expect(tags.map((tag) => tag.attrs?.id ?? tag.tag)).toEqual([
        'style',
        LOADING_SHELL_ID,
        LOADING_PICTURES_ID,
        'script',
        'script',
      ])
      expect(tags[4]).toEqual({
        tag: 'script',
        attrs: { type: 'module' },
        children: "import '@europe-historical-atlas/ui/styles/sheets'",
        injectTo: 'head',
      })
    })

    it('draws the screen at its first moment: the Λ spinning, no bar, no picture', () => {
      const shell = childrenOf(shellTags(POOL, true, [])[1])
      expect(shell).toContain('tourne')
      expect(shell).not.toContain('progressbar')
      expect(shell).not.toContain('<picture')
    })

    it('preloads the built faces the screen is written in, found by their file, under the base', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const tags = transformed('build', {
        'assets/cinzel-latin-400-normal-DnUIPmzd.woff2': {},
        'assets/cinzel-latin-600-normal-Dd5YO2UX.woff2': {},
        'assets/cinzel-latin-700-normal-Xx.woff2': {},
        'assets/index-abc.js': {},
      })
      expect(tags.filter((tag) => tag.attrs?.as === 'font').map((tag) => tag.attrs?.href)).toEqual([
        '/atlas/assets/cinzel-latin-400-normal-DnUIPmzd.woff2',
        '/atlas/assets/cinzel-latin-600-normal-Dd5YO2UX.woff2',
      ])
      expect(warn).not.toHaveBeenCalled()
    })
  })

  describe('managed errors', () => {
    it('says in the console pictures it cannot draw, and leaves them as they were', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const pool = runInPage('<not json')
      expect(warn).toHaveBeenCalledOnce()
      expect(pool.textContent).toBe('<not json')
      expect(document.head.querySelector('link')).toBeNull()
    })

    it('says a build whose faces it cannot find, and preloads none', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const tags = transformed('build', { 'assets/index-abc.js': {} })
      expect(tags.some((tag) => tag.attrs?.as === 'font')).toBe(false)
      expect(warn).toHaveBeenCalledOnce()
    })

    it('fails the page on a manifest it cannot read', () => {
      const dir = mkdtempSync(join(tmpdir(), 'atlas-shell-'))
      const manifest = join(dir, 'manifest.json')
      writeFileSync(manifest, JSON.stringify({ version: 2, images: [] }))
      const plugin = loadingShell({ manifest, folder: '/atlas/images/interstitial/' })
      const configResolved = plugin.configResolved as (config: Partial<ResolvedConfig>) => void
      configResolved({ command: 'serve', base: '/atlas/' })
      const transform = plugin.transformIndexHtml as {
        handler: (html: string, context: Partial<IndexHtmlTransformContext>) => unknown
      }
      expect(() => transform.handler('', {})).toThrow()
    })
  })

  describe('unmanaged errors', () => {
    it('keeps a picture’s text from closing its element early', () => {
      const tags = shellTags([picture('</script><script>alert(1)')], false, [])
      expect(childrenOf(tags[2])).not.toContain('</script>')
      expect(JSON.parse(childrenOf(tags[2]))).toEqual([picture('</script><script>alert(1)')])
    })
  })

  describe('edge cases', () => {
    it(`draws all there are when there are fewer than ${String(PICTURES_PER_VISIT)}, and asks for nothing when none`, () => {
      runInPage('[]')
      expect(document.head.querySelector('link')).toBeNull()
      document.body.replaceChildren()
      const pool = runInPage(JSON.stringify(POOL.slice(0, 2)))
      expect(JSON.parse(pool.textContent ?? '')).toHaveLength(2)
    })

    it('does nothing in a page without the pictures’ element', () => {
      runPageScript()
      expect(document.head.querySelector('link')).toBeNull()
    })
  })
})
