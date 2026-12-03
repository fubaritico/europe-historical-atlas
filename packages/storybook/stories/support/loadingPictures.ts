import type { LoadingPicture } from '@europe-historical-atlas/ui/state/atlasStore'

/**
 * A picture of the loading screen as the atlas draws it from its manifest, read from the atlas's own files (served by
 * `.storybook/main.ts` under `/interstitial/`).
 * @param id - its name in the manifest
 * @param widths - the widths it was made in, narrowest first
 * @param position - its focus, as an `object-position`
 * @returns the picture
 */
function picture(
  id: string,
  widths: readonly [number, ...number[]],
  position: string
): LoadingPicture {
  const srcset = (format: string): string =>
    widths
      .map((width) => `interstitial/${id}-${String(width)}.${format} ${String(width)}w`)
      .join(', ')
  return {
    id,
    avif: srcset('avif'),
    webp: srcset('webp'),
    src: `interstitial/${id}-${String(widths[0])}.webp`,
    position,
  }
}

/** Three of the atlas's pictures, the views of 1100 the bake made (`packages/atlas/interstitial/pool.json`). */
export const LOADING_PICTURES: readonly LoadingPicture[] = [
  picture('atlas-1100-loin', [800, 1600, 1831], '35% 55%'),
  picture('atlas-1100-france-empire', [800, 1600, 1885], '50% 50%'),
  picture('atlas-1100-seldjoukides', [800, 1600, 1660], '55% 50%'),
]
