import { describe, expect, it } from 'vitest'

import { copyPoints, copySheet, copyTerritories, readClipboard } from './clipboard'
import { sharedBorderDocument } from './documentFixtures'

import type { PointsCopy } from './clipboard'

const EYE = { name: 'reported by eye — Duby (reference)', licence: 'fact' }

/**
 * Each piece of a copy, as whether it is closed and its points' positions.
 * @param copy - what copyPoints answered
 * @returns the pieces, or `null` when nothing was copied
 */
function pieces(copy: PointsCopy): { closed: boolean; at: [number, number][] }[] | null {
  return (
    copy.copy?.pieces.map((piece) => ({
      closed: piece.closed,
      at: piece.points.map((point) => point.at),
    })) ?? null
  )
}

/**
 * The shared-border map with France's outline left open.
 * @returns the map
 */
function franceOpen(): ReturnType<typeof sharedBorderDocument> {
  const doc = sharedBorderDocument()
  const france = doc.claims.find((claim) => claim.territory === 'fr-couronne')
  if (france !== undefined) france.open = [0]
  return doc
}

describe('clipboard', () => {
  describe('happy path', () => {
    it('copies a territory with its sheet and its ring resolved into points and sources', () => {
      const copy = copyTerritories(sharedBorderDocument(), ['fr-couronne'], '1100')

      expect(copy?.map).toBe('1100')
      expect(copy?.territories.map((each) => each.territory.name)).toEqual(['Reaume de France'])
      expect(copy?.territories[0]?.rings).toEqual([
        [
          { at: [0, 48], provenance: EYE },
          { at: [2, 48], provenance: EYE },
          { at: [2, 46], provenance: EYE },
          { at: [0, 46], provenance: EYE },
        ],
      ])
    })

    it('copies two anchors that follow one another as one piece of the territory aimed at', () => {
      const copy = copyPoints(sharedBorderDocument(), [1, 2], '1100', 'fr-couronne')

      expect(copy).toEqual({
        copy: {
          kind: 'points',
          map: '1100',
          territory: 'Reaume de France',
          pieces: [
            {
              closed: false,
              points: [
                { at: [2, 48], provenance: EYE },
                { at: [2, 46], provenance: EYE },
              ],
            },
          ],
        },
        alone: 0,
      })
    })

    // The dev, 2026-11-05: "it's the points we want" — a whole outline and a part of another, in one copy.
    it('copies the points of a whole outline and of part of another as two pieces', () => {
      const copy = copyPoints(sharedBorderDocument(), [0, 1, 2, 3, 4, 5], '1100', 'fr-couronne')

      expect(pieces(copy)).toEqual([
        {
          closed: true,
          at: [
            [0, 48],
            [2, 48],
            [2, 46],
            [0, 46],
          ],
        },
        {
          closed: false,
          at: [
            [4, 48],
            [4, 46],
          ],
        },
      ])
    })
  })

  describe('variants', () => {
    it('copies every anchor of a ring as a closed piece, from the ring’s first anchor', () => {
      expect(
        pieces(copyPoints(sharedBorderDocument(), [2, 0, 3, 1], '1100', 'fr-couronne'))
      ).toEqual([
        {
          closed: true,
          at: [
            [0, 48],
            [2, 48],
            [2, 46],
            [0, 46],
          ],
        },
      ])
    })

    it('reads back points as they were copied', () => {
      const { copy } = copyPoints(sharedBorderDocument(), [0, 1, 2, 3, 4, 5], '1100', 'fr-couronne')

      expect(readClipboard(JSON.parse(JSON.stringify(copy)))).toEqual(copy)
    })

    it('copies several territories in the order the map lists them, not the order selected', () => {
      const copy = copyTerritories(sharedBorderDocument(), ['hre', 'fr-couronne'], '1100')

      expect(copy?.territories.map((each) => each.territory.id)).toEqual(['fr-couronne', 'hre'])
    })

    it('copies a vassal with its suzerain’s name, and a sovereign with none', () => {
      const doc = sharedBorderDocument()
      const hre = doc.territories.find((territory) => territory.id === 'hre')
      if (hre !== undefined) hre.suzerain = 'fr-couronne'
      const copy = copyTerritories(doc, ['fr-couronne', 'hre'], '1100')

      expect(copy?.territories.map((each) => each.suzerainName)).toEqual([null, 'Reaume de France'])
    })

    it('copies a territory with no ground with no ring', () => {
      const doc = sharedBorderDocument()
      doc.claims = doc.claims.filter((claim) => claim.territory !== 'hre')

      expect(copyTerritories(doc, ['hre'], '1100')?.territories[0]?.rings).toEqual([])
    })

    it('copies a territory’s open outline marked open', () => {
      expect(copyTerritories(franceOpen(), ['fr-couronne'], '1100')?.territories[0]?.open).toEqual([
        0,
      ])
    })

    it('names a shared piece after the territory aimed at, read first', () => {
      const copy = copyPoints(sharedBorderDocument(), [1, 2], '1100', 'hre')

      expect(copy.copy?.territory).toBe('Sacrum Imperium')
    })

    it('orders a piece as its ring runs, whatever order the anchors were selected in', () => {
      expect(pieces(copyPoints(sharedBorderDocument(), [2, 1], '1100', 'fr-couronne'))).toEqual([
        {
          closed: false,
          at: [
            [2, 48],
            [2, 46],
          ],
        },
      ])
    })

    it('copies a piece that runs across a closed ring’s first anchor from where it starts', () => {
      expect(pieces(copyPoints(sharedBorderDocument(), [0, 3], '1100', 'fr-couronne'))).toEqual([
        {
          closed: false,
          at: [
            [0, 46],
            [0, 48],
          ],
        },
      ])
    })

    it('never runs a piece across an open outline’s two ends: they are not joined', () => {
      const copy = copyPoints(franceOpen(), [0, 3], '1100', 'fr-couronne')

      expect(copy).toEqual({ copy: null, alone: 2 })
    })

    it('copies every point of an open outline as one piece that is not closed', () => {
      expect(pieces(copyPoints(franceOpen(), [0, 1, 2, 3], '1100', 'fr-couronne'))).toEqual([
        {
          closed: false,
          at: [
            [0, 48],
            [2, 48],
            [2, 46],
            [0, 46],
          ],
        },
      ])
    })

    it('finds the piece on another territory’s ring when none is aimed at', () => {
      expect(copyPoints(sharedBorderDocument(), [4, 5], '1100', null).copy?.territory).toBe(
        'Sacrum Imperium'
      )
    })

    it('copies a run on a ring that passes twice over one anchor, the anchor going to the first piece', () => {
      const doc = sharedBorderDocument()
      const france = doc.claims.find((claim) => claim.territory === 'fr-couronne')
      if (france !== undefined) france.rings = [[0, 1, 2, 1, 3]]

      expect(pieces(copyPoints(doc, [0, 1], '1100', 'fr-couronne'))).toEqual([
        {
          closed: false,
          at: [
            [0, 48],
            [2, 48],
          ],
        },
      ])
    })
  })

  describe('managed errors', () => {
    it('copies nothing when no id names a territory of the map', () => {
      expect(copyTerritories(sharedBorderDocument(), ['nowhere'], '1100')).toBeNull()
    })

    it('copies nothing from one point, and counts it alone', () => {
      expect(copyPoints(sharedBorderDocument(), [1], '1100', 'fr-couronne')).toEqual({
        copy: null,
        alone: 1,
      })
    })

    it('leaves out points with no selected neighbour on any outline, and counts them', () => {
      expect(copyPoints(sharedBorderDocument(), [0, 2], '1100', 'fr-couronne')).toEqual({
        copy: null,
        alone: 2,
      })
    })

    it('copies the pieces and counts the point left alone beside them', () => {
      const copy = copyPoints(sharedBorderDocument(), [1, 2, 5], '1100', 'fr-couronne')

      expect(copy.copy?.pieces).toHaveLength(1)
      expect(copy.alone).toBe(1)
    })

    it('reads back nothing from a closed piece of two points, which encloses nothing', () => {
      const bad = {
        kind: 'points',
        map: '1100',
        territory: 'x',
        pieces: [
          {
            closed: true,
            points: [
              { at: [0, 0], provenance: EYE },
              { at: [1, 1], provenance: EYE },
            ],
          },
        ],
      }

      expect(readClipboard(bad)).toBeNull()
    })

    it('reads back an open piece of two points, a line', () => {
      const line = {
        kind: 'points',
        map: '1100',
        territory: 'x',
        pieces: [
          {
            closed: false,
            points: [
              { at: [0, 0], provenance: EYE },
              { at: [1, 1], provenance: EYE },
            ],
          },
        ],
      }

      expect(readClipboard(line)).toEqual(line)
    })

    it('reads back nothing from a value that is not a clipboard', () => {
      expect(readClipboard({ kind: 'stretch', map: '1100', territory: 'x', points: [] })).toBeNull()
    })

    it('reads back nothing from a territory holding a closed ring of two points, which encloses nothing', () => {
      const copy = copyTerritories(sharedBorderDocument(), ['fr-couronne'], '1100')
      copy?.territories[0]?.rings[0]?.splice(2)

      expect(readClipboard(JSON.parse(JSON.stringify(copy)))).toBeNull()
    })

    it('reads back a territory holding an open outline of two points', () => {
      const copy = copyTerritories(franceOpen(), ['fr-couronne'], '1100')
      copy?.territories[0]?.rings[0]?.splice(2)

      expect(readClipboard(JSON.parse(JSON.stringify(copy)))).toEqual(copy)
    })

    // Review SEC-001, 2026-11-05: the open positions read back as strictly as the year file's.
    it('reads back nothing from a territory whose open positions name no ring, or repeat', () => {
      const past = copyTerritories(franceOpen(), ['fr-couronne'], '1100')
      const twice = copyTerritories(franceOpen(), ['fr-couronne'], '1100')
      if (past?.territories[0] !== undefined) past.territories[0].open = [3]
      if (twice?.territories[0] !== undefined) twice.territories[0].open = [0, 0]

      expect(readClipboard(JSON.parse(JSON.stringify(past)))).toBeNull()
      expect(readClipboard(JSON.parse(JSON.stringify(twice)))).toBeNull()
    })

    it('reads back nothing from a vassal copied without its suzerain’s name', () => {
      const doc = sharedBorderDocument()
      const hre = doc.territories.find((territory) => territory.id === 'hre')
      if (hre !== undefined) hre.suzerain = 'fr-couronne'
      const copy = copyTerritories(doc, ['hre'], '1100')
      if (copy?.territories[0] !== undefined) copy.territories[0].suzerainName = null

      expect(readClipboard(JSON.parse(JSON.stringify(copy)))).toBeNull()
    })

    it('reads back nothing from a point that is not finite', () => {
      const bad = {
        kind: 'points',
        map: '1100',
        territory: 'x',
        pieces: [
          {
            closed: false,
            points: [
              { at: [Infinity, 0], provenance: EYE },
              { at: [1, 1], provenance: EYE },
            ],
          },
        ],
      }

      expect(readClipboard(bad)).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('throws rather than name a piece after a territory the registry does not hold', () => {
      const doc = sharedBorderDocument()
      doc.territories = doc.territories.filter((territory) => territory.id !== 'hre')

      expect(() => copyPoints(doc, [4, 5], '1100', null)).toThrow(/names no territory/)
    })

    it('throws rather than copy a vassal whose suzerain the registry does not hold', () => {
      const doc = sharedBorderDocument()
      const hre = doc.territories.find((territory) => territory.id === 'hre')
      if (hre !== undefined) hre.suzerain = 'nowhere'

      expect(() => copyTerritories(doc, ['hre'], '1100')).toThrow(/"nowhere" names no territory/)
    })

    it('throws rather than copy a point whose source the map does not declare', () => {
      const doc = sharedBorderDocument()
      doc.anchorSource[1] = 9

      expect(() => copyTerritories(doc, ['fr-couronne'], '1100')).toThrow(
        /anchor 1 cannot be copied/
      )
    })
  })

  // The dev, 2026-11-05: ‹shift+cmd+C› copies a territory's sheet alone, its outline left behind.
  describe('a sheet alone', () => {
    it('copies a territory’s sheet without its outline, its suzerain by name', () => {
      const doc = sharedBorderDocument()
      const hre = doc.territories.find((territory) => territory.id === 'hre')
      if (hre !== undefined) hre.suzerain = 'fr-couronne'
      const copy = copySheet(doc, 'hre', '1100')

      expect(copy).toEqual({
        kind: 'sheet',
        map: '1100',
        territory: hre,
        suzerainName: 'Reaume de France',
      })
      expect(readClipboard(JSON.parse(JSON.stringify(copy)))).toEqual(copy)
    })

    it('copies nothing for a territory the map does not hold', () => {
      expect(copySheet(sharedBorderDocument(), 'nowhere', '1100')).toBeNull()
    })

    it('reads back nothing from a vassal’s sheet copied without its suzerain’s name', () => {
      const copy = copySheet(sharedBorderDocument(), 'hre', '1100')
      const bad = { ...copy, territory: { ...copy?.territory, suzerain: 'fr-couronne' } }

      expect(readClipboard(JSON.parse(JSON.stringify(bad)))).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('copies the sheet, so changing the copy leaves the map’s territory as it was', () => {
      const doc = sharedBorderDocument()
      const copy = copyTerritories(doc, ['fr-couronne'], '1100')
      if (copy?.territories[0] !== undefined) copy.territories[0].territory.name = 'changed'

      expect(doc.territories[0]?.name).toBe('Reaume de France')
    })

    it('reads back exactly what was copied, through the text the tab keeps', () => {
      const copy = copyTerritories(sharedBorderDocument(), ['fr-couronne', 'hre'], '1100')

      expect(readClipboard(JSON.parse(JSON.stringify(copy)))).toEqual(copy)
    })
  })
})
