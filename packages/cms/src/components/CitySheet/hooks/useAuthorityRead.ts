import { useEffect, useState } from 'react'

/** What the sheet knows of a read at its year. */
export type AuthorityRead<T> =
  /** Nothing to read: no year, or nothing chosen. */
  | { kind: 'none' }
  /** Being read. */
  | { kind: 'loading' }
  /** Read. */
  | { kind: 'read'; value: T }
  /** The read failed: said under the field and in the console. */
  | { kind: 'failed' }

/**
 * A read of the elements « sous l'autorité de » at the sheet's year, again whenever what it depends on changes — the
 * newest only: an answer for a year left behind is dropped.
 * @param read - the read, or `null` when there is nothing to read
 * @param what - what is read, for the console
 * @returns what is known
 */
export function useAuthorityRead<T>(
  read: (() => Promise<T>) | null,
  what: string
): AuthorityRead<T> {
  const [known, setKnown] = useState<AuthorityRead<T>>({ kind: 'none' })

  useEffect(() => {
    let current = true
    if (read === null) {
      setKnown({ kind: 'none' })
      return undefined
    }
    setKnown({ kind: 'loading' })
    read().then(
      (value) => {
        if (current) setKnown({ kind: 'read', value })
      },
      (error: unknown) => {
        if (!current) return
        console.error(`[CMS] ${what} could not be read`, error)
        setKnown({ kind: 'failed' })
      }
    )
    return () => {
      current = false
    }
  }, [read, what])

  return known
}
