import { describe, expect, it } from 'vitest'

import {
  READY_YEAR_VERSION,
  encodeReadyYear,
  readReadyYear,
  readyYearPath,
  readyYearStamp,
} from './readyYear'

import type { ReadyYear, ReadyYearInputs } from './readyYear'
import type { SettledYear } from './settleYear'
import type { TribePatch } from './tribePatches'

// ATLAS-638: a year settled and its tribes measured by the build, read by the page instead of computed.

/** A settled year of two regions: one border between them, one frontier, one tribe, one hatch. */
const SETTLED: SettledYear = {
  tints: [{ r: 1, g: 2, b: 3 }, null],
  tintLevels: [
    [{ r: 9, g: 9, b: 9 }, null],
    [{ r: 1, g: 2, b: 3 }, null],
  ],
  homageDepth: 1,
  borders: {
    between: [
      {
        pair: [0, 1],
        lines: [
          {
            points: [
              { u: 0.1, v: 0.2 },
              { u: 0.3, v: 0.4 },
            ],
          },
        ],
      },
    ],
    frontier: [
      {
        points: [
          { u: 0.5, v: 0.5 },
          { u: 0.6, v: 0.5 },
        ],
      },
    ],
  } as unknown as SettledYear['borders'],
  patterns: new Map([['0:1', 'dashed']]),
  levels: new Map([['0:1', 1]]),
  inks: new Map([
    [
      '0:1',
      { color: '#aa2200', weight: 2, opacity: 0.4, closeUpOnly: true, closePattern: 'dashed' },
    ],
  ]),
  tribes: [
    {
      territory: 't',
      colour: '#102030',
      rings: [
        [
          { u: 0, v: 0 },
          { u: 1, v: 0 },
          { u: 1, v: 1 },
        ],
      ],
      style: 'margin',
    },
  ],
  bandDepths: [0, 1],
  hatches: [],
  hatchRefusals: [{ a: 'x', b: null, reason: 'why' }],
  overlapsFrom: 'build',
}

/** Two tribes: one of three vertices, outlined, two triangles sharing two of them, and one of none. */
const TRIBES: TribePatch[] = [
  {
    tint: { r: 16, g: 32, b: 48 },
    vertices: new Float32Array([0, 0, 0.5, 0, 0.5, 0.5]),
    indices: new Uint32Array([0, 1, 2, 2, 1, 0]),
    distances: new Float32Array([-3.5, 0, 12.25]),
    claimed: new Float32Array([40, 40, -1]),
    land: new Float32Array([1, 0, 1]),
    style: 'outlined',
    shownFrom: 1,
    shownUntil: 2,
  },
  {
    tint: { r: 0, g: 0, b: 0 },
    vertices: new Float32Array(0),
    indices: new Uint32Array(0),
    distances: new Float32Array(0),
    claimed: new Float32Array(0),
    land: new Float32Array(0),
    style: 'band',
    shownFrom: 0,
    shownUntil: null,
  },
]

/** The year as the build writes it. */
const YEAR: ReadyYear = { stamp: 'a.b.12', settled: SETTLED, tribes: TRIBES }

/** What a stamp is made of. */
const INPUTS: ReadyYearInputs = {
  key: 'k',
  palette: ['#111111', '#222222'],
  grid: { segX: 8, segY: 6 },
  tribes: { reachKm: 60, claimReachKm: 40, spill: true },
}

/**
 * The file written then read back, as the page reads it.
 * @param year - the year
 * @returns it, read
 */
function writtenThenRead(year: ReadyYear = YEAR): ReadyYear {
  return readReadyYear(encodeReadyYear(year).slice().buffer, 'year.ready.bin')
}

/**
 * What reading some bytes says.
 * @param bytes - the bytes
 * @returns `read`, or the refusal without the file's name
 */
function refusal(bytes: Uint8Array): string {
  try {
    readReadyYear(bytes.slice().buffer, 'f')
    return 'read'
  } catch (error: unknown) {
    return (error as Error).message.replace(/^f is not a year prepared by the build: /, '')
  }
}

describe('a year prepared by the build', () => {
  describe('happy path', () => {
    it('reads the settled year as it was written, its two maps rebuilt', () => {
      expect(writtenThenRead().settled).toEqual(SETTLED)
    })

    it('reads each tribe as it was written: its tint, its style and its four runs', () => {
      expect(writtenThenRead().tribes).toEqual(TRIBES)
    })

    it('keeps the stamp it was written under', () => {
      expect(writtenThenRead().stamp).toBe('a.b.12')
    })

    it('names the file in the year folder', () => {
      expect(readyYearPath('/years/', 1300)).toBe('/years/1300/year.ready.bin')
    })
  })

  describe('variants', () => {
    it('gives one stamp for the same inputs, and another when any of them changes', () => {
      const stamps = [
        INPUTS,
        { ...INPUTS },
        { ...INPUTS, key: 'other' },
        { ...INPUTS, palette: ['#111111', '#333333'] },
        { ...INPUTS, grid: { segX: 8, segY: 7 } },
        { ...INPUTS, tribes: { ...INPUTS.tribes, spill: false } },
        { ...INPUTS, tribes: { ...INPUTS.tribes, reachKm: 61 } },
      ].map(readyYearStamp)
      expect([stamps[0] === stamps[1], new Set(stamps).size]).toEqual([true, 6])
    })

    it('reads a year with no tribe', () => {
      expect(writtenThenRead({ ...YEAR, tribes: [] }).tribes).toEqual([])
    })
  })

  describe('managed errors', () => {
    // A file written before a vassal tribe was folded into its suzerain from afar (ATLAS-828) is refused, never read with
    // its tribes drawn at every level — the page computes the map instead.
    it('refuses a file of version 8, written before a tribe said the level it is drawn from', () => {
      const old = encodeReadyYear(YEAR).slice()
      old[4] = 8
      expect([READY_YEAR_VERSION, refusal(old)]).toEqual([11, 'version 8, 11 expected'])
    })

    it('refuses bytes that are not the file, another version, and a file cut short', () => {
      const bytes = encodeReadyYear(YEAR)
      const other = bytes.slice()
      other[4] = READY_YEAR_VERSION + 1
      expect([
        refusal(new Uint8Array(3)),
        refusal(new Uint8Array(32)),
        refusal(other),
        refusal(bytes.slice(0, 40)),
        refusal(bytes.slice(0, bytes.length - 2)),
        refusal(new Uint8Array([...bytes, 0])),
      ]).toEqual([
        '3 bytes',
        'not its opening bytes',
        `version ${String(READY_YEAR_VERSION + 1)}, ${String(READY_YEAR_VERSION)} expected`,
        '40 bytes, cut short',
        'a tribe runs past the end of the file',
        'bytes left after its tribes',
      ])
    })

    // Review SEC-001, 2026-12-15: an index past the tribe's vertices is refused at the reader, so the page computes.
    it('refuses a tribe whose indices name a vertex it does not hold, or are not whole triangles', () => {
      const [patch] = TRIBES
      if (patch === undefined) throw new Error('test: no tribe')
      const past = encodeReadyYear({
        ...YEAR,
        tribes: [{ ...patch, indices: Uint32Array.from([0, 1, 3]) }],
      })
      const loose = encodeReadyYear({
        ...YEAR,
        tribes: [{ ...patch, indices: Uint32Array.from([0, 1]) }],
      })
      expect([refusal(past), refusal(loose)]).toEqual([
        'tribe 0 has indices that are not triangles of its vertices',
        'tribe 0 has indices that are not triangles of its vertices',
      ])
    })

    it('refuses a settled year that is not JSON, or lacks one of its lists', () => {
      const broken = encodeReadyYear(YEAR)
      // The first byte of the settled year's JSON, after the header and the six letters of the stamp.
      broken[16 + 6] = 0x21
      const { tints: _tints, ...lacking } = SETTLED
      const short = encodeReadyYear({ ...YEAR, settled: lacking as SettledYear })
      expect([refusal(broken), refusal(short)]).toEqual([
        'its settled year is not JSON',
        'its settled year lacks one of its lists',
      ])
    })

    it('refuses to write a stamp that is not ASCII, and a tribe whose runs are not one per vertex', () => {
      const [patch] = TRIBES
      if (patch === undefined) throw new Error('test: no tribe')
      expect(
        [
          () => encodeReadyYear({ ...YEAR, stamp: 'é' }),
          () => encodeReadyYear({ ...YEAR, tribes: [{ ...patch, land: new Float32Array(2) }] }),
        ].map((write) => {
          try {
            write()
            return 'written'
          } catch (error: unknown) {
            return (error as Error).message
          }
        })
      ).toEqual([
        'ready year: « é » is not ASCII',
        "ready year: a tribe's runs are not one per vertex of its 3",
      ])
    })
  })

  // L4: N/A — nothing asynchronous, and every broken input is refused above.

  describe('edge cases', () => {
    it('reads a tribe on a buffer of its own, whatever place its runs start at in the file', () => {
      // A stamp of an odd length shifts every run off a multiple of four.
      const read = writtenThenRead({ ...YEAR, stamp: 'abc' })
      expect([
        read.tribes[0]?.distances,
        read.tribes[0]?.vertices.buffer.byteLength,
        read.tribes[0]?.indices,
      ]).toEqual([TRIBES[0]?.distances, 24, TRIBES[0]?.indices])
    })
  })
})
