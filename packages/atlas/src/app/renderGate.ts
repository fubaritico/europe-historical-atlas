/**
 * **Draw only when something changes** (ATLAS-304, remedy R3; the dev, 2026-12-06: after twenty seconds to a minute the
 * fan blows on every machine, a Mac M2 as a recent Lenovo — the map was drawn at every refresh, still or not, half the
 * graphics card's time for nothing). The one gate every reason to draw goes through; pure, so its rule is tested with
 * literals.
 *
 * **A frame is drawn** when the camera moved since the last one drawn (the arrows, the screen's edges, a drag, the
 * wheel, a pinch, a flight — every way the map moves ends there, the dev's list of the same day); when the map is
 * animating (the 3D icons close up, the territory's banner); or for {@link SETTLE_SECONDS} after anything was told to the
 * gate — an input of the reader, a layer rebuilt or arrived, the window resized — so a fade begun then can finish; and
 * at rest, once every {@link HEARTBEAT_SECONDS}.
 */

/**
 * How long the map keeps drawing after the last thing told to the gate: the level of detail's fade lasts 0.6 s
 * (`scene/detail/detailView.ts`, `DETAIL_FADE_SECONDS`), the inertia of a gesture about as much; the rest is margin.
 */
export const SETTLE_SECONDS = 1

/**
 * At rest, one frame every so often all the same — the net under what reaches the scene by a path nobody told the gate
 * of (a label drawn once its face is ready, a texture loaded): it shows within this, for a few milliseconds of the
 * graphics card every so often instead of half its time.
 */
export const HEARTBEAT_SECONDS = 2

/** What a frame's decision reads. */
export interface FrameState {
  /** The time now, in seconds. */
  readonly now: number
  /** Whether the camera moved since the last frame drawn. */
  readonly cameraMoved: boolean
  /** Whether the map animates on its own — the 3D icons close up, a banner up. */
  readonly animating: boolean
}

/** The gate. */
export interface RenderGate {
  /**
   * Something changed that the camera does not show: draw for a moment.
   * @param now - the time now, in seconds
   */
  invalidate: (now: number) => void
  /**
   * Whether to draw this frame.
   * @param frame - the time, the camera, the animations
   * @returns `true` to draw
   */
  shouldDraw: (frame: FrameState) => boolean
}

/**
 * Build the gate: it draws a moment from its first frame, as after any change.
 * @returns the gate
 */
export function createRenderGate(): RenderGate {
  // Until when the map draws without a reason of its own — `null` before the first frame, which settles like any other.
  let until: number | null = null
  // When the last frame was drawn, for the heartbeat.
  let drawn = Number.NEGATIVE_INFINITY
  return {
    invalidate: (now) => {
      until = now + SETTLE_SECONDS
    },
    shouldDraw: ({ now, cameraMoved, animating }) => {
      if (until === null || cameraMoved) until = now + SETTLE_SECONDS
      const draw = animating || now < until || now - drawn >= HEARTBEAT_SECONDS
      if (draw) drawn = now
      return draw
    },
  }
}
