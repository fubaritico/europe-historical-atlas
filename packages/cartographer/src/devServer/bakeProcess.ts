import {
  bakeFailureReason,
  stepOfBakeLine,
} from '@europe-historical-atlas/core/pipeline/bakeProgress'

import type { RunBake } from './bakeEndpoint'

/**
 * The atlas's `bake:year` run as a process, for « Générer la texture » (ATLAS-598, CARTO-648): its error stream read line
 * by line for the steps it announces, the process stopped when the page leaves, and the file it was writing removed when
 * it did not end well (the dev, 2026-12-05: on any problem the file being generated is deleted, the files before kept).
 *
 * **No Node here**, as the endpoints: the process is a port the composition root (`vite.config.ts`) fills with
 * `child_process`, a stand-in in the tests.
 */

/** A running `bake:year`, reduced to what is read of it and done to it. */
export interface BakeChild {
  /** Listen to its error stream, where it writes its steps — `console.warn`, never `console.log`. */
  onOutput: (listener: (text: string) => void) => void
  /** Listen to its end: its exit code, `null` when a signal stopped it. */
  onExit: (listener: (code: number | null) => void) => void
  /** Listen to its failing to start at all. */
  onError: (listener: (error: unknown) => void) => void
  /** Stop it, and every process it started. */
  stop: () => void
}

/** What the runner needs. */
export interface BakeProcessDeps {
  /** Start `bake:year` on a year. */
  start: (year: number) => BakeChild
  /** Remove the year's files left half written — the ones still under their temporary name. */
  removeParts: (year: number) => void
  /** The time, in ms — the generation's length. */
  now: () => number
  /**
   * Aborted when the dev server closes (review ARCH-001): the computation is stopped as « Annuler » stops it — its half
   * file removed — rather than left to write on after its server is gone.
   */
  closing: AbortSignal
}

/**
 * Build the runner.
 * @param deps - how the process starts, how its half files go, and the clock
 * @returns the runner the endpoint is given
 */
export function createBakeProcess(deps: BakeProcessDeps): RunBake {
  return (year, run) =>
    new Promise((resolve, reject) => {
      const started = deps.now()
      const child = deps.start(year)
      let output = ''
      let pending = ''
      let stopped = false
      const stop = (): void => {
        stopped = true
        child.stop()
      }
      child.onOutput((text) => {
        output += text
        // A line may arrive in pieces: only whole lines are read, the rest kept for the next piece.
        const lines = (pending + text).split('\n')
        pending = lines.pop() ?? ''
        for (const line of lines) {
          const step = stepOfBakeLine(line)
          if (step !== null) run.onStep(step)
        }
      })
      const forget = (): void => {
        run.signal.removeEventListener('abort', stop)
        deps.closing.removeEventListener('abort', stop)
      }
      child.onError((error) => {
        forget()
        reject(error instanceof Error ? error : new Error(String(error)))
      })
      child.onExit((code) => {
        forget()
        if (code === 0 && !stopped) {
          resolve({ ok: true, seconds: (deps.now() - started) / 1000 })
          return
        }
        deps.removeParts(year)
        resolve(
          stopped
            ? { ok: false, reason: 'stopped by the page or the dev server', cancelled: true }
            : { ok: false, reason: bakeFailureReason(output, code), cancelled: false }
        )
      })
      // Listened to last, once its end is heard: a page gone before the start stops it at once, and its end is told.
      if (run.signal.aborted || deps.closing.aborted) stop()
      else {
        run.signal.addEventListener('abort', stop, { once: true })
        deps.closing.addEventListener('abort', stop, { once: true })
      }
    })
}
