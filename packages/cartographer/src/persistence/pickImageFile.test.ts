import { describe, expect, it, vi } from 'vitest'

import { pickImageFile } from './pickImageFile'

/**
 * A page whose input a test can answer.
 * @returns the page and the input it makes
 */
function page() {
  const input = document.createElement('input')
  const click = vi.spyOn(input, 'click').mockImplementation(() => undefined)
  return { page: { createElement: () => input }, input, click }
}

describe('pickImageFile', () => {
  describe('happy path', () => {
    it('asks for an image file and resolves the one picked', async () => {
      const { page: fake, input, click } = page()
      const asked = pickImageFile(fake)
      const file = new File(['x'], 'plate.png', { type: 'image/png' })
      Object.defineProperty(input, 'files', { value: { item: () => file } })
      input.dispatchEvent(new Event('change'))
      expect(await asked).toBe(file)
      expect(click).toHaveBeenCalledOnce()
      expect([input.type, input.accept]).toEqual(['file', 'image/*'])
    })
  })

  describe('managed errors', () => {
    it('resolves null when the chooser is cancelled', async () => {
      const { page: fake, input } = page()
      const asked = pickImageFile(fake)
      input.dispatchEvent(new Event('cancel'))
      expect(await asked).toBeNull()
    })

    it('resolves null when the chooser closes with no file', async () => {
      const { page: fake, input } = page()
      const asked = pickImageFile(fake)
      Object.defineProperty(input, 'files', { value: { item: () => null } })
      input.dispatchEvent(new Event('change'))
      expect(await asked).toBeNull()
    })
  })
})
