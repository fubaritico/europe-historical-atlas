import { describe, expect, it } from 'vitest'

import {
  assetError,
  boundsDisagreement,
  boundsMatch,
  expectArray,
  expectBounds,
  expectInteger,
  expectLonLat,
  expectNullableString,
  expectNumber,
  expectString,
  field,
  httpError,
  isAssetError,
  isRecoverableLoadFailure,
  parseAsset,
} from './assetError'

const BOX = { west: 0, south: 0, east: 10, north: 10 }

/** Run a reader inside a parse, so a field complaint comes back as a described asset failure. */
function parsing<T>(read: () => T): () => T {
  return () => parseAsset('regions', '/x.json', read)
}

describe('assetError', () => {
  describe('happy path', () => {
    it('carries the asset, the kind, the source and what broke', () => {
      const error = assetError('heightmap', 'consistency', '/dem.bin', '3 samples, expected 9')
      expect(error.asset).toBe('heightmap')
      expect(error.failure).toBe('consistency')
      expect(error.source).toBe('/dem.bin')
      expect(error.detail).toBe('3 samples, expected 9')
      // The message is what a console shows; the fields are what the app acts on.
      expect(error.message).toContain('/dem.bin')
    })

    it('is recognisable among other failures', () => {
      expect(isAssetError(assetError('rivers', 'schema', '/r.json', 'bad'))).toBe(true)
      expect(isAssetError(new Error('offline'))).toBe(false)
      expect(isAssetError('offline')).toBe(false)
      expect(isAssetError(null)).toBe(false)
    })
  })

  describe('variants', () => {
    it('reports a schema complaint as a schema failure, naming the field', () => {
      try {
        parsing(() => expectNumber(field({ a: 'x' }, 'p')('a'), 'p.a'))()
        expect.unreachable('should have thrown')
      } catch (error: unknown) {
        expect(isAssetError(error)).toBe(true)
        if (!isAssetError(error)) return
        expect(error.failure).toBe('schema')
        expect(error.detail).toContain('p.a')
      }
    })

    it('leaves a failure that is not about a field alone', () => {
      // A parser that blows up for another reason must not be relabelled as a schema problem.
      expect(
        parsing(() => {
          throw new RangeError('out of memory')
        })
      ).toThrow(RangeError)
    })
  })

  describe('managed errors', () => {
    it('rejects a payload that is not an object at all', () => {
      expect(parsing(() => field([1, 2], 'payload'))).toThrow(/payload should be an object/)
      expect(parsing(() => field(null, 'payload'))).toThrow(/payload should be an object/)
    })

    it('rejects a number that is not finite', () => {
      expect(parsing(() => expectNumber(Number.NaN, 'p'))).toThrow(/finite number/)
      expect(parsing(() => expectNumber('3', 'p'))).toThrow(/finite number/)
    })

    it('rejects a count that is fractional or below its floor', () => {
      expect(parsing(() => expectInteger(2.5, 'p', 1))).toThrow(/whole number/)
      expect(parsing(() => expectInteger(0, 'p', 1))).toThrow(/at least 1/)
      expect(expectInteger(4, 'p', 1)).toBe(4)
    })

    it('accepts a name the dataset genuinely lacks, but not a number in its place', () => {
      expect(expectNullableString(null, 'p')).toBeNull()
      expect(expectNullableString(undefined, 'p')).toBeNull()
      expect(expectNullableString('Francia', 'p')).toBe('Francia')
      expect(parsing(() => expectNullableString(7, 'p'))).toThrow(/a string/)
    })

    it('rejects a box whose edges are the wrong way round', () => {
      // A north/south swap turns the whole map upside down and reports nothing.
      expect(parsing(() => expectBounds({ ...BOX, north: -5 }, 'b'))).toThrow(/north of south/)
      expect(parsing(() => expectBounds({ ...BOX, east: -5 }, 'b'))).toThrow(/east of west/)
      expect(expectBounds(BOX, 'b')).toEqual(BOX)
    })

    it('rejects a coordinate pair that is not two numbers', () => {
      expect(expectLonLat([2, 48], 'p')).toEqual([2, 48])
      expect(parsing(() => expectLonLat([2], 'p'))).toThrow(/pair/)
      expect(parsing(() => expectLonLat(['2', 48], 'p'))).toThrow(/p\[0\]/)
    })
  })

  describe('unmanaged errors', () => {
    it('describes what it found without printing it back whole', () => {
      // A payload can be megabytes; a message that embeds it is a message nobody can read.
      const long = 'x'.repeat(5000)
      expect(parsing(() => expectNumber(long, 'p'))).toThrow(/a long string/)
      expect(parsing(() => expectNumber({ deep: 1 }, 'p'))).toThrow(/an object/)
      expect(parsing(() => expectNumber([1, 2, 3], 'p'))).toThrow(/an array of 3/)
    })

    it('names a type it has nothing useful to print for', () => {
      expect(parsing(() => expectString(() => undefined, 'p'))).toThrow(/function/)
    })
  })

  describe('edge cases', () => {
    it('accepts an empty array where an array is expected', () => {
      expect(expectArray([], 'p')).toEqual([])
      expect(parsing(() => expectArray({}, 'p'))).toThrow(/an array/)
    })

    it('reads a missing field as undefined rather than throwing on the lookup', () => {
      expect(field({}, 'p')('nothing')).toBeUndefined()
    })
  })
})

describe('boundsMatch', () => {
  describe('happy path', () => {
    it('accepts two boxes describing the same frame', () => {
      expect(boundsMatch(BOX, { ...BOX })).toBe(true)
    })
  })

  describe('variants', () => {
    it('rejects a mask cropped to somewhere else', () => {
      // Internally valid, completely wrong: the coastline would simply land in the wrong place.
      expect(boundsMatch(BOX, { ...BOX, west: -45 })).toBe(false)
    })

    it('tolerates the rounding a JSON round trip introduces', () => {
      expect(boundsMatch(BOX, { ...BOX, north: 10 + 1e-9 })).toBe(true)
    })
  })

  // L3/L4: N/A — a pure comparison, nothing validated and nothing thrown.

  describe('edge cases', () => {
    it('takes the tolerance it is given', () => {
      expect(boundsMatch(BOX, { ...BOX, north: 10.5 }, 1)).toBe(true)
      expect(boundsMatch(BOX, { ...BOX, north: 10.5 }, 0.1)).toBe(false)
    })
  })
})

describe('boundsDisagreement', () => {
  describe('happy path', () => {
    it('returns null when the two boxes are equal', () => {
      expect(boundsDisagreement(BOX, { ...BOX }, 'landMask', 'the mask')).toBeNull()
    })
  })

  describe('variants', () => {
    it.each(['west', 'south', 'east', 'north'] as const)(
      'returns a semantic error when %s moved by one degree',
      (edge) => {
        const error = boundsDisagreement(BOX, { ...BOX, [edge]: BOX[edge] + 1 }, 'landMask', 'm')

        expect(error?.failure).toBe('semantic')
        expect(error?.asset).toBe('landMask')
      }
    )

    it('names the asset family it was handed, so a river disagreement is not blamed on the mask', () => {
      const error = boundsDisagreement(BOX, { ...BOX, west: BOX.west + 1 }, 'rivers', 'the rivers')

      expect(error?.asset).toBe('rivers')
    })
  })

  describe('managed errors', () => {
    it('names both boxes and the source in the message', () => {
      const error = boundsDisagreement(BOX, { ...BOX, east: 60 }, 'landMask', 'the mask')

      expect(error?.detail).toContain('E60')
      expect(error?.detail).toContain(`E${String(BOX.east)}`)
      expect(error?.source).toBe('the mask')
    })
  })

  describe('edge cases', () => {
    it('returns null for a 1e-9 degree difference', () => {
      expect(
        boundsDisagreement(BOX, { ...BOX, north: BOX.north + 1e-9 }, 'landMask', 'm')
      ).toBeNull()
    })
  })

  // L4: N/A — two numbers compared per edge; malformed boxes are the readers' job.
})

// ATLAS-333, the dev, 2026-11-08: a map prepared in the background is retried when its failure is recoverable.
describe('isRecoverableLoadFailure', () => {
  describe('happy path', () => {
    it('retries a server failing on its side, never a file it says is absent', () => {
      expect([
        isRecoverableLoadFailure(httpError('yearTerritories', '/years/1200/territories.json', 503)),
        isRecoverableLoadFailure(httpError('yearTerritories', '/years/1200/territories.json', 404)),
      ]).toEqual([true, false])
    })
  })

  describe('variants', () => {
    it('retries a timeout or a request asked too often', () => {
      const statuses = [408, 425, 429]
      expect(statuses.map((s) => isRecoverableLoadFailure(httpError('regions', '/x', s)))).toEqual([
        true,
        true,
        true,
      ])
    })

    it('gives up on any other status the server meant', () => {
      const statuses = [400, 403, 410]
      expect(statuses.map((s) => isRecoverableLoadFailure(httpError('regions', '/x', s)))).toEqual([
        false,
        false,
        false,
      ])
    })

    it('retries a transport failure with no answer at all', () => {
      expect(isRecoverableLoadFailure(assetError('regions', 'transport', '/x', 'network'))).toBe(
        true
      )
    })

    it('retries a fetch the network rejected, or a server that did not answer in time', () => {
      const timeout = new Error('no answer from /x within 10 s')
      timeout.name = 'TimeoutError'
      expect([
        isRecoverableLoadFailure(new TypeError('Failed to fetch')),
        isRecoverableLoadFailure(timeout),
      ]).toEqual([true, true])
    })
  })

  describe('managed errors', () => {
    it('gives up on a file that arrived and cannot be read', () => {
      const failures = ['schema', 'consistency', 'semantic'] as const
      expect(
        failures.map((f) => isRecoverableLoadFailure(assetError('yearTerritories', f, '/x', 'bad')))
      ).toEqual([false, false, false])
    })

    it('gives up on a body that is not JSON', () => {
      expect(isRecoverableLoadFailure(new SyntaxError('Unexpected token <'))).toBe(false)
    })
  })

  describe('unmanaged errors', () => {
    // Review QUAL-002: only what is known to pass is retried — a stray failure is not retried forever.
    it('gives up on any throw it does not know to pass', () => {
      expect([
        isRecoverableLoadFailure(new RangeError('Invalid array length')),
        isRecoverableLoadFailure(new Error('something else')),
        isRecoverableLoadFailure('a string'),
      ]).toEqual([false, false, false])
    })
  })

  describe('edge cases', () => {
    it('keeps the status on the error, beside its message', () => {
      const error = httpError('regions', '/x', 500)
      expect([error.status, error.failure, error.message]).toEqual([
        500,
        'transport',
        'regions (transport) /x: HTTP 500',
      ])
    })
  })
})
