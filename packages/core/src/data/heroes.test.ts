import { describe, expect, it } from 'vitest'

import {
  HERO_TEMPLATES,
  composeHero,
  fadeMask,
  heroTemplateOf,
  readLoadingPage,
  slotSizes,
} from './heroes'

/** A fragment as a hero draws it: its name and what it is. */
interface Fragment {
  readonly id: string
  readonly kind: 'map' | 'portrait'
}

/** Four views of the map and three portraits. */
const FRAGMENTS: readonly Fragment[] = [
  { id: 'loin', kind: 'map' },
  { id: 'sud', kind: 'map' },
  { id: 'est', kind: 'map' },
  { id: 'nord', kind: 'map' },
  { id: 'henri', kind: 'portrait' },
  { id: 'cesar', kind: 'portrait' },
  { id: 'victoria', kind: 'portrait' },
]

/**
 * A fixed sequence standing in for `Math.random`.
 * @param values - the numbers it gives, in turn, then 0
 * @returns the generator
 */
function sequence(...values: number[]): () => number {
  return () => values.shift() ?? 0
}

/**
 * The kind of each fragment of a composition.
 * @param fragments - the fragments' names
 * @returns their kinds
 */
function kindsOf(fragments: readonly string[]): string[] {
  return fragments.map((id) => FRAGMENTS.find((fragment) => fragment.id === id)?.kind ?? '?')
}

describe('composeHero', () => {
  describe('happy path', () => {
    it('lays a fragment of the kind each slot of the drawn template asks for, none twice', () => {
      const hero = composeHero(HERO_TEMPLATES, FRAGMENTS, [], sequence(0.99, 0, 0, 0))
      expect(hero?.template).toBe('trois-bandes')
      expect(kindsOf(hero?.fragments ?? [])).toEqual(['map', 'map', 'portrait'])
      expect(new Set(hero?.fragments).size).toBe(3)
    })
  })

  describe('variants', () => {
    it('draws each template by the numbers it is given', () => {
      const drawn = [0, 0.3, 0.6, 0.9].map(
        (at) => composeHero(HERO_TEMPLATES, FRAGMENTS, [], sequence(at))?.template
      )
      expect(drawn).toEqual(['diagonale', 'portrait-droite', 'portrait-gauche', 'trois-bandes'])
    })

    it('leaves aside the fragments it is told to avoid while others suffice, so the next hero differs', () => {
      const hero = composeHero(HERO_TEMPLATES, FRAGMENTS, ['loin', 'sud', 'henri'], sequence(0.3))
      expect(hero?.fragments).not.toContain('loin')
      expect(hero?.fragments).not.toContain('henri')
    })
  })

  describe('managed errors', () => {
    it('takes an avoided fragment rather than leave a slot empty', () => {
      const two: readonly Fragment[] = [
        { id: 'loin', kind: 'map' },
        { id: 'sud', kind: 'map' },
      ]
      const hero = composeHero(HERO_TEMPLATES, two, ['loin', 'sud'], sequence(0))
      expect(hero).toEqual({ template: 'diagonale', fragments: ['loin', 'sud'] })
    })

    it('composes nothing when no template can be filled', () => {
      expect(composeHero(HERO_TEMPLATES, [{ id: 'loin', kind: 'map' }], [], Math.random)).toBeNull()
    })
  })

  // L4: N/A — it reads typed lists and calls nothing but `random`.

  describe('edge cases', () => {
    it('keeps to the templates maps alone can fill when there is no portrait', () => {
      const maps = FRAGMENTS.filter((fragment) => fragment.kind === 'map')
      for (const at of [0, 0.5, 0.99])
        expect(composeHero(HERO_TEMPLATES, maps, [], sequence(at))?.template).toBe('diagonale')
    })
  })
})

describe('HERO_TEMPLATES', () => {
  it('never lays two portraits in one hero (H2)', () => {
    for (const template of HERO_TEMPLATES)
      expect(template.slots.filter((slot) => slot.kind === 'portrait').length).toBeLessThanOrEqual(
        1
      )
  })

  it('lays every portrait as a map is laid, fading from a clear edge into what lies under it — never a medallion', () => {
    const portraits = HERO_TEMPLATES.flatMap((template) =>
      template.slots.filter((slot) => slot.kind === 'portrait')
    )
    expect(portraits.length).toBeGreaterThan(0)
    for (const slot of portraits) {
      expect(slot.width).toBeGreaterThanOrEqual(0.5)
      expect(slot.fade?.stops[0]).toEqual([0, 0])
    }
  })

  it('names each template once', () => {
    expect(new Set(HERO_TEMPLATES.map((template) => template.id)).size).toBe(HERO_TEMPLATES.length)
  })
})

describe('heroTemplateOf', () => {
  it('finds the template a composition names', () => {
    expect(
      heroTemplateOf({ template: 'trois-bandes', fragments: [] }, HERO_TEMPLATES).slots
    ).toHaveLength(3)
  })

  it('refuses a composition of a template it is not given', () => {
    expect(() => heroTemplateOf({ template: 'mosaique', fragments: [] }, HERO_TEMPLATES)).toThrow(
      'mosaique'
    )
  })
})

describe('fadeMask', () => {
  it('writes a fade as the CSS gradient that masks it', () => {
    expect(
      fadeMask({
        angle: 90,
        stops: [
          [0, 0],
          [1, 0.4],
        ],
      })
    ).toBe('linear-gradient(90deg, rgb(0 0 0 / 0) 0%, rgb(0 0 0 / 1) 40%)')
  })
})

describe('slotSizes', () => {
  it('asks for the share of the window a slot draws its picture at, never past the window', () => {
    expect(slotSizes({ width: 0.42, scale: 1 })).toBe('42vw')
    expect(slotSizes({ width: 0.75, scale: 1.8 })).toBe('100vw')
  })
})

describe('readLoadingPage', () => {
  /** A picture as the page holds it. */
  const PICTURE = {
    id: 'loin',
    kind: 'map',
    avif: 'loin-800.avif 800w',
    webp: 'loin-800.webp 800w',
    src: 'loin-800.webp',
    position: '35% 55%',
  }

  describe('happy path', () => {
    it('reads the pool and the first hero the page composed', () => {
      const page = readLoadingPage({
        pictures: [PICTURE],
        first: { template: 'diagonale', fragments: ['loin', 'loin'] },
      })
      expect(page.first?.template).toBe('diagonale')
      expect(page.pictures).toHaveLength(1)
    })
  })

  describe('variants', () => {
    it('reads a portrait with its credit', () => {
      const portrait = { ...PICTURE, id: 'durer', kind: 'portrait', credit: 'Albrecht Dürer' }
      expect(readLoadingPage({ pictures: [portrait], first: null }).pictures).toEqual([portrait])
    })

    it('reads a page that could not compose a first hero', () => {
      expect(readLoadingPage({ pictures: [PICTURE], first: null }).first).toBeNull()
    })
  })

  describe('managed errors', () => {
    it.each([
      ['a hero with no fragment', { pictures: [PICTURE], first: { template: 'x', fragments: [] } }],
      ['the pool alone, as ATLAS-523 wrote it', [PICTURE]],
      ['a picture with no kind', { pictures: [{ ...PICTURE, kind: undefined }], first: null }],
      ['a picture missing a field', { pictures: [{ id: 'loin' }], first: null }],
      ['a picture with an empty srcset', { pictures: [{ ...PICTURE, avif: '' }], first: null }],
      [
        'a picture with a field the page does not write',
        { pictures: [{ ...PICTURE, alt: 'x' }], first: null },
      ],
      [
        'a hero of a template the screen does not have',
        { pictures: [PICTURE], first: { template: 'mosaique', fragments: ['loin', 'loin'] } },
      ],
      [
        'a hero with fewer fragments than its template has places',
        { pictures: [PICTURE], first: { template: 'diagonale', fragments: ['loin'] } },
      ],
      [
        'a hero naming a picture the pool lacks',
        { pictures: [PICTURE], first: { template: 'diagonale', fragments: ['loin', 'sud'] } },
      ],
      [
        'a hero with a map where its template asks for a portrait',
        {
          pictures: [PICTURE],
          first: { template: 'portrait-droite', fragments: ['loin', 'loin'] },
        },
      ],
    ])('refuses %s', (_, json) => {
      expect(() => readLoadingPage(json)).toThrow()
    })
  })

  describe('unmanaged errors', () => {
    it('refuses what is not a page at all', () => {
      expect(() => readLoadingPage(null)).toThrow()
    })
  })

  describe('edge cases', () => {
    it('reads an empty pool', () => {
      expect(readLoadingPage({ pictures: [], first: null }).pictures).toEqual([])
    })
  })
})
