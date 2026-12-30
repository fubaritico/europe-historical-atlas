import { describe, expect, it } from 'vitest'

import { SYNC_FIELDS, syncRows, syncWrites, tiedTerritory } from './politySync'

import type { SyncField, SyncTerritory } from './politySync'
import type { YearPolity } from './yearFormat'

/** The Kingdom of France on the map of 1300, tied to its territory. */
const FRANCE: YearPolity = {
  id: 'france',
  name: 'royaume de France',
  rank: 'kingdom',
  status: null,
  suzerain: null,
  existsFrom: null,
  existsTo: null,
  colour: '#5a6e9a',
  wikidata: 'Q70972',
  territory: 1,
}

/** The same, tied to no territory. */
const FRANCE_UNTIED: YearPolity = { ...FRANCE, wikidata: null }
delete FRANCE_UNTIED.territory

/** The Duchy of Aquitaine on the same map: a vassal, no dates. */
const AQUITAINE: YearPolity = {
  id: 'aquitaine',
  name: 'Aquitaine',
  rank: 'duchy',
  status: null,
  suzerain: 'france',
  existsFrom: null,
  existsTo: null,
  colour: '#0768f0',
  wikidata: 'Q209065',
  territory: 9,
}

const MAP = [FRANCE, AQUITAINE]

/** The Duchy of Aquitaine in the CMS, its dates read in the books. */
const CMS_AQUITAINE: SyncTerritory = {
  id: 9,
  name: 'duché d’Aquitaine',
  shortName: null,
  nameEn: null,
  shortNameEn: null,
  kind: 'duchy',
  wikidata: 'Q209065',
  existsFrom: 602,
  existsTo: 1453,
  colour: null,
  suzerain: null,
  suzerainName: null,
}

/**
 * One row of the dialogue on Aquitaine.
 * @param field - the field
 * @param territory - what to change in the CMS
 * @param polities - the map's polities
 * @returns the row
 */
function row(field: SyncField, territory: Partial<SyncTerritory> = {}, polities = MAP) {
  return syncRows(AQUITAINE, polities, { ...CMS_AQUITAINE, ...territory }).find(
    (candidate) => candidate.field === field
  )
}

describe('tiedTerritory', () => {
  const OTHER = { id: 42, wikidata: null }

  it('finds the territory by its Wikidata item', () => {
    expect(tiedTerritory({ wikidata: 'Q209065' }, [OTHER, CMS_AQUITAINE])).toBe(CMS_AQUITAINE)
  })

  it('finds it by the number the polity carries when it has no item', () => {
    expect(tiedTerritory({ wikidata: null, territory: 42 }, [CMS_AQUITAINE, OTHER])).toBe(OTHER)
  })

  it('finds it by the number when the CMS does not know the item', () => {
    expect(tiedTerritory({ wikidata: 'Q1', territory: 42 }, [CMS_AQUITAINE, OTHER])).toBe(OTHER)
  })

  it('ties nothing with no identifier — a territory with no item is not the polity’s', () => {
    expect(tiedTerritory({ wikidata: null }, [OTHER, CMS_AQUITAINE])).toBeNull()
  })
})

describe('syncRows', () => {
  describe('happy path', () => {
    it('gives every field, in the dialogue’s order', () => {
      expect(syncRows(AQUITAINE, MAP, CMS_AQUITAINE).map(({ field }) => field)).toEqual(SYNC_FIELDS)
    })

    it('shows the date the books gave, to bring to the map', () => {
      expect(row('existsFrom')).toEqual({
        field: 'existsFrom',
        map: { value: null, first: null },
        cms: { value: 602, first: null },
        same: false,
      })
    })
  })

  describe('variants', () => {
    it('says two sides that agree', () => {
      expect(row('rank')).toMatchObject({ same: true })
      expect(row('wikidata')).toMatchObject({ same: true })
    })

    it('names the map’s suzerain by its territory’s number', () => {
      expect(row('suzerain')).toMatchObject({ map: { value: 1, first: null }, same: false })
      expect(row('suzerain', { suzerain: 1 })).toMatchObject({ same: true })
    })
  })

  describe('managed errors', () => {
    it('tells a sovereign from a territory the CMS knows nothing of', () => {
      const free = { ...AQUITAINE, suzerain: null }
      const rowOf = (suzerain: 'sovereign' | null) =>
        syncRows(free, MAP, { ...CMS_AQUITAINE, suzerain }).filter(
          ({ field }) => field === 'suzerain'
        )
      expect(rowOf('sovereign')).toMatchObject([{ same: true }])
      expect(rowOf(null)).toMatchObject([{ same: false }])
      expect(syncWrites(rowOf(null), { suzerain: 'map' }).cms).toEqual({ suzerain: 'sovereign' })
    })

    it('says to tie the map’s suzerain first when it has no territory', () => {
      expect(row('suzerain', {}, [FRANCE_UNTIED, AQUITAINE])).toMatchObject({
        map: { value: null, first: 'tieSuzerain' },
        // Both sides read `null`, and they do not agree: the map has a suzerain
        same: false,
      })
    })

    it('says to draw the CMS’s suzerain first when this map has not', () => {
      expect(row('suzerain', { suzerain: 5 })?.cms).toEqual({ value: 5, first: 'drawSuzerain' })
    })
  })

  // L4: N/A — pure, over values the two formats already checked

  describe('edge cases', () => {
    it('reads a blank text as no value', () => {
      expect(row('shortName', { shortName: ' ' })).toMatchObject({
        cms: { value: null },
        same: true,
      })
    })
  })
})

describe('syncWrites', () => {
  const rows = syncRows(AQUITAINE, MAP, CMS_AQUITAINE)

  describe('happy path', () => {
    it('writes each value picked on the other side', () => {
      expect(
        syncWrites(rows, { name: 'cms', existsTo: 'cms', colour: 'map', suzerain: 'map' })
      ).toEqual({
        map: { name: 'duché d’Aquitaine', existsTo: 1453 },
        cms: { colour: '#0768f0', suzerain: 1 },
      })
    })
  })

  describe('variants', () => {
    it('leaves alone a field not picked', () => {
      expect(syncWrites(rows, {})).toEqual({ map: {}, cms: {} })
    })

    it('writes nothing where the two already agree', () => {
      expect(syncWrites(rows, { rank: 'map', wikidata: 'cms' })).toEqual({ map: {}, cms: {} })
    })

    // The dev, 2026-12-23: nothing is forbidden, the dialogue corrects too
    it('replaces the suzerain the CMS gives by the map’s', () => {
      const corrected = syncRows(AQUITAINE, MAP, { ...CMS_AQUITAINE, suzerain: 5 })
      expect(syncWrites(corrected, { suzerain: 'map' }).cms).toEqual({ suzerain: 1 })
    })

    it('empties the other side when an empty value is picked', () => {
      expect(syncWrites(rows, { existsFrom: 'map' }).cms).toEqual({ existsFrom: null })
    })
  })

  describe('managed errors', () => {
    it('throws rather than empty a suzerain the other side cannot name yet', () => {
      const untied = syncRows(AQUITAINE, [FRANCE_UNTIED, AQUITAINE], CMS_AQUITAINE)
      expect(() => syncWrites(untied, { suzerain: 'map' })).toThrow('tieSuzerain')
    })
  })

  describe('edge cases', () => {
    it('writes the territory’s number on the map, never in the CMS', () => {
      const other = syncRows({ ...AQUITAINE, territory: 12 }, MAP, CMS_AQUITAINE)
      expect(syncWrites(other, { territory: 'cms' })).toEqual({ map: { territory: 9 }, cms: {} })
      expect(syncWrites(other, { territory: 'map' })).toEqual({ map: {}, cms: {} })
    })
  })
})
