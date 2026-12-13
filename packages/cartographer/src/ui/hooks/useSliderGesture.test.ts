import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useSliderGesture } from './useSliderGesture'

/*
 * A slider's gesture: each move a preview, one step at the release — and none when no preview was taken.
 */

describe('useSliderGesture', () => {
  describe('happy path', () => {
    it('records once, at the release, a gesture whose previews were taken', () => {
      const commit = vi.fn()
      const { result } = renderHook(() => useSliderGesture(() => true, commit))
      result.current.onMove(10)
      result.current.onMove(20)
      result.current.onEnd()
      expect(commit).toHaveBeenCalledOnce()
    })
  })

  describe('edge cases', () => {
    it('records nothing for a release with no move', () => {
      const commit = vi.fn()
      const { result } = renderHook(() => useSliderGesture(() => true, commit))
      result.current.onEnd()
      expect(commit).not.toHaveBeenCalled()
    })

    it('records nothing for a drag the store refused all along', () => {
      const commit = vi.fn()
      const { result } = renderHook(() => useSliderGesture(() => false, commit))
      result.current.onMove(10)
      result.current.onMove(20)
      result.current.onEnd()
      expect(commit).not.toHaveBeenCalled()
    })
  })
})
