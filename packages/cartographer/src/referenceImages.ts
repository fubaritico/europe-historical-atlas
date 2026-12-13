import { renderBake } from './canvas/paint/bakeRender'
import { createReferenceImageDesk } from './canvas/referenceImageDesk'
import { REFERENCE_IMAGES_ROUTE } from './devServer/referenceImagesRoute'
import { bakeImage } from './persistence/bakeImage'
import { deploymentModeOf } from './persistence/deploymentMode'
import { openImageGesture } from './persistence/openImage'
import { createReferenceImageClient } from './persistence/referenceImageClient'
import { startReferenceImages } from './persistence/referenceImageKeeper'
import { windowTimers } from './persistence/windowTimers'

import type { ReferenceImageDesk } from './canvas/referenceImageDesk'
import type { OpenImageGestureDeps } from './persistence/openImage'
import type { KeptMapName } from './persistence/referenceImageKeeper'
import type { CartographerStoreHook } from './state/store'

/**
 * The reference images (CARTO-697), assembled for the page: the desk their pixels sit on, the command that opens one —
 * « Fichier › Ouvrir une image… » — and, on the author's machine, the keeper that puts back what a map was left with and
 * writes each change beside it. A composition, like `main.tsx`, held apart so the root keeps to its own budget.
 *
 * **Online, nothing is kept**: the keeping is the dev server's endpoint, which the built Cartographer does not have
 * (the address decides, `persistence/deploymentMode`).
 */

/** How long a change waits before it is written, in milliseconds. */
const KEEP_DELAY_MS = 600

/** What the assembly needs of the root. */
export type ReferenceImagesDeps = Pick<OpenImageGestureDeps, 'report' | 'words'> & {
  /** The store: the images to keep, and where they are put back. */
  store: Pick<CartographerStoreHook, 'getState' | 'subscribe'>
  /** The map the page is — the images are kept under its name. */
  mapName: KeptMapName
}

/** What the page gets. */
export interface ReferenceImages {
  /** The desk, for the canvas and the editor. */
  desk: ReferenceImageDesk
  /** « Ouvrir une image… », as a command. */
  open: () => void
  /**
   * « Fusionner la transformation » of an image (CARTO-702), by its id: a command that starts it and returns at once.
   * @param id - the image's id
   */
  bake: (id: string) => void
}

/**
 * Assemble the reference images of the page.
 * @param deps - the store, the map's name, and where a refusal is said
 * @param hostname - the host the page was served from, which says where it runs; the page's own unless a test gives one
 * @returns the desk and the command
 */
export function referenceImages(
  deps: ReferenceImagesDeps,
  hostname: string = window.location.hostname
): ReferenceImages {
  const desk = createReferenceImageDesk()
  if (deploymentModeOf(hostname) === 'offline')
    startReferenceImages({
      ...deps,
      desk,
      client: createReferenceImageClient((url, init) => fetch(url, init), REFERENCE_IMAGES_ROUTE),
      decode: (file) => createImageBitmap(file),
      timers: windowTimers,
      delayMs: KEEP_DELAY_MS,
    })
  let baking = false
  const bake = (id: string): void => {
    if (baking) {
      console.warn('[Cartographer] bake declined: an image is already being baked.')
      return
    }
    baking = true
    void bakeImage(
      {
        ...deps,
        desk,
        render: (source, natural, frame) => renderBake(source, natural, frame),
        decode: (file) => createImageBitmap(file),
        newId: () => crypto.randomUUID(),
      },
      id
    ).finally(() => {
      baking = false
    })
  }
  return { desk, open: openImageGesture({ ...deps, desk, page: document }), bake }
}
