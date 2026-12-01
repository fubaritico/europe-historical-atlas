import { Box3, Mesh } from 'three'
import { describe, expect, it } from 'vitest'

import { DEGREE_FINIALS, FINIALS, RANK_FINIALS, finialOf } from './finials'

import type { FinialName } from './finials'
import type { Part } from '../../events/icons/meshes/parts'

/**
 * The box parts stand in, as built.
 * @param parts - the parts
 * @returns their box
 */
function boundsOf(parts: readonly Part[]): Box3 {
  const box = new Box3()
  for (const part of parts) {
    const mesh = new Mesh(part.geometry)
    const [x, y, z] = part.at ?? [0, 0, 0]
    mesh.position.set(x, y, z)
    mesh.updateMatrixWorld()
    box.expandByObject(mesh)
  }
  return box
}

/**
 * How tall a finial's parts stand, as built.
 * @param name - the finial
 * @returns its height, in its own units
 */
function heightOf(name: FinialName): number {
  const box = new Box3()
  for (const part of FINIALS[name].parts()) {
    const mesh = new Mesh(part.geometry)
    const [x, y, z] = part.at ?? [0, 0, 0]
    mesh.position.set(x, y, z)
    mesh.updateMatrixWorld()
    box.expandByObject(mesh)
  }
  return box.max.y - box.min.y
}

describe('finialOf', () => {
  describe('happy path', () => {
    it('gives each degree its finial, for a rank with none of its own', () => {
      expect(finialOf('empire', 6)).toBe('closedCrown')
      expect(finialOf('kingdom', 5)).toBe('openCrown')
      expect(finialOf('duchy', 4)).toBe('crownRing')
      expect(finialOf('march', 3)).toBe('orbCross')
      expect(finialOf('viscounty', 2)).toBe('ball')
      expect(finialOf('tribe', 1)).toBe('bead')
    })
  })

  describe('variants', () => {
    it.each([
      ['caliphate', 6, 'crescentCrown'],
      ['sultanate', 5, 'crescentCrown'],
      ['imamate', 4, 'crescent'],
      ['emirate', 3, 'orbCrescent'],
      ['county', 3, 'smallCrownRing'],
      ['archiepiscopal_lordship', 4, 'largeOrbCross'],
      ['republic', 4, 'muralCrown'],
      ['principality', 3, 'archedRing'],
      ['lordship', 3, 'greatHelm'],
    ] as const)('gives the %s its own finial, whatever its degree’s', (rank, degree, finial) => {
      expect(finialOf(rank, degree)).toBe(finial)
    })
  })

  // L3, L4: N/A — a lookup in two tables, every rank answered by its degree at least.

  describe('edge cases', () => {
    // Review SEC-004: an inherited key read as a finial named none of the finials.
    it('answers a rank named like a key every object inherits by its degree', () => {
      expect(finialOf('constructor', 4)).toBe(DEGREE_FINIALS[4])
    })

    it('answers a rank outside the list by its degree', () => {
      expect(finialOf('state', 4)).toBe(DEGREE_FINIALS[4])
    })
  })
})

describe('FINIALS', () => {
  it('builds every finial the tables name, standing on the origin', () => {
    const named = new Set<FinialName>([
      ...Object.values(DEGREE_FINIALS),
      ...Object.values(RANK_FINIALS),
    ])
    for (const name of named) {
      expect(FINIALS[name].parts().length, name).toBeGreaterThan(0)
      expect(heightOf(name), name).toBeGreaterThan(0)
    }
  })

  it('makes the archbishop’s orb larger than the march’s', () => {
    expect(FINIALS.largeOrbCross.scale).toBeGreaterThan(FINIALS.orbCross.scale)
  })

  // The dev, 2026-12-01: « allonger la tige … pour qu'on puisse bien voir la croix détachée et le croissant détaché ».
  it.each(['orbCross', 'largeOrbCross', 'orbCrescent'] as const)(
    'stands the %s’s cross or crescent clear of its orb, a rod between them',
    (name) => {
      // The orb first, then the rod, then what it bears.
      const [orb, , ...above] = FINIALS[name].parts()
      const orbTop = boundsOf(orb === undefined ? [] : [orb]).max.y
      expect(boundsOf(above).min.y - orbTop, name).toBeGreaterThan(0.1)
    }
  )

  it('stands the crescent well above the crown’s ring', () => {
    const parts = FINIALS.crescentCrown.parts()
    const crescent = parts.at(-1)
    expect(boundsOf(crescent === undefined ? [] : [crescent]).min.y).toBeGreaterThan(0.18 + 0.3)
  })

  it('makes the count’s ring smaller than the duke’s on the mast', () => {
    expect(FINIALS.smallCrownRing.scale).toBeLessThan(FINIALS.crownRing.scale)
  })
})
