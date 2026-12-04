/**
 * The loading screen's heroes (ATLAS-626, `files/plans/atlas/interstitial-heroes.md`; the dev, 2026-12-03: « des
 * fragments d'images … un dégradé alpha pour avoir toutes les images en une … ce sera jamais les mêmes ») — a hero is
 * two or three fragments laid in the screen's band, each fading into the next, after a **template** (« standardisons »):
 * chance picks the template and its fragments at each visit.
 */

import { z } from 'zod/mini'

import { interstitialPicturesSchema } from './interstitial'

import type { InterstitialKind, InterstitialPicture } from './interstitial'

/**
 * Where a fragment's alpha turns: the mask's angle, and its stops — each an opacity in `[0, 1]` at a share of the way
 * in `[0, 1]`. `{ angle: 90, stops: [[0, 0], [1, 0.4]] }` is lot B's `linear-gradient(90deg, transparent, #000 40%)`.
 */
export interface HeroFade {
  /** The gradient's angle, in degrees, as CSS reads it: 90 runs left to right. */
  readonly angle: number
  /** Its stops, `[opacity, at]`, in order. */
  readonly stops: readonly (readonly [number, number])[]
}

/** One place of a template: where a fragment lies in the band, what it takes, how it fades. */
export interface HeroSlot {
  /** What it takes: a view of the map, or a portrait. */
  readonly kind: InterstitialKind
  /** Its left edge, as a share of the band's width — may run past the band, which crops it. */
  readonly left: number
  /** Its width, as a share of the band's width. */
  readonly width: number
  /** Its top edge, as a share of the band's height. */
  readonly top: number
  /** Its height, as a share of the band's height. */
  readonly height: number
  /** How much it is enlarged about its centre — 1 as it is. */
  readonly scale: number
  /** How much it is turned, in degrees — lot B tilts its maps a few degrees. */
  readonly rotate: number
  /** How it fades into what lies under it; none, it is opaque to its edges. */
  readonly fade?: HeroFade
}

/** Lot B's fade (`MainB`, `.hero .c`): clear on the left, whole from 40 % of the way in. */
const FROM_LEFT: HeroFade = {
  angle: 90,
  stops: [
    [0, 0],
    [1, 0.4],
  ],
}

/** The same fade, the other way: clear on the right, whole from 40 % of the way in. */
const FROM_RIGHT: HeroFade = { angle: 270, stops: FROM_LEFT.stops }

/** The same fade on both sides — a picture between two others, clear on its two edges. */
const BOTH_SIDES: HeroFade = {
  angle: 90,
  stops: [
    [0, 0],
    [1, 0.3],
    [1, 0.7],
    [0, 1],
  ],
}

/** A hero's tone: lot B's sepia, the only one a template uses (a second tone comes with its rule and its test). */
export type HeroTone = 'sepia'

/** A standard layout of a hero. */
export interface HeroTemplate {
  /** Its name. */
  readonly id: string
  /** Its tone. */
  readonly tone: HeroTone
  /** Its places, painted in order — the first under the others. */
  readonly slots: readonly HeroSlot[]
}

/**
 * The templates (the dev, 2026-12-03), to judge on sight: lot B's pair of maps on a diagonal; a wide map with a portrait
 * fading in on the right, or on the left; three bands, a portrait between two maps. **A portrait is never beside a
 * portrait** — no template has two portrait slots. **A portrait is laid as a map is** (the dev, 2026-12-04: « c'est pas
 * un médaillon que je veux »): a wide place, lot B's fade, its picture cropped close on the face and the top of the
 * chest at its source (`interstitial/pool.json`), its focus on the eyes. All in lot B's sepia.
 */
export const HERO_TEMPLATES: readonly HeroTemplate[] = [
  {
    id: 'diagonale',
    tone: 'sepia',
    slots: [
      { kind: 'map', left: -0.1, width: 0.75, top: -0.1, height: 1.2, scale: 1.8, rotate: -6 },
      {
        kind: 'map',
        left: 0.35,
        width: 0.75,
        top: -0.1,
        height: 1.2,
        scale: 1.05,
        rotate: -2,
        fade: FROM_LEFT,
      },
    ],
  },
  {
    id: 'portrait-droite',
    tone: 'sepia',
    slots: [
      { kind: 'map', left: -0.1, width: 0.8, top: -0.1, height: 1.2, scale: 1.4, rotate: -4 },
      {
        kind: 'portrait',
        left: 0.38,
        width: 0.67,
        top: -0.1,
        height: 1.2,
        scale: 1.05,
        rotate: -2,
        fade: FROM_LEFT,
      },
    ],
  },
  {
    id: 'portrait-gauche',
    tone: 'sepia',
    slots: [
      { kind: 'map', left: 0.3, width: 0.8, top: -0.1, height: 1.2, scale: 1.4, rotate: 4 },
      {
        kind: 'portrait',
        left: -0.05,
        width: 0.67,
        top: -0.1,
        height: 1.2,
        scale: 1.05,
        rotate: 2,
        fade: FROM_RIGHT,
      },
    ],
  },
  {
    id: 'trois-bandes',
    tone: 'sepia',
    slots: [
      { kind: 'map', left: -0.05, width: 0.5, top: -0.1, height: 1.2, scale: 1.4, rotate: -4 },
      { kind: 'map', left: 0.55, width: 0.5, top: -0.1, height: 1.2, scale: 1.3, rotate: 3 },
      {
        kind: 'portrait',
        left: 0.22,
        width: 0.56,
        top: -0.1,
        height: 1.2,
        scale: 1.05,
        rotate: 0,
        fade: BOTH_SIDES,
      },
    ],
  },
]

/** A hero composed: its template, and the fragment laid in each of its slots, in their order. */
export interface HeroComposition {
  /** The template's name. */
  readonly template: string
  /** The fragments' names, one a slot. */
  readonly fragments: readonly string[]
}

/**
 * Compose a hero at random: a template that the fragments can fill, then a fragment of the kind each slot asks for,
 * none twice, and none of `avoid` when another is left. **Self-contained** — it reads nothing outside its body —
 * because the page runs it as it is, written into `index.html` at the build (`packages/atlas/bake/loadingShell.tsx`),
 * to compose the visit's first hero before the atlas's script arrives.
 * @param templates - the templates
 * @param fragments - the fragments to draw from
 * @param avoid - fragments to leave aside when the others suffice — those of the hero shown, so the next differs
 * @param random - a number in `[0, 1)` at each call — `Math.random`, or a test's
 * @returns the composition, or `null` when no template can be filled
 */
export function composeHero(
  templates: readonly {
    readonly id: string
    readonly slots: readonly { readonly kind: string }[]
  }[],
  fragments: readonly { readonly id: string; readonly kind: string }[],
  avoid: readonly string[],
  random: () => number
): HeroComposition | null {
  // A template fits when, for each kind it asks for, there are at least as many fragments of that kind as slots.
  const fits = (template: (typeof templates)[number]): boolean =>
    template.slots.every(
      (slot) =>
        template.slots.filter((other) => other.kind === slot.kind).length <=
        fragments.filter((fragment) => fragment.kind === slot.kind).length
    )
  const usable = templates.filter(fits)
  if (usable.length === 0) return null
  const template = usable[Math.floor(random() * usable.length)]
  if (template === undefined) return null
  const taken: string[] = []
  for (const slot of template.slots) {
    const free = fragments.filter(
      (fragment) => fragment.kind === slot.kind && !taken.includes(fragment.id)
    )
    const fresh = free.filter((fragment) => !avoid.includes(fragment.id))
    const pool = fresh.length > 0 ? fresh : free
    const picked = pool[Math.floor(random() * pool.length)]
    if (picked === undefined) return null
    taken.push(picked.id)
  }
  return { template: template.id, fragments: taken }
}

/**
 * The `sizes` of a slot's picture: the share of the window's width it is drawn at, its enlargement included, never past
 * the window — so the browser takes the file the slot needs, and the page's preload asks for the same. A picture —
 * a map, or a portrait cropped close (`interstitial/pool.json`) — is narrower for its height than its slot on a screen
 * wider than tall, so it covers the slot by its width.
 * @param slot - the slot
 * @returns « 75vw »
 */
export function slotSizes(slot: Pick<HeroSlot, 'width' | 'scale'>): string {
  return `${String(Math.min(100, Math.round(slot.width * slot.scale * 100)))}vw`
}

/**
 * A fade as a CSS mask.
 * @param fade - the fade
 * @returns « linear-gradient(90deg, rgb(0 0 0 / 0) 0%, rgb(0 0 0 / 1) 40%) »
 */
export function fadeMask(fade: HeroFade): string {
  const stops = fade.stops.map(
    ([opacity, at]) => `rgb(0 0 0 / ${String(opacity)}) ${String(Math.round(at * 1000) / 10)}%`
  )
  return `linear-gradient(${String(fade.angle)}deg, ${stops.join(', ')})`
}

/** What the page leaves the atlas (`packages/atlas/bake/loadingShell.tsx`): every picture, and the hero it composed. */
export interface LoadingPage {
  /** Every picture the screen may show. */
  readonly pictures: readonly InterstitialPicture[]
  /** The visit's first hero, its fragments already asked for; `null` when the page could not compose one. */
  readonly first: HeroComposition | null
}

const loadingPageSchema = z.strictObject({
  pictures: interstitialPicturesSchema,
  first: z.nullable(
    z.strictObject({
      template: z.string().check(z.minLength(1)),
      fragments: z.array(z.string().check(z.minLength(1))).check(z.minLength(1)),
    })
  ),
})

/**
 * The template of a composition.
 * @param composition - the composition
 * @param templates - the templates it was composed from
 * @returns its template
 * @throws {Error} when none has its name — a composition made from other templates than the screen's
 */
export function heroTemplateOf(
  composition: HeroComposition,
  templates: readonly HeroTemplate[]
): HeroTemplate {
  const template = templates.find((each) => each.id === composition.template)
  if (template === undefined)
    throw new Error(`no hero template is named « ${composition.template} »`)
  return template
}

/**
 * Check that a composition can be laid: its template is the screen's, and each of its slots holds a picture of the pool
 * of the kind the slot asks for.
 * @param composition - the composition
 * @param pictures - the pool
 * @throws {Error} when it cannot be laid
 */
function checkComposition(
  composition: HeroComposition,
  pictures: readonly InterstitialPicture[]
): void {
  const template = heroTemplateOf(composition, HERO_TEMPLATES)
  if (template.slots.length !== composition.fragments.length)
    throw new Error(
      `the hero « ${composition.template} » has ${String(template.slots.length)} places and ${String(composition.fragments.length)} fragments`
    )
  template.slots.forEach((slot, at) => {
    const id = composition.fragments[at]
    const picture = pictures.find((each) => each.id === id)
    if (picture?.kind !== slot.kind)
      throw new Error(`the hero « ${composition.template} » has no ${slot.kind} « ${String(id)} »`)
  })
}

/**
 * Read what the page left the atlas. **A first hero that cannot be laid is refused with the rest** — the page and the
 * atlas are built together, so it is a defect, not a case to work around.
 * @param json - the page's element, parsed
 * @returns the pictures and the first hero
 * @throws {z.core.$ZodError} when it is not what the page writes
 * @throws {Error} when its first hero cannot be laid with its pictures
 */
export function readLoadingPage(json: unknown): LoadingPage {
  const page = loadingPageSchema.parse(json) as LoadingPage
  if (page.first !== null) checkComposition(page.first, page.pictures)
  return page
}
