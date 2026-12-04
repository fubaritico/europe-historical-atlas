import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { readLoadingPage } from '@europe-historical-atlas/core/data/heroes'
import {
  interstitialPictureOf,
  readInterstitialManifest,
} from '@europe-historical-atlas/core/data/interstitial'

import { HERO_EXAMPLES, LOADING_PICTURES } from './loadingPictures'

/** The atlas's manifest of the pictures, whose folder Storybook serves under `/interstitial/` (`.storybook/main.ts`). */
const MANIFEST = fileURLToPath(
  new URL('../../../atlas/public/images/interstitial/manifest.json', import.meta.url)
)

/**
 * The stories' pictures as the atlas would make them from its manifest today.
 * @returns them, by name
 */
function fromManifest(): Map<string, unknown> {
  const manifest = readInterstitialManifest(JSON.parse(readFileSync(MANIFEST, 'utf8')))
  return new Map(
    manifest.images.map((image) => [image.id, interstitialPictureOf(image, 'interstitial/')])
  )
}

// The stories write their pictures by hand (review ARCH-003 of ATLAS-626): this keeps them the manifest's, so a
// picture made again, its widths, focus or credit changed, fails here and not as a broken image in a story.
describe('LOADING_PICTURES', () => {
  describe('happy path', () => {
    it.each(LOADING_PICTURES.map((picture) => [picture.id, picture] as const))(
      'is the manifest’s « %s », files, focus and credit',
      (id, picture) => {
        expect(picture).toEqual(fromManifest().get(id))
      }
    )
  })

  describe('variants', () => {
    it('holds views of the map and portraits, enough for every template', () => {
      expect(new Set(LOADING_PICTURES.map((picture) => picture.kind))).toEqual(
        new Set(['map', 'portrait'])
      )
    })
  })

  // L3, L4: N/A — data read from the repository's own files; a manifest that cannot be read fails the test.

  describe('edge cases', () => {
    it.each(Object.entries(HERO_EXAMPLES))(
      'lays the example hero « %s » with the stories’ pictures',
      (_, first) => {
        expect(readLoadingPage({ pictures: LOADING_PICTURES, first }).first).toEqual(first)
      }
    )
  })
})
