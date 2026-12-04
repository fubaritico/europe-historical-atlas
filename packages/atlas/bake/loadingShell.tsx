import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'

import { HERO_TEMPLATES, composeHero, slotSizes } from '@europe-historical-atlas/core/data/heroes'
import {
  LOADING_PICTURES_ID,
  LOADING_SHELL_ID,
  interstitialPictureOf,
  readInterstitialManifest,
} from '@europe-historical-atlas/core/data/interstitial'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import { LoadingScreen } from '@europe-historical-atlas/ui/components/LoadingScreen'
import { LocaleProvider } from '@europe-historical-atlas/ui/components/LocaleProvider'
import { createAtlasStore, interfaceSideOf } from '@europe-historical-atlas/ui/state/atlasStore'

import type { InterstitialPicture } from '@europe-historical-atlas/core/data/interstitial'
import type { HtmlTagDescriptor, IndexHtmlTransformContext, Plugin } from 'vite'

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
 * The templates as the page's script reads them: each slot's kind, and the `sizes` its picture is asked for at.
 * @returns the templates, for the page
 */
function pageTemplates(): { id: string; slots: { kind: string; sizes: string }[] }[] {
  return HERO_TEMPLATES.map((template) => ({
    id: template.id,
    slots: template.slots.map((slot) => ({ kind: slot.kind, sizes: slotSizes(slot) })),
  }))
}

/**
 * The page's own script (ATLAS-523 and ATLAS-626, the dev, 2026-12-03: « il faut toujours que la première soit déjà
 * pré-rendue »): it composes the visit's first hero with core's own composition — written in as it is —, leaves it with
 * the pool where the atlas reads them, and asks the browser for each of its fragments at once, at the size its slot
 * draws it, while the atlas's script is still on its way. A failure is said in the console and leaves the pool with no
 * first hero, which the screen composes then (`ui/LoadingScreen`); a pool that is not JSON is left as it is, and the
 * atlas, which cannot read it, shows the backdrop. The page's element is written by `textContent`, never parsed as
 * HTML: a `<` in it cannot close it.
 * @returns the script's body
 */
export function drawScript(): string {
  return `(function () {
  var pool = document.getElementById(${JSON.stringify(LOADING_PICTURES_ID)});
  if (pool === null) return;
  var pictures = null;
  try {
    pictures = JSON.parse(pool.textContent);
    var templates = ${scriptJson(pageTemplates())};
    var first = (${composeHero.toString()})(templates, pictures, [], Math.random);
    pool.textContent = JSON.stringify({ pictures: pictures, first: first });
    if (first === null) return;
    var template = templates.filter(function (each) { return each.id === first.template; })[0];
    first.fragments.forEach(function (id, at) {
      var picture = pictures.filter(function (each) { return each.id === id; })[0];
      var link = document.createElement('link');
      link.setAttribute('rel', 'preload');
      link.setAttribute('as', 'image');
      link.setAttribute('type', 'image/avif');
      link.setAttribute('imagesrcset', picture.avif);
      link.setAttribute('imagesizes', template.slots[at].sizes);
      link.setAttribute('fetchpriority', 'high');
      document.head.appendChild(link);
    });
  } catch (error) {
    console.warn("[atlas] the loading screen's first hero could not be composed in the page", error);
    if (pictures !== null) pool.textContent = JSON.stringify({ pictures: pictures, first: null });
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
 * pictures and the script that draws them; at the build, the faces it is written in, preloaded. The dev server's page
 * has its sheet from `loadingShellSheets`.
 * @param pictures - every picture the screen may show, made from the manifest
 * @param faces - the built faces' paths, under the base — none on the dev server
 * @returns the tags
 */
export function shellTags(
  pictures: readonly InterstitialPicture[],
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
        return shellTags(pictures, faces)
      },
    },
  }
}

/** The dev server's tag that loads the interface's sheets ahead of the atlas's script. */
const DEV_SHEETS_TAG: HtmlTagDescriptor = {
  tag: 'script',
  attrs: { type: 'module' },
  children: `import '${SHEETS_MODULE}'`,
  injectTo: 'head',
}

/**
 * The loading screen's sheets on the dev server (ATLAS-523): a small module script of its own, in the head, run before
 * the atlas's, which waits for all of it (the dev, 2026-12-03: « ça devrait apparaître directement »). The built page
 * links its sheet instead. **Its own plugin, ordered `pre`**: the dev server rewrites a module script's bare import only
 * for the tags laid before its own pass (`createDevHtmlTransformFn`, Vite 8) — injected by the shell's `post` hook, the
 * import reached the browser bare and was refused (« Failed to resolve module specifier », 2026-12-04).
 * @returns the plugin
 */
export function loadingShellSheets(): Plugin {
  return {
    name: 'atlas-loading-shell-sheets',
    apply: 'serve',
    transformIndexHtml: {
      order: 'pre',
      handler: () => [DEV_SHEETS_TAG],
    },
  }
}
