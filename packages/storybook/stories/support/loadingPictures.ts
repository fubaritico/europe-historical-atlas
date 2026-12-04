import type { HeroComposition } from '@europe-historical-atlas/core/data/heroes'
import type { LoadingPicture } from '@europe-historical-atlas/ui/state/atlasStore'

/** What a picture of the stories is, beyond its files. */
interface PictureOf {
  /** Its name in the manifest. */
  readonly id: string
  /** What it is. */
  readonly kind: LoadingPicture['kind']
  /** The widths it was made in, narrowest first. */
  readonly widths: readonly [number, ...number[]]
  /** Its focus, as an `object-position`. */
  readonly position: string
  /** Its credit, for an artist's work. */
  readonly credit?: string
}

/**
 * A picture of the loading screen as the atlas draws it from its manifest, read from the atlas's own files (served by
 * `.storybook/main.ts` under `/interstitial/`).
 * @param of - its name, kind, widths, focus and credit, as in `public/images/interstitial/manifest.json`
 * @returns the picture
 */
function picture(of: PictureOf): LoadingPicture {
  const srcset = (format: string): string =>
    of.widths
      .map((width) => `interstitial/${of.id}-${String(width)}.${format} ${String(width)}w`)
      .join(', ')
  return {
    id: of.id,
    kind: of.kind,
    avif: srcset('avif'),
    webp: srcset('webp'),
    src: `interstitial/${of.id}-${String(of.widths[0])}.webp`,
    position: of.position,
    ...(of.credit === undefined ? {} : { credit: of.credit }),
  }
}

/**
 * Some of the atlas's pictures, as its manifest lists them (`packages/atlas/interstitial/pool.json`): the views of 1100
 * the bake made, and three portraits — enough for every template.
 */
export const LOADING_PICTURES: readonly LoadingPicture[] = [
  picture({ id: 'atlas-1100-loin', kind: 'map', widths: [800, 1600, 1831], position: '35% 55%' }),
  picture({
    id: 'atlas-1100-france-empire',
    kind: 'map',
    widths: [800, 1600, 1885],
    position: '50% 50%',
  }),
  picture({
    id: 'atlas-1100-seldjoukides',
    kind: 'map',
    widths: [800, 1600, 1660],
    position: '55% 50%',
  }),
  picture({ id: 'atlas-1100-sud', kind: 'map', widths: [800, 1600, 1721], position: '50% 50%' }),
  picture({
    id: 'portrait-charlemagne',
    kind: 'portrait',
    widths: [800, 1600, 2000],
    position: '50% 46%',
    credit: 'Albrecht Dürer, L’Empereur Charlemagne, vers 1511-1513',
  }),
  picture({
    id: 'portrait-henri-viii',
    kind: 'portrait',
    widths: [800, 1600, 2000],
    position: '57% 40%',
    credit: 'Hans Holbein le Jeune, Portrait d’Henri VIII, 1537',
  }),
  picture({
    id: 'portrait-cesar',
    kind: 'portrait',
    widths: [800, 1600, 1836],
    position: '61% 36%',
    credit: 'Pierre Paul Rubens, César, vers 1625-1626',
  }),
]

/**
 * A hero of each template, laid with the pictures above — to judge the templates and the portraits' faces on sight
 * (ATLAS-626, the dev).
 */
export const HERO_EXAMPLES: Readonly<Record<string, HeroComposition>> = {
  diagonale: { template: 'diagonale', fragments: ['atlas-1100-loin', 'atlas-1100-france-empire'] },
  'portrait-droite': {
    template: 'portrait-droite',
    fragments: ['atlas-1100-seldjoukides', 'portrait-charlemagne'],
  },
  'portrait-gauche': {
    template: 'portrait-gauche',
    fragments: ['atlas-1100-sud', 'portrait-henri-viii'],
  },
  'trois-bandes': {
    template: 'trois-bandes',
    fragments: ['atlas-1100-loin', 'atlas-1100-sud', 'portrait-cesar'],
  },
}
