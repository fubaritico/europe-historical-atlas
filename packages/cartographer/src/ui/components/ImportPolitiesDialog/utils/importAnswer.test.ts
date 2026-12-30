import { describe, expect, it, vi } from 'vitest'

import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'

import { IMPORT_POLITIES_MESSAGES } from '../i18n'

import { importChosen } from './importAnswer'

import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'
import type { CopiedPolity } from '@europe-historical-atlas/core/editor/clipboard'
import type { PolityPasteRefusal, PolityPasted } from '@europe-historical-atlas/core/editor/paste'

const T = createTranslator(IMPORT_POLITIES_MESSAGES, 'en')

/**
 * A polity to import, under the suzerain named.
 * @param name - its name
 * @param suzerainName - its suzerain's name, `null` for none
 * @returns the polity as the import hands it to the paste
 */
const copied = (name: string, suzerainName: string | null = null): CopiedPolity => ({
  polity: { id: name, name } as YearPolity,
  suzerainName,
  rings: [],
})

/**
 * A paste entered as written.
 * @param sovereignWithout - the suzerain the map lacks, `null` for a polity seated as copied
 * @returns the answer
 */
const pasted = (sovereignWithout: string | null = null): PolityPasted => ({
  id: 'x',
  points: 0,
  welded: 0,
  sovereignWithout,
})

describe('importChosen', () => {
  describe('happy path', () => {
    it('pastes the polities in one step and says how many entered', () => {
      const paste = vi.fn(() => [pasted(), pasted()])
      expect(importChosen([copied('France'), copied('Toulouse', 'France')], paste, T)).toBe(
        'Imported: 2 territories, without outline'
      )
      expect(paste).toHaveBeenCalledWith(expect.any(Array), {
        kind: 'import-polities',
        label: 'Import 2 territories',
      })
    })
  })

  describe('managed errors', () => {
    it('says each refusal of the paste, a name taken and a chain too deep, and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const refusals: (PolityPasted | PolityPasteRefusal)[] = [
        { refused: 'name-taken' },
        { refused: 'homage' },
        pasted(),
      ]
      expect(
        importChosen(
          [copied('Gupta'), copied('Vatsa', 'Gupta'), copied('Kalinga')],
          () => refusals,
          T
        )
      ).toBe(
        'Imported: Kalinga, without outline · Gupta is not imported: the map already has a territory of that name · Vatsa is not imported: under Gupta, the chain would go deeper than a map allows'
      )
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('[Cartographer] import:'))
      warn.mockRestore()
    })

    it('says a polity entered sovereign because the map lacks its suzerain', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      expect(importChosen([copied('Toulouse', 'France')], () => [pasted('France')], T)).toBe(
        'Imported: Toulouse, without outline · Toulouse is imported sovereign: its suzerain, France, is not in the map'
      )
      warn.mockRestore()
    })
  })

  describe('unmanaged errors', () => {
    it('throws when the paste gives no answer for a polity — a defect of the paste', () => {
      expect(() => importChosen([copied('France'), copied('Gupta')], () => [pasted()], T)).toThrow(
        'the import of "Gupta" gave no answer'
      )
    })
  })

  describe('edge cases', () => {
    it('says nothing and pastes nothing when nothing is ticked', () => {
      const paste = vi.fn(() => [])
      expect(importChosen([], paste, T)).toBe('')
      expect(paste).not.toHaveBeenCalled()
    })
  })
})
