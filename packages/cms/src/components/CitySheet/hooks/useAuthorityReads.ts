import { useDocumentEvents } from '@payloadcms/ui'
import { useMemo } from 'react'

import { idsWhere } from '../../../authorityElements/idsWhere'
import { readChain, readCovered } from '../utils/readAuthority'

import { useAuthorityRead } from './useAuthorityRead'

import type { AuthorityRead } from './useAuthorityRead'
import type { NamedReading } from '../../../authorityElements/authorityEndpoints'
import type { Say } from '../utils/say'
import type { Where } from 'payload'

/** Offered while the territories covered are read, or could not be: none — the save's rule would refuse a guess. */
const NONE: Where = idsWhere([])

/** The collections whose save, in a drawer opened from the sheet, changes what the field offers and its chain. */
const AUTHORITY_SLUGS: readonly string[] = ['authority-elements', 'territories']

/** What « Sous l'autorité de » shows: the territories it offers, why it offers none, and the chain. */
export interface AuthorityReads {
  /** The territories offered — the same object while the ids do not change. */
  readonly only: Where
  /** The sentence of a failed read, or of a year no territory covers; `null` otherwise. */
  readonly problem: string | null
  /** The chain of the territory chosen. */
  readonly chain: AuthorityRead<NamedReading[]>
}

/** Where the reads are made, and for what. */
export interface AuthorityQuestion {
  /** The API's root. */
  readonly api: string
  /** The sheet's year, `null` before it is typed. */
  readonly year: number | null
  /** The territory chosen, `null` for none. */
  readonly territory: number | string | null
  /** The content language the chain's names are read in. */
  readonly contentLocale: string
}

/**
 * The reads of « Sous l'autorité de » at the sheet's year: the territories an element covers, and the chain of the one
 * chosen — again whenever the year, the territory or the language changes, and once an element or a territory is saved
 * in a drawer (review ARCH-002: Payload reports a save in a nested drawer through `useDocumentEvents`).
 * @param question - the API's root, the year, the territory and the language
 * @param say - the translator
 * @returns what the field offers, its problem, and the chain
 */
export function useAuthorityReads(question: AuthorityQuestion, say: Say): AuthorityReads {
  const { api, year, territory, contentLocale } = question
  const { mostRecentUpdate } = useDocumentEvents()
  const saved =
    mostRecentUpdate !== null && AUTHORITY_SLUGS.includes(mostRecentUpdate.entitySlug)
      ? mostRecentUpdate.updatedAt
      : null

  // Each read rebuilt only when what it depends on changes; `saved` asks for a new read and is not read itself
  const coveredRead = useMemo(
    () => (year === null ? null : () => readCovered(api, year)),
    [api, year, saved]
  )
  const chainRead = useMemo(
    () =>
      year === null || territory === null
        ? null
        : () => readChain(api, territory, year, contentLocale),
    [api, year, territory, contentLocale, saved]
  )
  const covered = useAuthorityRead(coveredRead, 'the territories covered at the sheet’s year')
  const chain = useAuthorityRead(chainRead, 'the chain of the territory chosen')
  const ids = covered.kind === 'read' ? covered.value : null
  const only = useMemo((): Where => (ids === null ? NONE : idsWhere(ids)), [ids])

  // A read that failed, or a year no territory covers, is said as an error under the field — the help stays the help
  const problem =
    covered.kind === 'failed'
      ? say('authorityCoveredFailed')
      : covered.kind === 'read' && covered.value.length === 0 && year !== null
        ? say('authorityNoneCovered', { year: String(year) })
        : null
  return { only, problem, chain }
}
