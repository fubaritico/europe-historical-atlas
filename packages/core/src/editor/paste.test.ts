import { describe, expect, it } from 'vitest'

import { MAX_HOMAGE_DEPTH } from '../data/paintOrder'
import { cloneYearDocument, createYearDocument } from '../data/yearDocument'

import { copyTerritories, readClipboard } from './clipboard'
import {
  AQUITAINE_IDENTITY,
  ringOf,
  sharedAnchorsBetween,
  sharedBorderDocument,
} from './documentFixtures'
import { isTerritoryPasteRefusal, pasteTerritory } from './paste'
import { PASTE_WELD_KM } from './pasteWeld'

import type { CopiedTerritory } from './clipboard'
import type { YearDocument } from '../data/yearDocument'
import type { YearTerritory } from '../data/yearFormat'

// s22-copy-paste.md, « # 1 — a whole territory ».

const EYE = { name: 'reported by eye — Duby (reference)', licence: 'fact' }
const COAST = { name: 'Natural Earth 10m land minus lakes', licence: 'public domain' }
/** The application's weld distance: the fixtures' points lie degrees apart, beyond it. */
const KM = PASTE_WELD_KM

/**
 * France copied from the fixture map.
 * @returns the copied territory
 */
function copiedFrance(): CopiedTerritory {
  const copy = copyTerritories(sharedBorderDocument(), ['fr-couronne'], '1100')?.territories[0]
  if (copy === undefined) throw new Error('fixture: France was not copied')
  return copy
}

/**
 * A copied territory with one square ring, its sheet changed by `sheet`.
 * @param sheet - the fields that differ from Aquitaine's identity
 * @param suzerainName - the name of its suzerain in the source map
 * @returns the copied territory
 */
function copiedSquare(sheet: Partial<YearTerritory>, suzerainName: string | null): CopiedTerritory {
  return {
    territory: { ...AQUITAINE_IDENTITY, ...sheet },
    suzerainName,
    rings: [
      [
        { at: [10, 40], provenance: COAST },
        { at: [11, 40], provenance: COAST },
        { at: [11, 39], provenance: EYE },
      ],
    ],
  }
}

/**
 * A map holding one chain of homage `MAX_HOMAGE_DEPTH` deep, its last link `link-<depth>`.
 * @returns the map
 */
function deepChain(): YearDocument {
  const doc = createYearDocument(1100)
  for (let depth = 0; depth <= MAX_HOMAGE_DEPTH; depth += 1) {
    doc.territories.push({
      ...AQUITAINE_IDENTITY,
      id: `link-${String(depth)}`,
      name: `Link ${String(depth)}`,
      suzerain: depth === 0 ? null : `link-${String(depth - 1)}`,
    })
  }
  return doc
}

describe('pasteTerritory', () => {
  describe('happy path', () => {
    it('pastes a territory into a map started empty, its sheet as copied and its ring in place', () => {
      const doc = createYearDocument(1200)
      const result = pasteTerritory(doc, copiedFrance(), KM)

      expect(result).toEqual({ id: 'fr-couronne', points: 4, welded: 0, sovereignWithout: null })
      expect(doc.territories).toEqual([copiedFrance().territory])
      expect(ringOf(doc, 'fr-couronne')).toEqual([
        [0, 48],
        [2, 48],
        [2, 46],
        [0, 46],
      ])
    })

    it('puts the pasted territory at the end of the list, so at the top of {Territories}', () => {
      const doc = sharedBorderDocument()
      pasteTerritory(doc, copiedSquare({}, 'Reaume de France'), KM)

      expect(doc.territories.map((territory) => territory.id)).toEqual([
        'fr-couronne',
        'hre',
        'aquitaine',
      ])
    })

    it('welds the pasted outline onto its neighbour: they share the points they meet on, and it says how many', () => {
      const doc = sharedBorderDocument()
      const copy = copiedSquare({ suzerain: null }, null)
      copy.rings = [
        [
          { at: [4.01, 48], provenance: EYE },
          { at: [6, 48], provenance: EYE },
          { at: [6, 46], provenance: EYE },
          { at: [4.01, 46], provenance: EYE },
        ],
      ]
      const result = pasteTerritory(doc, copy, KM)

      expect(result).toMatchObject({ points: 4, welded: 2 })
      expect(sharedAnchorsBetween(doc, 'aquitaine', 'hre')).toEqual([4, 5])
    })
  })

  describe('variants', () => {
    it('declares in the target map a source it did not have, and records each point under its own', () => {
      const doc = createYearDocument(1200, [{ id: 0, name: 'Cliopatria', licence: 'CC BY 4.0' }])
      pasteTerritory(doc, copiedSquare({ suzerain: null }, null), KM)

      expect(doc.sources.map((source) => source.name)).toEqual(['Cliopatria', COAST.name, EYE.name])
      expect(doc.anchorSource).toEqual([1, 1, 2])
    })

    it('records a point under the target map’s own declaration of its source, declaring nothing twice', () => {
      const doc = sharedBorderDocument()
      pasteTerritory(
        doc,
        copiedSquare({ suzerain: null, name: 'Gascogne', id: 'gascogne' }, null),
        KM
      )

      expect(doc.sources).toHaveLength(2)
      expect(doc.anchorSource.slice(-1)).toEqual([0])
    })

    it('gives the pasted territory the first free id when its own is another territory’s of the map', () => {
      const doc = sharedBorderDocument()
      doc.territories.push({ ...AQUITAINE_IDENTITY, id: 'fr-couronne-2', name: 'Another' })
      const result = pasteTerritory(
        doc,
        copiedSquare({ id: 'fr-couronne', suzerain: null }, null),
        KM
      )

      expect(result).toMatchObject({ id: 'fr-couronne-3' })
      expect(doc.claims.at(-1)?.territory).toBe('fr-couronne-3')
    })

    it('keeps the suzerain when the target map holds it, as a vassal of that territory', () => {
      const doc = sharedBorderDocument()
      const result = pasteTerritory(doc, copiedSquare({}, 'Reaume de France'), KM)

      expect(result).toMatchObject({ sovereignWithout: null })
      expect(doc.territories.at(-1)?.suzerain).toBe('fr-couronne')
    })

    it('pastes as sovereign a territory whose suzerain the target map does not hold, and names that suzerain', () => {
      const doc = createYearDocument(1200)
      const result = pasteTerritory(doc, copiedSquare({}, 'Reaume de France'), KM)

      expect(result).toMatchObject({ sovereignWithout: 'Reaume de France' })
      expect(doc.territories[0]?.suzerain).toBeNull()
    })

    it('finds the suzerain by its name when the target map holds it under another id', () => {
      const doc = sharedBorderDocument()
      const result = pasteTerritory(
        doc,
        copiedSquare({ suzerain: 'kingdom-of-france' }, 'Reaume de France'),
        KM
      )

      expect(result).toMatchObject({ sovereignWithout: null })
      expect(doc.territories.at(-1)?.suzerain).toBe('fr-couronne')
    })

    it('pastes as sovereign a vassal whose suzerain’s id is another territory’s of the target map', () => {
      const doc = sharedBorderDocument()
      const result = pasteTerritory(doc, copiedSquare({ suzerain: 'hre' }, 'Holy Roman Empire'), KM)

      expect(result).toMatchObject({ sovereignWithout: 'Holy Roman Empire' })
      expect(doc.territories.at(-1)?.suzerain).toBeNull()
    })

    it('keeps a tribe’s rank and dates a year leaves out, as copied, saying nothing about them', () => {
      const doc = createYearDocument(1100)
      pasteTerritory(
        doc,
        copiedSquare({ rank: 'tribe', existsFrom: 1120, suzerain: null }, null),
        KM
      )

      expect(doc.territories[0]).toMatchObject({ rank: 'tribe', existsFrom: 1120 })
    })

    it('pastes every ring of a territory held in several pieces', () => {
      const doc = createYearDocument(1200)
      const copy = copiedSquare({ suzerain: null }, null)
      copy.rings.push([
        { at: [20, 40], provenance: EYE },
        { at: [21, 40], provenance: EYE },
        { at: [21, 39], provenance: EYE },
      ])
      const result = pasteTerritory(doc, copy, KM)

      expect(result).toMatchObject({ points: 6 })
      expect(doc.claims[0]?.rings).toEqual([
        [0, 1, 2],
        [3, 4, 5],
      ])
    })

    it('pastes a territory with no ground as a sheet alone', () => {
      const doc = createYearDocument(1200)
      const result = pasteTerritory(
        doc,
        { ...copiedSquare({ suzerain: null }, null), rings: [] },
        KM
      )

      expect(result).toMatchObject({ points: 0 })
      expect(doc.territories).toHaveLength(1)
      expect(doc.claims).toEqual([])
    })
  })

  describe('managed errors', () => {
    it('refuses a territory whose name the map already holds, and writes nothing', () => {
      const doc = sharedBorderDocument()
      const before = cloneYearDocument(doc)
      const result = pasteTerritory(
        doc,
        copiedSquare({ name: 'Reaume de France' }, 'Reaume de France'),
        KM
      )

      expect(result).toEqual({ refused: 'name-taken' })
      expect(doc).toEqual(before)
    })

    it('refuses a vassal its suzerain would seat deeper than a map allows, and writes nothing', () => {
      const doc = deepChain()
      const before = cloneYearDocument(doc)
      const deepest = `Link ${String(MAX_HOMAGE_DEPTH)}`
      const result = pasteTerritory(doc, copiedSquare({ suzerain: 'elsewhere' }, deepest), KM)

      expect(result).toEqual({ refused: 'homage' })
      expect(doc).toEqual(before)
    })

    it('tells a refusal from a paste', () => {
      expect(isTerritoryPasteRefusal({ refused: 'name-taken' })).toBe(true)
      expect(
        isTerritoryPasteRefusal({ id: 'x', points: 0, welded: 0, sovereignWithout: null })
      ).toBe(false)
    })
  })

  describe('unmanaged errors', () => {
    it('throws on a ring of two points before writing anything', () => {
      const doc = createYearDocument(1200)
      const copy = copiedSquare({ suzerain: null }, null)
      copy.rings[0]?.pop()

      expect(() => pasteTerritory(doc, copy, KM)).toThrow(/a ring under its floor of points/)
      expect(doc.territories).toEqual([])
    })

    it('throws on a vassal copied without its suzerain’s name before writing anything', () => {
      const doc = createYearDocument(1200)

      expect(() => pasteTerritory(doc, copiedSquare({}, null), KM)).toThrow(/without its name/)
      expect(doc.territories).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('refuses the second paste of one territory, its name being in the map since the first', () => {
      const doc = createYearDocument(1200)
      pasteTerritory(doc, copiedFrance(), KM)

      expect(pasteTerritory(doc, copiedFrance(), KM)).toEqual({ refused: 'name-taken' })
    })

    it('pastes a name written otherwise as another territory', () => {
      const doc = sharedBorderDocument()
      const result = pasteTerritory(
        doc,
        copiedSquare({ name: 'Royaume de France', suzerain: null }, null),
        KM
      )

      expect(isTerritoryPasteRefusal(result)).toBe(false)
    })

    it('pastes what was read back through the text the tab keeps', () => {
      const copy = copyTerritories(sharedBorderDocument(), ['fr-couronne'], '1100')
      const read = readClipboard(JSON.parse(JSON.stringify(copy)))
      const doc = createYearDocument(1200)
      if (read?.kind !== 'territories' || read.territories[0] === undefined)
        throw new Error('not read back')

      expect(pasteTerritory(doc, read.territories[0], KM)).toMatchObject({
        id: 'fr-couronne',
        points: 4,
      })
    })
  })
})
