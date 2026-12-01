/**
 * The name written on the banner's panel (ATLAS-611): a title small in spaced capitals over the proper name, or one or
 * two lines alike — in the interface's two faces, Cinzel for the capitals and IM Fell English for the name
 * (`ui/styles/theme.css`), the interface's dark brown ink. Drawn on a canvas made into a texture, **at the size the
 * panel shows on screen, pixel for pixel** (the dev, 2026-12-01: a name drawn large and shrunk by the card's mipmaps read
 * soft), and read with no mipmaps.
 */

import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three'

import { PANEL } from './bannerModel'

import type { PanelGrowth } from './bannerModel'
import type { BannerLines } from '@europe-historical-atlas/core/data/bannerName'

/** The ink the name is written in, the interface's dark brown. */
const INK = '#3b2a1e'
/** The share of the panel's width the text may take. */
const ROOM = 0.88
/**
 * The capitals' face at a size.
 * @param size - in pixels
 * @returns the CSS font
 */
const caps = (size: number): string => `600 ${String(size)}px Cinzel`
/**
 * The name's face at a size.
 * @param size - in pixels
 * @returns the CSS font
 */
const fell = (size: number): string => `${String(size)}px "IM Fell English"`

/** The faces the board is written in, for whoever must wait for them to load. */
export const NAME_BOARD_FONTS = ['600 40px Cinzel', '40px "IM Fell English"'] as const

/** Where a canvas comes from: the page's document, or a stand-in in a test. */
export type MakeCanvas = () => HTMLCanvasElement

/** A name drawn: its texture, and how the panel grows to hold it. */
export interface DrawnName {
  /** The texture, the panel's size as it has grown. */
  readonly texture: CanvasTexture
  /** How the panel grows: taller for its lines, then wider with its proportions for a word too long. */
  readonly growth: PanelGrowth
}

/** A line of the name: its text, and its face at its size in device pixels. */
interface Line {
  /** What is written. */
  readonly text: string
  /** Its face at its size, as CSS writes it. */
  readonly font: string
}

/**
 * The name's letters on screen, in CSS pixels — **one size for every banner**, whatever its degree and however its name
 * is laid (the dev, 2026-12-01: « pourquoi ça fait une taille différente de texte sur le nom principal »; « le texte
 * doit avoir une taille minimum »). The degree shows in the mast, the cloth and the finial, never in the letters.
 */
export const NAME_LETTER_PX = 14

/** The title's capitals on screen, in CSS pixels, over the name: one size for every banner. */
export const TITLE_LETTER_PX = 8

/** The space between two lines' inks, as a share of the name's letters. */
const GAP = 0.3

/** The margin above the first line and below the last, as a share of the name's letters. */
const PADDING = 0.5

/** The letters' sizes on screen, in device pixels: the name's and its title's. */
export interface LetterSizes {
  /** The name's. */
  readonly name: number
  /** The title's capitals. */
  readonly title: number
}

/**
 * The name's lines in their faces: a title in small capitals over the name, or the name in one or two lines — every
 * line of the name at the name's size.
 * @param name - the name, in its lines (`core/data/bannerName.bannerLines`)
 * @param letters - the letters' sizes
 * @returns its lines
 */
function nameLines(name: BannerLines, letters: LetterSizes): Line[] {
  const [first, second] = name.lines
  const named = (text: string): Line => ({ text, font: fell(Math.round(letters.name)) })
  if (second === undefined) return [named(first)]
  if (name.titled)
    return [{ text: first.toUpperCase(), font: caps(Math.round(letters.title)) }, named(second)]
  return [named(first), named(second)]
}

/**
 * Break a line into as many as the panel's width holds — word by word, as a page wraps its text; a word wider than the
 * width alone stays whole on its own line (the second pass makes room for it).
 * @param line - the line
 * @param fits - whether a text fits the width in the line's face
 * @returns the lines it makes
 */
function wrap(line: Line, fits: (text: string) => boolean): Line[] {
  const lines: Line[] = []
  let current = ''
  for (const word of line.text.split(' ')) {
    const longer = current === '' ? word : `${current} ${word}`
    if (current !== '' && !fits(longer)) {
      lines.push({ ...line, text: current })
      current = word
    } else current = longer
  }
  lines.push({ ...line, text: current })
  return lines
}

/**
 * Draw a name on the panel's face, its letters always at their one size on screen, in two passes (the dev,
 * 2026-12-01): **taller first** — each line wrapped to the panel's width, the panel as tall as its lines with their
 * margins, its width kept; **then wider, with its proportions**, only if a word alone is still wider than the panel's
 * room (« Lotharingia » touched the edges).
 * @param name - the name, laid in its lines (`core/data/bannerName.bannerLines`)
 * @param makeCanvas - where the canvas comes from
 * @param pixels - how tall the panel shows on screen at its own size, in device pixels
 * @param letters - the letters' sizes on screen, in device pixels (`NAME_LETTER_PX`, `TITLE_LETTER_PX`, at the density)
 * @returns the texture, and how the panel grows
 * @throws when the canvas has no 2D context — a page that cannot draw text cannot write the banner's name — or when the
 * panel would be under a pixel tall, which no banner on screen can be
 */
export function drawNameBoard(
  name: BannerLines,
  makeCanvas: MakeCanvas,
  pixels: number,
  letters: LetterSizes
): DrawnName {
  const height = Math.round(pixels)
  if (!(height >= 1))
    throw new Error(`[Atlas] the banner's panel cannot be ${String(pixels)} pixels tall`)
  const width = (height * PANEL.width) / PANEL.height
  const board = makeCanvas()
  const pen = board.getContext('2d')
  if (pen === null) throw new Error('[Atlas] the banner has no 2D context to write its name on')
  /**
   * A line's ink as its face draws it: its width, and how far its letters rise over their baseline and fall under it —
   * measured, not guessed from the size (`TextMetrics`).
   * @param line - the line
   * @returns its measures, in pixels
   */
  const inkOf = (line: Line): { width: number; ascent: number; descent: number } => {
    pen.font = line.font
    const metrics = pen.measureText(line.text)
    return {
      width: metrics.width,
      ascent: metrics.actualBoundingBoxAscent,
      descent: metrics.actualBoundingBoxDescent,
    }
  }
  // 1. Taller: each line wrapped to the width; the panel as tall as the inks, their gaps and its margins.
  const lines = nameLines(name, letters)
    .flatMap((line) => wrap(line, (text) => inkOf({ ...line, text }).width <= width * ROOM))
    .map((line) => ({ line, ink: inkOf(line) }))
  const gap = GAP * letters.name
  const block =
    lines.reduce((sum, { ink }) => sum + ink.ascent + ink.descent, 0) + gap * (lines.length - 1)
  // As tall as its lines and their margins, as CSS's « height: auto »: no empty band when the text is short (the
  // dev, 2026-12-01: « trop d'espace en haut »).
  const tall = (block + 2 * PADDING * letters.name) / height
  // 2. Wider, with its proportions: only for a word alone wider than the room.
  const wide = Math.max(1, ...lines.map(({ ink }) => ink.width / (width * ROOM)))
  board.width = Math.round(width * wide)
  board.height = Math.round(height * tall * wide)
  pen.fillStyle = INK
  pen.textAlign = 'center'
  pen.textBaseline = 'alphabetic'
  // The inks stacked about the middle, each on its baseline under its own rise.
  let top = (board.height - block) / 2
  for (const { line, ink } of lines) {
    pen.font = line.font
    pen.fillText(line.text, board.width / 2, top + ink.ascent)
    top += ink.ascent + ink.descent + gap
  }
  const texture = new CanvasTexture(board)
  texture.colorSpace = SRGBColorSpace
  // Drawn at the size it shows: read as it is, never through smaller copies that would soften it.
  texture.generateMipmaps = false
  texture.minFilter = LinearFilter
  return { texture, growth: { tall, wide } }
}
