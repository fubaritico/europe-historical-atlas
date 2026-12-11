import { afterEach, describe, expect, it, vi } from 'vitest'

import { drawingCommands } from './drawingCommands'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * The guard over a stub `onMap` that just runs what it is given.
 * @param imageMode - whether the images are edited
 * @returns the pieces
 */
function setup(imageMode: boolean) {
  const state = { imageMode }
  const onMap = vi.fn((_command: string, run: (session: string) => void) => () => {
    run('session')
  })
  const onDrawing = drawingCommands({ getState: () => state }, onMap)
  return { state, onMap, onDrawing }
}

describe('drawingCommands', () => {
  describe('happy path', () => {
    it('runs the command of the map open while the map is edited', () => {
      const { onDrawing } = setup(false)
      const run = vi.fn()

      onDrawing('copy', run)()

      expect(run).toHaveBeenCalledWith('session')
    })
  })

  describe('variants', () => {
    it('refuses the command while the images are edited, and says so', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { onDrawing } = setup(true)
      const run = vi.fn()

      onDrawing('paste', run)()

      expect(run).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledOnce()
    })
  })

  describe('edge cases', () => {
    it('reads the mode when the command runs, not when it is made', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { state, onDrawing } = setup(false)
      const run = vi.fn()
      const command = onDrawing('selectAll', run)

      state.imageMode = true
      command()

      expect(run).not.toHaveBeenCalled()
    })
  })
})
