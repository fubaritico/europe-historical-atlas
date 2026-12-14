/**
 * A year's overlaps computed for the site's build (ATLAS-399) — the computation the worker would run, under the key the
 * worker checks (`overlapsKey`). Build-only: the page never imports the geometry.
 */

import { openYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { yearOverlaps } from '@europe-historical-atlas/core/data/yearOverlaps'
import {
  BAKED_OVERLAPS_VERSION,
  overlapsKey,
} from '@europe-historical-atlas/core/pipeline/bakedOverlaps'

import type { AuthoredYear } from '@europe-historical-atlas/core/data/yearFormat'
import type { BakedOverlaps } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'

/** How many years' overlaps are kept: a build's years, a few over. */
const KEPT = 8

/** The overlaps computed, by the key of the year's files: a retouched map has another key, so none is ever stale. */
const computed = new Map<string, BakedOverlaps>()

/**
 * A year's overlaps, as the page's settling would compute them — computed once a build for one version of the year's
 * files: the site's build asks for them from three of its steps (the overlaps, the year settled, the image tiles;
 * review ARCH-001 of 2026-12-14), and each used to compute them anew.
 * @param year - the year's files
 * @returns the overlaps, keyed on the year's files
 */
export function bakeYearOverlaps(year: AuthoredYear): BakedOverlaps {
  const key = overlapsKey(year)
  const known = computed.get(key)
  if (known) return known
  const baked: BakedOverlaps = {
    version: BAKED_OVERLAPS_VERSION,
    key,
    overlaps: yearOverlaps(openYearDocument(year)),
  }
  computed.set(key, baked)
  // The oldest let go first: a Map keeps its keys in the order they were set.
  for (const old of computed.keys()) {
    if (computed.size <= KEPT) break
    computed.delete(old)
  }
  return baked
}
