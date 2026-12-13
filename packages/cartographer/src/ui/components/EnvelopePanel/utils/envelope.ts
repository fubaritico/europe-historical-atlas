import type { ImageWarp } from '@europe-historical-atlas/core/editor/imageWarp'

/** The three modes of the Mode list. */
export type EnvelopeMode = 'none' | ImageWarp['style']

/** The modes, in the order of the list. */
export const ENVELOPE_MODES: readonly EnvelopeMode[] = ['none', 'arc', 'cone']

/** The envelope a mode lays when it is chosen: bending nothing yet, for the curvature to bend. */
const NEUTRAL: Readonly<Record<ImageWarp['style'], ImageWarp>> = {
  arc: { style: 'arc', axis: 'horizontal', bend: 0 },
  cone: { style: 'cone', curvature: 0 },
}

/**
 * The mode an envelope is in.
 * @param warp - the envelope, or `undefined` for a flat image
 * @returns its mode
 */
export function modeOf(warp: ImageWarp | undefined): EnvelopeMode {
  return warp === undefined ? 'none' : warp.style
}

/**
 * The envelope a mode lays.
 * @param mode - the mode chosen
 * @returns the neutral envelope of the mode, or `null` for no envelope
 */
export function warpOfMode(mode: EnvelopeMode): ImageWarp | null {
  return mode === 'none' ? null : NEUTRAL[mode]
}

/**
 * The curvature an envelope shows: the arc's bend or the cone's curvature, from −100 to 100.
 * @param warp - the envelope
 * @returns the value
 */
export function curvatureOf(warp: ImageWarp): number {
  return warp.style === 'arc' ? warp.bend : warp.curvature
}

/**
 * The envelope with another curvature.
 * @param warp - the envelope
 * @param curvature - the new value
 * @returns the envelope, its style kept
 */
export function withCurvature(warp: ImageWarp, curvature: number): ImageWarp {
  return warp.style === 'arc' ? { ...warp, bend: curvature } : { ...warp, curvature }
}
