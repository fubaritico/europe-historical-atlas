import { LinearFilter } from 'three'
import { describe, expect, it } from 'vitest'

import { PANEL } from './meshes/bannerModel'
import { drawNameBoard } from './nameBoard'
import { fontSize, recordingCanvas } from './testing/recordingCanvas'

/** The letters' sizes the tests draw at, in device pixels: the name's and the title's. */
const LETTERS = { name: 20, title: 12 }

/**
 * A panel 60 pixels tall at its own size: 150 wide, 240 at its widest (twelve letters' sizes) — the stand-in draws half
 * an em a letter, and the margins take 14 on each side.
 */
const PANEL_PX = 60

/** The margin on each of the panel's four sides, in device pixels. */
const MARGIN = 20 * 0.7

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
      // One line: its ink, 0.9 of its size in the stand-in, and the margin above and below.
      const tall = (20 * 0.9 + 2 * MARGIN) / PANEL_PX
      expect(growth).toEqual({ tall, wide: 1 })
      expect(texture.image.height).toBe(Math.round(PANEL_PX * tall))
      expect(texture.image.width).toBe(Math.round((PANEL_PX * PANEL.width) / PANEL.height))
      expect(texture.generateMipmaps).toBe(false)
      expect(texture.minFilter).toBe(LinearFilter)
    })

    // The dev, 2026-12-29: « grandir le rectangle jusqu'à une certaine largeur … ensuite … des sauts de ligne ».
    it('grows wider for a line past its own width, before wrapping any', () => {
      const { makeCanvas, written } = recordingCanvas()
      const { texture, growth } = drawNameBoard(
        { lines: ['People of the', 'Slavs of Pannonia'], titled: true },
        makeCanvas,
        PANEL_PX,
        LETTERS
      )
      expect(written.map(({ text }) => text)).toEqual(['PEOPLE OF THE', 'Slavs of Pannonia'])
      expect(texture.image.width).toBe(17 * 10 + 2 * MARGIN)
      expect(growth.wide).toBeCloseTo((17 * 10 + 2 * MARGIN) / 150)
    })

    it('wraps the lines only past its widest, and grows taller', () => {
      const { makeCanvas, written } = recordingCanvas()
      const { texture } = drawNameBoard(
        { lines: ['Kingdom of the', 'Two Sicilies and the Isles of the Sea'], titled: false },
        makeCanvas,
        PANEL_PX,
        LETTERS
      )
      expect(written.map(({ text }) => text)).toEqual([
        'Kingdom of the',
        'Two Sicilies and the',
        'Isles of the Sea',
      ])
      expect(texture.image.width).toBeLessThanOrEqual(12 * 20)
    })

    // His capture of « Slavs of Transylvania » in 800: an empty band above and below the text.
    it.each([
      ['a short name', ['France']],
      ['a name that widens it', ['Slavs of Pannonia']],
      ['a name that wraps', ['Two Sicilies and the Isles of the Sea']],
      ['a word alone past its widest', ['Llanfairpwllgwyngyllgogerychwyrn']],
    ] as const)('keeps the same margin above and below, with no empty band, for %s', (_, lines) => {
      const { makeCanvas, written } = recordingCanvas()
      const { texture, growth } = drawNameBoard(
        { lines: [lines[0]], titled: false },
        makeCanvas,
        PANEL_PX,
        LETTERS
      )
      const { height, width } = texture.image
      expect((written[0]?.y ?? 0) - 20 * 0.7).toBeCloseTo(MARGIN, 0)
      expect(height - ((written.at(-1)?.y ?? 0) + 20 * 0.2)).toBeCloseTo(MARGIN, 0)
      const widest = Math.max(...written.map(({ text }) => text.length * 10))
      expect(width - widest).toBeGreaterThanOrEqual(2 * MARGIN)
      // The model grows to the drawing's own shape: the name is never stretched.
      expect((PANEL_PX * growth.tall * growth.wide) / height).toBeCloseTo(1, 1)
      expect((150 * growth.wide) / width).toBeCloseTo(1, 1)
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
      expect((written[0]?.y ?? 0) - rise(0)).toBeGreaterThanOrEqual(MARGIN - 1)
      expect(texture.image.height - ((written[last]?.y ?? 0) + fall(last))).toBeGreaterThanOrEqual(
        MARGIN - 1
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
