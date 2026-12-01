/**
 * A canvas whose 2D context records what is written on it — jsdom has no canvas drawing — for the banner's tests.
 * A text is measured half a font size a character, which is enough to fit or overflow the panel on purpose.
 */

import { vi } from 'vitest'

/** One text written: the text, the font it was written in, where. */
export interface WrittenText {
  /** The text. */
  readonly text: string
  /** The CSS font at the moment it was written. */
  readonly font: string
  /** Its centre's x, in pixels. */
  readonly x: number
  /** Its centre's y. */
  readonly y: number
}

/**
 * The pixel size a CSS font names.
 * @param font - the CSS font
 * @returns its size, or `NaN` when it names none
 */
export function fontSize(font: string): number {
  return Number(/(\d+)px/.exec(font)?.[1] ?? Number.NaN)
}

/**
 * A canvas maker whose canvases record what is written on them.
 * @returns the maker, and the texts written so far
 */
export function recordingCanvas(): { makeCanvas: () => HTMLCanvasElement; written: WrittenText[] } {
  const written: WrittenText[] = []
  const makeCanvas = (): HTMLCanvasElement => {
    const context = {
      font: '',
      fillStyle: '',
      textAlign: '',
      textBaseline: '',
      // Half an em a letter across; the ink rising seven tenths of the size and falling two, as a face's capitals do.
      measureText(text: string): {
        width: number
        actualBoundingBoxAscent: number
        actualBoundingBoxDescent: number
      } {
        const size = fontSize(this.font)
        return {
          width: text.length * size * 0.5,
          actualBoundingBoxAscent: size * 0.7,
          actualBoundingBoxDescent: size * 0.2,
        }
      },
      fillText: vi.fn(function (this: { font: string }, text: string, x: number, y: number) {
        written.push({ text, font: this.font, x, y })
      }),
    }
    return Object.assign(document.createElement('canvas'), { getContext: () => context })
  }
  return { makeCanvas, written }
}
