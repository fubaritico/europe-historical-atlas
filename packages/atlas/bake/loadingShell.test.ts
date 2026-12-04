import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { HERO_TEMPLATES, slotSizes } from '@europe-historical-atlas/core/data/heroes'
import {
  LOADING_PICTURES_ID,
  LOADING_SHELL_ID,
} from '@europe-historical-atlas/core/data/interstitial'

import { drawScript, loadingShell, loadingShellSheets, shellTags } from './loadingShell'

import type { InterstitialPicture } from '@europe-historical-atlas/core/data/interstitial'
import type { HtmlTagDescriptor, IndexHtmlTransformContext, ResolvedConfig } from 'vite'

/**
 * A picture as the build makes it.
 * @param id - its name
 * @param kind - what it is; a view of the map by default
 * @returns the picture
 */
function picture(id: string, kind: InterstitialPicture['kind'] = 'map'): InterstitialPicture {
  return {
    id,
    kind,
    avif: `/atlas/images/interstitial/${id}-800.avif 800w`,
    webp: `/atlas/images/interstitial/${id}-800.webp 800w`,
    src: `/atlas/images/interstitial/${id}-800.webp`,
    position: '50% 50%',
  }
}

/** Six views of the map, more than a visit shows. */
const POOL = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => picture(id))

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
          kind: 'map',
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
    it('composes the visit’s first hero in the page and asks the browser for each of its fragments at once', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const pool = runInPage(JSON.stringify(POOL))
      const page = JSON.parse(pool.textContent ?? '') as {
        pictures: InterstitialPicture[]
        first: { template: string; fragments: string[] }
      }
      expect(page.pictures).toEqual(POOL)
      expect(page.first.template).toBe('diagonale')
      const links = [...document.head.querySelectorAll('link[rel="preload"]')]
      expect(links.map((link) => link.getAttribute('imagesrcset'))).toEqual(
        page.first.fragments.map((id) => `/atlas/images/interstitial/${id}-800.avif 800w`)
      )
      expect(links.every((link) => link.getAttribute('as') === 'image')).toBe(true)
    })

    it('writes the screen into the built page first, then the pictures and their script, and preloads its faces', () => {
      const tags = shellTags(POOL, ['/atlas/assets/cinzel-latin-400-normal-x.woff2'])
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
    it('asks for each fragment of a portrait’s hero at the width its place draws it at, before anything else', () => {
      // 0.3 draws the second of the four templates a pool of maps and portraits fills: the portrait on the right.
      vi.spyOn(Math, 'random').mockReturnValue(0.3)
      const pool = runInPage(JSON.stringify([...POOL, picture('henri', 'portrait')]))
      const page = JSON.parse(pool.textContent ?? '') as { first: { template: string } }
      expect(page.first.template).toBe('portrait-droite')
      const slots = HERO_TEMPLATES.find((template) => template.id === 'portrait-droite')?.slots
      const links = [...document.head.querySelectorAll('link[rel="preload"]')]
      expect(links.map((link) => link.getAttribute('imagesizes'))).toEqual(
        (slots ?? []).map((slot) => slotSizes(slot))
      )
      expect(links.map((link) => link.getAttribute('imagesrcset')?.split('/').pop())).toEqual([
        'b-800.avif 800w',
        'henri-800.avif 800w',
      ])
      expect(
        links.every(
          (link) =>
            link.getAttribute('type') === 'image/avif' &&
            link.getAttribute('fetchpriority') === 'high'
        )
      ).toBe(true)
    })

    it('gives the dev server’s page the same screen, no faces to preload', () => {
      const tags = transformed('serve', {})
      expect(tags.map((tag) => tag.attrs?.id ?? tag.tag)).toEqual([
        'style',
        LOADING_SHELL_ID,
        LOADING_PICTURES_ID,
        'script',
      ])
    })

    it('loads the dev server’s sheets by a module script laid before Vite rewrites its imports', () => {
      const plugin = loadingShellSheets()
      const transform = plugin.transformIndexHtml as {
        order: string
        handler: () => HtmlTagDescriptor[]
      }
      expect(plugin.apply).toBe('serve')
      expect(transform.order).toBe('pre')
      expect(transform.handler()).toEqual([
        {
          tag: 'script',
          attrs: { type: 'module' },
          children: "import '@europe-historical-atlas/ui/styles/sheets'",
          injectTo: 'head',
        },
      ])
    })

    it('draws the screen at its first moment: the Λ spinning, no bar, no picture', () => {
      const shell = childrenOf(shellTags(POOL, [])[1])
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

    it('says a hero it cannot ask for, and leaves the pool with no first hero for the screen to compose', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const pool = document.createElement('script')
      // The pool laid as the build writes it; the preloads the script then makes refused.
      vi.spyOn(document, 'createElement').mockImplementation(() => {
        throw new Error('no element')
      })
      pool.type = 'application/json'
      pool.id = LOADING_PICTURES_ID
      pool.textContent = JSON.stringify(POOL)
      document.body.append(pool)
      runPageScript()
      expect(warn).toHaveBeenCalledOnce()
      expect(JSON.parse(pool.textContent)).toEqual({ pictures: POOL, first: null })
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
      const tags = shellTags([picture('</script><script>alert(1)')], [])
      expect(childrenOf(tags[2])).not.toContain('</script>')
      expect(JSON.parse(childrenOf(tags[2]))).toEqual([picture('</script><script>alert(1)')])
    })
  })

  describe('edge cases', () => {
    it('composes no hero and asks for nothing from an empty pool', () => {
      const pool = runInPage('[]')
      expect(JSON.parse(pool.textContent ?? '')).toEqual({ pictures: [], first: null })
      expect(document.head.querySelector('link')).toBeNull()
    })

    it('does nothing in a page without the pictures’ element', () => {
      runPageScript()
      expect(document.head.querySelector('link')).toBeNull()
    })
  })
})
