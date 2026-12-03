import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'

import {
  LOADING_PICTURES_ID,
  LOADING_SHELL_ID,
  drawInterstitial,
  interstitialPictureOf,
  readInterstitialManifest,
} from '@europe-historical-atlas/core/data/interstitial'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import { LoadingScreen } from '@europe-historical-atlas/ui/components/LoadingScreen'
import { LocaleProvider } from '@europe-historical-atlas/ui/components/LocaleProvider'
import { createAtlasStore, interfaceSideOf } from '@europe-historical-atlas/ui/state/atlasStore'

import type { InterstitialPicture } from '@europe-historical-atlas/core/data/interstitial'
import type { HtmlTagDescriptor, IndexHtmlTransformContext, Plugin } from 'vite'

/** How many pictures the loading screen shows at a visit (the dev, 2026-12-03: « 3, 4 images »). */
export const PICTURES_PER_VISIT = 4

/** The interface's sheets, as the atlas imports them (`src/main.ts`). */
const SHEETS_MODULE = '@europe-historical-atlas/ui/styles/sheets'

/** The faces the loading screen draws its band and its Λ in, fetched with the page rather than after its sheet. */
const SHELL_FACES = [/^cinzel-latin-400-normal-.*\.woff2$/, /^cinzel-latin-600-normal-.*\.woff2$/]

/**
 * Write a value as JSON safe inside a `<script>`: no `<` left to close the element early.
 * @param value - the value
 * @returns its JSON
 */
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}

/**
 * The page's own script (ATLAS-523, the dev, 2026-12-03: « est-ce que l'interstitiel peut être préchargé »): it draws
 * this visit's pictures with core's own draw — written in as it is —, leaves them where the atlas reads them, and asks
 * the browser for the first one at once, while the atlas's script is still on its way. A failure is said in the console
 * and leaves every picture where it was: the atlas shows them in the manifest's order.
 * @returns the script's body
 */
export function drawScript(): string {
  return `(function () {
  var pool = document.getElementById(${JSON.stringify(LOADING_PICTURES_ID)});
  if (pool === null) return;
  try {
    var drawn = (${drawInterstitial.toString()})(JSON.parse(pool.textContent), ${String(PICTURES_PER_VISIT)}, Math.random);
    pool.textContent = JSON.stringify(drawn).replace(/</g, '\\\\u003c');
    var first = drawn[0];
    if (first === undefined) return;
    var link = document.createElement('link');
    link.setAttribute('rel', 'preload');
    link.setAttribute('as', 'image');
    link.setAttribute('type', 'image/avif');
    link.setAttribute('imagesrcset', first.avif);
    link.setAttribute('imagesizes', '100vw');
    link.setAttribute('fetchpriority', 'high');
    document.head.appendChild(link);
  } catch (error) {
    console.warn('[atlas] the loading screen\\'s pictures could not be drawn in the page', error);
  }
})();`
}

/**
 * The loading screen as the atlas's interface draws it at its first moment — the band, the Λ, the backdrop, no picture
 * and no bar yet —, written as plain HTML: the reader sees it with the page's sheet, before any script runs. In English,
 * the page's language until the atlas picks the reader's.
 * @returns its markup, in the interface's layer
 */
export function shellMarkup(): string {
  const store = createAtlasStore()
  return renderToStaticMarkup(
    <LocaleProvider store={createLocaleStore('en')}>
      <LoadingScreen side={interfaceSideOf(store)} />
    </LocaleProvider>
  )
}

/**
 * The tags the page is given: the screen drawn in HTML — hidden until its sheet is there, never shown unstyled —, its
 * pictures and the script that draws them; at the build, the faces it is written in, preloaded; on the dev server, its
 * sheet loaded ahead of the atlas's script.
 * @param pictures - every picture the screen may show, made from the manifest
 * @param build - whether the page is built: the built page links its sheet in its head; the dev server's page loads it
 *   by a small script of its own, ahead of the atlas's (the dev, 2026-12-03: « ça devrait apparaître directement »)
 * @param faces - the built faces' paths, under the base
 * @returns the tags
 */
export function shellTags(
  pictures: readonly InterstitialPicture[],
  build: boolean,
  faces: readonly string[]
): HtmlTagDescriptor[] {
  const tags: HtmlTagDescriptor[] = [
    // Hidden until the screen's sheet says otherwise (`loading-screen.css`): never a flash of unstyled text.
    { tag: 'style', children: `#${LOADING_SHELL_ID}{visibility:hidden}`, injectTo: 'head' },
    // First in the body: the screen is the page's first sight.
    {
      tag: 'div',
      attrs: { id: LOADING_SHELL_ID, class: 'atlas-interface' },
      children: shellMarkup(),
      injectTo: 'body-prepend',
    },
    {
      tag: 'script',
      attrs: { type: 'application/json', id: LOADING_PICTURES_ID },
      children: scriptJson(pictures),
      injectTo: 'body-prepend',
    },
    { tag: 'script', children: drawScript(), injectTo: 'body-prepend' },
  ]
  if (!build) {
    return [
      ...tags,
      // The dev server's sheets come by script: this one, small, runs before the atlas's, which waits for all of it.
      {
        tag: 'script',
        attrs: { type: 'module' },
        children: `import '${SHEETS_MODULE}'`,
        injectTo: 'head',
      },
    ]
  }
  return [
    ...tags,
    ...faces.map((href): HtmlTagDescriptor => ({
      tag: 'link',
      attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href, crossorigin: '' },
      injectTo: 'head',
    })),
  ]
}

/**
 * The built faces the shell is written in.
 * @param context - Vite's context of the page's transform
 * @param base - where the atlas is served from, ending in `/`
 * @returns their paths
 */
function facesOf(context: IndexHtmlTransformContext, base: string): string[] {
  const files = Object.keys(context.bundle ?? {})
  return files
    .filter((file) => SHELL_FACES.some((face) => face.test(basename(file))))
    .map((file) => `${base}${file}`)
}

/** Where the plugin reads. */
export interface LoadingShellOptions {
  /** The pictures' manifest on disk (`public/images/interstitial/manifest.json`). */
  manifest: string
  /** The pictures' folder as the page reads it, under the base, ending in `/`. */
  folder: string
}

/**
 * The loading screen ahead of the atlas's script (ATLAS-523): the pictures' manifest made into the pictures the screen
 * shows and written into the page with the script that draws them and preloads the first — on the dev server too —;
 * at the build, the screen itself drawn in HTML and its faces preloaded. **A manifest that cannot be read fails the
 * build** (the dev server: its page), as any baked file does: the pictures are ours, made by `pnpm interstitial:images`.
 * @param options - the manifest on disk and the pictures' folder
 * @returns the plugin
 */
export function loadingShell(options: LoadingShellOptions): Plugin {
  let build = false
  let base = '/'
  return {
    name: 'atlas-loading-shell',
    configResolved(config) {
      build = config.command === 'build'
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, context) {
        const manifest = readInterstitialManifest(
          JSON.parse(readFileSync(options.manifest, 'utf8'))
        )
        const pictures = manifest.images.map((image) =>
          interstitialPictureOf(image, options.folder)
        )
        const faces = build ? facesOf(context, base) : []
        // The faces are found by their file's name: a renamed one is said, the page loses only their preload
        // (review ARCH-102).
        if (build && faces.length < SHELL_FACES.length)
          console.warn(
            `[Atlas] the loading screen's faces were not all found in the build (${String(faces.length)} of ${String(SHELL_FACES.length)}): not preloaded`
          )
        return shellTags(pictures, build, faces)
      },
    },
  }
}
