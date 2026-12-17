import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useStatusWriters } from './useStatusWriters'

/**
 * Four zones of the status bar, each an element.
 * @returns the refs
 */
function zones() {
  return {
    statusRef: { current: document.createElement('span') },
    actionRef: { current: document.createElement('span') },
    resultRef: { current: document.createElement('span') },
    featureRef: { current: document.createElement('span') },
  }
}

describe('useStatusWriters', () => {
  describe('happy path', () => {
    it('writes what a gesture did into the result zone', () => {
      const refs = zones()
      const { result } = renderHook(() => useStatusWriters(refs))
      result.current.handleResult('Done')
      expect(refs.resultRef.current.textContent).toContain('Done')
    })
  })

  describe('variants', () => {
    // CARTO-336: a new writer restarted the canvas, 3.6 s each time a panel entered or left the column
    it('hands the same four writers from one render to the next', () => {
      const refs = zones()
      const { result, rerender } = renderHook(() => useStatusWriters(refs))
      const first = result.current
      rerender()
      expect(result.current.handleHover).toBe(first.handleHover)
      expect(result.current.handleAction).toBe(first.handleAction)
      expect(result.current.handleResult).toBe(first.handleResult)
      expect(result.current.handleFeature).toBe(first.handleFeature)
    })
  })

  // L3, L4: N/A — four writers over the status bar's own functions, which have their tests

  describe('edge cases', () => {
    it('writes nothing, and throws nothing, into a zone not mounted', () => {
      const refs = { ...zones(), resultRef: { current: null } }
      const { result } = renderHook(() => useStatusWriters(refs))
      expect(() => {
        result.current.handleResult('Done')
      }).not.toThrow()
    })
  })
})
