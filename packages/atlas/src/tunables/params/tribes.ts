/**
 * The tribes' vanishing edge (ATLAS-258): inset or outset, and how wide — the dev's trial, *« Essayons les
 * deux »* (`files/plans/atlas/tribe-feather.md`).
 *
 * One group of the dev-panel declaration table, declared like `vassals.ts`. **The defaults are core's**
 * (`TRIBE_FEATHER`), the Cartographer's too, so the panel starts from the look both applications share and
 * only the trial moves away from it. Every field is read on each frame and written to a uniform
 * (`mapLayers`), so none of them needs a rebuild.
 */

import {
  CLAIM_CUT_REACH_KM,
  FEATHER_MODES,
  TRIBE_FEATHER,
  TRIBE_FEATHER_REACH_KM,
} from '@europe-historical-atlas/core/editor/tribeFeather'

import type { TribeFeather } from '@europe-historical-atlas/core/editor/tribeFeather'
import type { ControlTable } from '@europe-historical-atlas/core/utils/controlSpec'

/**
 * How a tribe's colour vanishes at its limit — core's own shape, tribe 4's rounding left out. The other
 * looks are drawn by core's `TRIBE_OUTLINED_FEATHER` and `TRIBE_WIDE_FEATHER`, as the Cartographer
 * draws them, never by the panel (CARTO-439, CARTO-808).
 */
export type TribeDevParams = Required<
  Pick<TribeFeather, 'mode' | 'widthKm' | 'innerKm' | 'irregularity' | 'waveKm'>
>

/** Core's default, copied so the live object can be tuned without touching it. */
export const DEFAULT_TRIBE_PARAMS: TribeDevParams = { ...TRIBE_FEATHER }

/** What a tribe's patch is measured with: the same for the page and for the build, which writes the page's defaults. */
export interface TribeCut {
  /** How far a tribe's fade may reach past its outline, in kilometres. */
  readonly reachKm: number
  /** How far a territory's ground cuts a spill, in kilometres. */
  readonly claimReachKm: number
  /** Whether the colour spills past the outline — the `outset` mode alone. */
  readonly spill: boolean
}

/**
 * What a tribe's patch is measured with, from the tribes' settings — read by the page's layers and by the build
 * (`bake/readyBake`), so the stamp one writes is the stamp the other makes (review ARCH-004, 2026-12-05).
 * @param tribes - the tribes' settings, read for their mode
 * @returns the reach, the neighbours' cut reach and the spill
 */
export function tribeCutOf(tribes: Pick<TribeDevParams, 'mode'>): TribeCut {
  return {
    reachKm: TRIBE_FEATHER_REACH_KM,
    claimReachKm: CLAIM_CUT_REACH_KM,
    spill: tribes.mode === 'outset',
  }
}

/**
 * Range, step and label of every {@link TribeDevParams} field. The width stops at the reach the distances
 * are computed to, and the tribes' meshes extend to: wider, an outset fade would end on the patch's edge.
 */
export const TRIBE_CONTROLS: ControlTable<TribeDevParams> = {
  mode: { kind: 'choice', options: FEATHER_MODES, label: 'band / fade inside / outside the limit' },
  // Above zero: a width of zero is the hard edge the dashed outline was replaced to avoid.
  widthKm: {
    kind: 'number',
    min: 1,
    max: TRIBE_FEATHER_REACH_KM,
    step: 1,
    label: 'band or fade width (km)',
  },
  // The bare ground along the limit, so two peoples side by side never touch (the dev, 2026-12-29).
  innerKm: { kind: 'number', min: 0, max: 15, step: 0.5, label: 'bare margin of the band (km)' },
  // The band's undulation (the dev, 2026-11-02): how much its width varies along the outline, and over what length.
  irregularity: { kind: 'number', min: 0, max: 1, step: 0.05, label: 'band irregularity' },
  waveKm: { kind: 'number', min: 40, max: 600, step: 10, label: 'band wavelength (km)' },
}

/** Display order of the tribe controls. */
export const TRIBE_CONTROL_ORDER: (keyof TribeDevParams)[] = [
  'mode',
  'widthKm',
  'innerKm',
  'irregularity',
  'waveKm',
]
