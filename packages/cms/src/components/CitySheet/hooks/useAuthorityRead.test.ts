// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useAuthorityRead } from './useAuthorityRead'

/**
 * A read held until the test answers it.
 * @returns the read, and how to answer it
 */
function deferred() {
  let answer: (value: number[]) => void = () => undefined
  const read = () =>
    new Promise<number[]>((resolve) => {
      answer = resolve
    })
  return {
    read,
    answer: (value: number[]) => {
      answer(value)
    },
  }
}

// One read for every render, as the sheet's memo hands it: a new one at each render would read again forever
const failing = () => Promise.reject(new Error('disk'))

describe('useAuthorityRead', () => {
  it('says nothing to read, then its answer', async () => {
    const { result, rerender } = renderHook(({ read }) => useAuthorityRead(read, 'x'), {
      initialProps: { read: null as (() => Promise<number[]>) | null },
    })
    expect(result.current).toEqual({ kind: 'none' })
    rerender({ read: () => Promise.resolve([12]) })
    await waitFor(() => {
      expect(result.current).toEqual({ kind: 'read', value: [12] })
    })
  })

  it('drops the answer of a read left behind, arriving after the newer one (review QUAL-001)', async () => {
    const older = deferred()
    const newer = deferred()
    const { result, rerender } = renderHook(({ read }) => useAuthorityRead(read, 'x'), {
      initialProps: { read: older.read },
    })
    rerender({ read: newer.read })
    await act(async () => {
      newer.answer([1400])
      await Promise.resolve()
    })
    await act(async () => {
      older.answer([1100])
      await Promise.resolve()
    })
    expect(result.current).toEqual({ kind: 'read', value: [1400] })
  })

  it('says a failed read, and logs it with what was read', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { result } = renderHook(() => useAuthorityRead(failing, 'the chain'))
    await waitFor(() => {
      expect(result.current).toEqual({ kind: 'failed' })
    })
    expect(error).toHaveBeenCalledWith('[CMS] the chain could not be read', expect.any(Error))
    error.mockRestore()
  })
})
