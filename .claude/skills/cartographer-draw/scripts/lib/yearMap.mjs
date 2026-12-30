import { insideRing } from './geo.mjs'

/**
 * A map of `years/` as the measures need it — read once, then queried by pure functions.
 *
 * The files are the Cartographer's own (`territories.json`: an anchor table and rings of indices; `registry.json`: the
 * territories' identities). Nothing here writes: a map is changed in the Cartographer, never by a script (the skill's
 * first rule).
 */

/**
 * @typedef {import('./geo.mjs').LonLat} LonLat
 * @typedef {{ territory: string, rings: number[][] }} Claim
 * @typedef {{ id: string, name: string, wikidata?: string | null, existsFrom?: number | null,
 *   existsTo?: number | null }} RegistryTerritory
 */

/**
 * A year's map, loaded.
 * @typedef {object} YearMap
 * @property {number} year - the year the folder draws
 * @property {LonLat[]} anchors - every anchor, by index
 * @property {Claim[]} claims - each territory's rings, as lists of anchor indices
 * @property {Map<string, string>} territoryByQid - the registry's Wikidata ids, to the territory ids of the map
 * @property {RegistryTerritory[]} registry - the registry's territories, as written
 */

/**
 * Build a map from the two files' contents.
 * @param {{ year: number, anchors: LonLat[], claims: Claim[] }} territories - `territories.json`, parsed
 * @param {{ territories: RegistryTerritory[] }} registry - `registry.json`, parsed
 * @returns {YearMap} the map
 */
export function yearMapFrom(territories, registry) {
  const territoryByQid = new Map()
  for (const territory of registry.territories) {
    if (territory.wikidata) territoryByQid.set(territory.wikidata, territory.id)
  }
  return {
    year: territories.year,
    anchors: territories.anchors,
    claims: territories.claims,
    territoryByQid,
    registry: registry.territories,
  }
}

/**
 * Read a year folder.
 * @param {string} folder - the folder of `years/`, e.g. `packages/atlas/public/years/1100`
 * @param {(path: string) => unknown} readJson - reads and parses a file; it throws when the file is missing
 * @returns {YearMap} the map
 */
export function readYearMap(folder, readJson) {
  return yearMapFrom(
    /** @type {never} */ (readJson(`${folder}/territories.json`)),
    /** @type {never} */ (readJson(`${folder}/registry.json`))
  )
}

/**
 * A ring's points.
 * @param {YearMap} map - the map
 * @param {readonly number[]} ring - anchor indices
 * @returns {LonLat[]} the points, in ring order
 */
export function ringPoints(map, ring) {
  return ring.map((index) => map.anchors[index])
}

/**
 * Every territory holding a point — even-odd over each territory's rings, so a hole carved by a vassal is out.
 * @param {YearMap} map - the map
 * @param {LonLat} point - the point
 * @returns {string[]} territory ids; empty on the sea or on ground nobody claims
 */
export function holdersAt(map, point) {
  return map.claims
    .filter(
      (claim) =>
        claim.rings.filter((ring) => insideRing(point, ringPoints(map, ring))).length % 2 === 1
    )
    .map((claim) => claim.territory)
}

/**
 * The key of an undirected segment between two anchors.
 * @param {number} a - one anchor
 * @param {number} b - the other
 * @returns {string} the same key whatever the order
 */
export function segmentKey(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`
}

/**
 * Who holds each segment — a border is a segment held by two territories.
 * @param {YearMap} map - the map
 * @returns {Map<string, Set<string>>} segment key to the territories whose rings run along it
 */
export function segmentOwners(map) {
  const owners = new Map()
  for (const claim of map.claims) {
    for (const ring of claim.rings) {
      ring.forEach((anchor, k) => {
        const key = segmentKey(anchor, ring[(k + 1) % ring.length])
        if (!owners.has(key)) owners.set(key, new Set())
        owners.get(key).add(claim.territory)
      })
    }
  }
  return owners
}

/**
 * Each consecutive vertex triple of every ring of a territory, or of every territory.
 * @param {YearMap} map - the map
 * @param {string | undefined} territory - one territory id, or every territory when omitted
 * @returns {{ territory: string, at: number, previous: number, next: number }[]} one entry per vertex
 */
export function ringVertices(map, territory) {
  return map.claims
    .filter((claim) => territory === undefined || claim.territory === territory)
    .flatMap((claim) =>
      claim.rings.flatMap((ring) =>
        ring.map((at, k) => ({
          territory: claim.territory,
          at,
          previous: ring[(k - 1 + ring.length) % ring.length],
          next: ring[(k + 1) % ring.length],
        }))
      )
    )
}
