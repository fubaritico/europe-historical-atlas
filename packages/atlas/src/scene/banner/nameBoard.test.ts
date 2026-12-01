import { LinearFilter } from 'three'
import { describe, expect, it } from 'vitest'

import { PANEL } from './meshes/bannerModel'
import { drawNameBoard } from './nameBoard'
import { fontSize, recordingCanvas } from './testing/recordingCanvas'

/** The letters' sizes the tests draw at, in device pixels: the name's and the title's. */
const LETTERS = { name: 20, title: 12 }

/** A panel 60 pixels tall at its own size: 150 wide, 132 of room for a line (half an em a letter in the stand-in). */
const PANEL_PX = 60

/**
 * A canvas with no 2D context.
 * @returns it
 */
function noContext(): HTMLCanvasElement {
  return Object.assign(document.createElement('canvas'), { getContext: () => null })
}

describe('drawNameBoard', () => {
  describe('happy path', () => {
    it('writes a title in small capitals over the name, each at its one size', () => {
      const { makeCanvas, written } = recordingCanvas()
      drawNameBoard(
        { lines: ['Kingdom of', 'France'], titled: true },
        makeCanvas,
        PANEL_PX,
        LETTERS
      )
      expect(written.map(({ text }) => text)).toEqual(['KINGDOM OF', 'France'])
      expect(written.map(({ font }) => font.includes('Cinzel'))).toEqual([true, false])
      expect(written.map(({ font }) => fontSize(font))).toEqual([12, 20])
      expect(written[0]?.y ?? 0).toBeLessThan(written[1]?.y ?? 0)
    })
  })

  describe('variants', () => {
    // The dev, 2026-12-01: « pourquoi ça fait une taille différente de texte sur le nom principal ».
    it('writes the name at one size whatever the panel’s height and however the name is laid', () => {
      const { makeCanvas, written } = recordingCanvas()
      drawNameBoard({ lines: ['Pomeranians'], titled: false }, makeCanvas, 30, LETTERS)
      drawNameBoard({ lines: ['Duchy of', 'Saxony'], titled: true }, makeCanvas, 60, LETTERS)
      drawNameBoard({ lines: ['Holy Roman', 'Empire'], titled: false }, makeCanvas, 90, LETTERS)
      const names = written.filter(({ font }) => font.includes('IM Fell English'))
      expect(new Set(names.map(({ font }) => fontSize(font)))).toEqual(new Set([20]))
    })

    // The dev, 2026-12-01: « trop d'espace en haut » — the panel as tall as its text and its margins.
    it('draws on a canvas as tall as its lines and margins, the panel’s width, read with no smaller copies', () => {
      const { makeCanvas } = recordingCanvas()
      const { texture, growth } = drawNameBoard(
        { lines: ['France'], titled: false },
        makeCanvas,
        PANEL_PX,
        LETTERS
      )
      // One line: its ink, 0.9 of its size in the stand-in, and half its size above and below.
      const tall = (20 * 0.9 + 2 * 20 * 0.5) / PANEL_PX
      expect(growth).toEqual({ tall, wide: 1 })
      expect(texture.image.height).toBe(Math.round(PANEL_PX * tall))
      expect(texture.image.width).toBe(Math.round((PANEL_PX * PANEL.width) / PANEL.height))
      expect(texture.generateMipmaps).toBe(false)
      expect(texture.minFilter).toBe(LinearFilter)
    })

    // First pass: the lines wrapped, the panel taller and never wider.
    it('wraps a long name at its size and grows the panel taller, its width kept', () => {
      const { makeCanvas, written } = recordingCanvas()
      const { texture, growth } = drawNameBoard(
        { lines: ['Kingdom of the', 'Two Sicilies and the Isles of the Sea'], titled: false },
        makeCanvas,
        PANEL_PX,
        LETTERS
      )
      expect(written.length).toBeGreaterThan(2)
      for (const line of written) expect(fontSize(line.font)).toBe(20)
      expect(growth.tall).toBeGreaterThan(1)
      expect(growth.wide).toBe(1)
      expect(texture.image.width).toBe(Math.round((PANEL_PX * PANEL.width) / PANEL.height))
    })

    // Second pass: a word alone wider than the panel — « Lotharingia » touched its edges.
    it('grows the whole panel with its proportions for a word alone too wide', () => {
      const { makeCanvas } = recordingCanvas()
      const { texture, growth } = drawNameBoard(
        { lines: ['Lower', 'Lotharingiaaaaaaa'], titled: false },
        makeCanvas,
        PANEL_PX,
        LETTERS
      )
      expect(growth.wide).toBeGreaterThan(1)
      expect(texture.image.width).toBe(
        Math.round(((PANEL_PX * PANEL.width) / PANEL.height) * growth.wide)
      )
    })

    // The dev, 2026-12-01: « attention au padding top »; « le saut de ligne est serré ».
    it('keeps a margin above the first line and below the last, and a gap between two lines', () => {
      const { makeCanvas, written } = recordingCanvas()
      const { texture } = drawNameBoard(
        { lines: ['Principality of', 'Antioch and the Lands Beyond'], titled: true },
        makeCanvas,
        PANEL_PX,
        LETTERS
      )
      // Each ink rises 0.7 of its size over its baseline and falls 0.2 under it (`recordingCanvas`).
      const rise = (index: number): number => fontSize(written[index]?.font ?? '') * 0.7
      const fall = (index: number): number => fontSize(written[index]?.font ?? '') * 0.2
      const last = written.length - 1
      expect((written[0]?.y ?? 0) - rise(0)).toBeGreaterThanOrEqual(20 * 0.5 - 1)
      expect(texture.image.height - ((written[last]?.y ?? 0) + fall(last))).toBeGreaterThanOrEqual(
        20 * 0.5 - 1
      )
      expect((written[1]?.y ?? 0) - rise(1) - ((written[0]?.y ?? 0) + fall(0))).toBeCloseTo(
        20 * 0.3,
        0
      )
    })
  })

  describe('managed errors', () => {
    it('refuses a panel under a pixel tall', () => {
      const { makeCanvas } = recordingCanvas()
      expect(() =>
        drawNameBoard({ lines: ['France'], titled: false }, makeCanvas, 0.4, LETTERS)
      ).toThrow(/cannot be 0.4 pixels tall/)
      expect(() =>
        drawNameBoard({ lines: ['France'], titled: false }, makeCanvas, Number.NaN, LETTERS)
      ).toThrow(/pixels tall/)
    })

    it('refuses a canvas with no 2D context', () => {
      expect(() =>
        drawNameBoard({ lines: ['France'], titled: false }, noContext, PANEL_PX, LETTERS)
      ).toThrow(/no 2D context/)
    })
  })

  // L4: N/A — a synchronous drawing, no value from outside but the lines and the sizes.
})
