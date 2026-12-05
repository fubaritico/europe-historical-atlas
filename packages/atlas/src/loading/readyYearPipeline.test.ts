import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  CLAIM_CUT_REACH_KM,
  TRIBE_FEATHER_REACH_KM,
} from '@europe-historical-atlas/core/editor/tribeFeather'
import { overlapsKey } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import { readyYearStamp } from '@europe-historical-atlas/core/pipeline/readyYear'
import { settleAuthoredYear } from '@europe-historical-atlas/core/pipeline/settleYear'

import { meshVertexGrid } from '../scene/relief/reliefMesh'
import { createDevState } from '../tunables/devState'
import { politicalPalette } from '../tunables/params'

import { MASK, asMock, build, fakeAssets } from './testing/pipelineStubs'
import { AUTHORED_YEAR, META } from './testing/yearFixtures'

import type { ReadyYearRead } from './readyYearSource'
import type { SettledYear } from '@europe-historical-atlas/core/pipeline/settleYear'

// ATLAS-638: a year the build settled is installed as it was written — the worker settles nothing — and a year
// prepared under other settings is computed as before.

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

/** A depth of homage no settling of the fixture gives: what tells the build's year from a computed one. */
const MARK = 7

/**
 * The fixture's year as the build would have settled it, marked, under a stamp.
 * @param stamp - the stamp the file carries
 * @returns the read
 */
function prepared(stamp: string): ReadyYearRead {
  const authored = AUTHORED_YEAR.authored
  if (authored === undefined) throw new Error('test: the fixture is not authored')
  const palette = politicalPalette(createDevState().political)
  const settled: SettledYear = {
    ...settleAuthoredYear(
      { year: authored.year, bbox: authored.bbox, regions: AUTHORED_YEAR.regions, palette },
      MASK
    ),
    homageDepth: MARK,
  }
  return { kind: 'file', ready: { stamp, settled, tribes: [] } }
}

/**
 * The stamp the page makes for the fixture under its defaults.
 * @returns the stamp
 */
function pageStamp(): string {
  const dev = createDevState()
  const authored = AUTHORED_YEAR.authored
  if (authored === undefined) throw new Error('test: the fixture is not authored')
  const { segX, segY } = meshVertexGrid(META, dev.relief.segments)
  return readyYearStamp({
    key: overlapsKey(authored.year),
    palette: politicalPalette(dev.political),
    grid: { segX, segY },
    tribes: {
      reachKm: TRIBE_FEATHER_REACH_KM,
      claimReachKm: CLAIM_CUT_REACH_KM,
      spill: dev.tribes.mode === 'outset',
    },
  })
}

/**
 * The fixture's year opened with what the build's file reads as.
 * @param read - the read
 * @returns the pipeline's deps, once the year is laid
 */
async function opened(read: ReadyYearRead): Promise<ReturnType<typeof build>['deps']> {
  const { deps, pipeline } = build({
    assets: fakeAssets({
      regions: { load: () => Promise.resolve(AUTHORED_YEAR) },
      readyYear: { load: () => Promise.resolve(read) },
    }),
  })
  await pipeline.start()
  return deps
}

/**
 * The depth of homage the sources hold once the fixture's year is opened.
 * @param read - what the build's file reads as
 * @returns the depth
 */
async function homageDepthAfter(read: ReadyYearRead): Promise<number> {
  return (await opened(read)).sources.homageDepth
}

/**
 * The years the reader was told have a generated map out of date, once the fixture's year is opened.
 * @param read - what the build's file reads as
 * @returns the years told
 */
async function toldStaleAfter(read: ReadyYearRead): Promise<unknown[]> {
  return asMock((await opened(read)).ui.reportStaleMap).mock.calls.map(([year]) => year as unknown)
}

describe('a year prepared by the build, in the pipeline', () => {
  describe('happy path', () => {
    it('installs the year as the build settled it when its stamp is the page’s', async () => {
      expect(await homageDepthAfter(prepared(pageStamp()))).toBe(MARK)
    })
  })

  describe('variants', () => {
    it('settles the year here when the file was made under another stamp', async () => {
      expect(await homageDepthAfter(prepared('another'))).not.toBe(MARK)
    })

    it('settles the year here when the composition reads no file', async () => {
      expect(await homageDepthAfter({ kind: 'computed' })).not.toBe(MARK)
    })
  })

  describe('managed errors', () => {
    it('settles the year here when the file is missing', async () => {
      expect(await homageDepthAfter({ kind: 'stale', why: 'missing' })).not.toBe(MARK)
    })

    // The year is laid whole here — the host hands no camera: the branch that said nothing (review ARCH-001).
    it('tells the reader the generated map is not up to date when the file is missing or unreadable', async () => {
      expect([
        await toldStaleAfter({ kind: 'stale', why: 'missing' }),
        await toldStaleAfter({ kind: 'stale', why: 'unreadable' }),
      ]).toEqual([[1100], [1100]])
    })

    it('tells the reader nothing when the file is read, made under other settings, or not asked', async () => {
      expect([
        await toldStaleAfter(prepared(pageStamp())),
        await toldStaleAfter(prepared('another')),
        await toldStaleAfter({ kind: 'computed' }),
      ]).toEqual([[], [], []])
    })
  })

  // L4: N/A — the source never rejects (`readySources.test`). L5: N/A — no boundary of its own.
})
