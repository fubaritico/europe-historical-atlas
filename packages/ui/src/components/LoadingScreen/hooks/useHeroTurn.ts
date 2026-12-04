import { useCallback, useEffect, useRef, useState } from 'react'

import { HERO_TEMPLATES, composeHero } from '@europe-historical-atlas/core/data/heroes'

import type { LoadingPicture } from '../../../state/atlasStore'
import type { HeroComposition } from '@europe-historical-atlas/core/data/heroes'

/**
 * The least time a hero stays before the next fades in, in milliseconds — so a fast network does not flicker (H6 of
 * `files/plans/atlas/interstitial-heroes.md`); a number to tune on sight.
 */
export const HERO_TURN_FLOOR_MS = 4000

/** How many heroes a visit composes (H7, the dev, 2026-12-03: « faut compter 3 héros »). */
const HEROES_PER_VISIT = 3

/** The heroes of the visit and which is shown. */
export interface HeroTurn {
  /** The heroes composed so far, in their order — up to {@link HEROES_PER_VISIT}. */
  readonly heroes: readonly HeroComposition[]
  /**
   * The visit's number, rising each time its heroes start again (new pictures, a change of the reader's setting) — the
   * key their elements are laid under, so nothing of an earlier visit's heroes outlives it.
   */
  readonly visit: number
  /** The index of the hero shown. */
  readonly shown: number
  /**
   * A hero is ready: every fragment of it decoded, or failed. Bound to the visit it was handed in: a late answer of an
   * earlier visit's hero is not taken for this visit's.
   * @param index - its index
   * @returns nothing
   */
  readonly settled: (index: number) => void
}

/** Which heroes of a visit are ready. */
interface Readiness {
  /** The visit's number. */
  readonly visit: number
  /** The indices of its heroes ready: every fragment decoded, or failed. */
  readonly heroes: ReadonlySet<number>
}

/**
 * A new hero at random from the pictures, leaving aside the fragments given while others suffice.
 * @param pictures - the pictures
 * @param avoid - the fragments to leave aside
 * @returns the hero; `null` when no template can be filled
 */
function compose(
  pictures: readonly LoadingPicture[],
  avoid: readonly string[]
): HeroComposition | null {
  return composeHero(HERO_TEMPLATES, pictures, avoid, Math.random)
}

/**
 * The visit's heroes as they start: the page's first (or one composed now, when the page composed none), then the next,
 * composed at once so it is prepared while the first is shown — none when the reader asked for less motion.
 * @param pictures - the pictures
 * @param first - the page's first hero
 * @param still - whether the screen stays still
 * @returns the heroes
 */
function startingHeroes(
  pictures: readonly LoadingPicture[],
  first: HeroComposition | null,
  still: boolean
): HeroComposition[] {
  const opening = first ?? compose(pictures, [])
  if (opening === null) return []
  if (still) return [opening]
  const next = compose(pictures, opening.fragments)
  return next === null ? [opening] : [opening, next]
}

/**
 * The hero that comes after the one shown: the next composed, or, once the visit's heroes are all composed, the next of
 * them in turn.
 * @param count - how many heroes are composed
 * @param shown - the index of the one shown
 * @returns its index — past the last when the next is not composed yet
 */
function nextOf(count: number, shown: number): number {
  return count >= HEROES_PER_VISIT ? (shown + 1) % count : shown + 1
}

/**
 * The heroes once one more is shown: the next composed at once, leaving the shown one's fragments aside — until the
 * visit has its heroes.
 * @param heroes - the heroes so far
 * @param shown - the index of the hero now shown
 * @param pictures - the pictures
 * @returns the heroes, one more when one was composed
 */
function withNextComposed(
  heroes: readonly HeroComposition[],
  shown: number,
  pictures: readonly LoadingPicture[]
): readonly HeroComposition[] {
  const showing = heroes[shown]
  if (heroes.length >= HEROES_PER_VISIT || showing === undefined) return heroes
  const composed = compose(pictures, showing.fragments)
  return composed === null ? heroes : [...heroes, composed]
}

/**
 * Which hero of the loading screen is shown (ATLAS-626, H5–H7): the visit's first at once; each next composed while the
 * one before is shown, and faded in only once all its fragments are ready, **at least {@link HERO_TURN_FLOOR_MS} after
 * the one before** — so the turn lasts the time the next took to be ready, never less than the floor (H6). Three heroes
 * a visit, then they turn again in their order, already ready. **Still when the reader asked for less motion**: the
 * first hero stays, and no other is composed.
 * @param pictures - every picture of the screen; new pictures start the visit's heroes again
 * @param first - the first hero the page composed; `null` when it composed none
 * @param still - whether the screen stays still
 * @returns the heroes, the one shown, and how to say one is ready
 */
export function useHeroTurn(
  pictures: readonly LoadingPicture[],
  first: HeroComposition | null,
  still: boolean
): HeroTurn {
  // Refs
  const shownAt = useRef(0)

  // State
  const [source, setSource] = useState({ pictures, first, still })
  const [heroes, setHeroes] = useState<readonly HeroComposition[]>(() =>
    startingHeroes(pictures, first, still)
  )
  const [shown, setShown] = useState(0)
  const [visit, setVisit] = useState(0)
  const [ready, setReady] = useState<Readiness>({ visit: 0, heroes: new Set() })

  // New pictures or a new setting start the visit again (React's « storing information from previous renders »).
  if (source.first !== first || source.pictures !== pictures || source.still !== still) {
    setSource({ pictures, first, still })
    setHeroes(startingHeroes(pictures, first, still))
    setShown(0)
    setVisit(visit + 1)
    setReady({ visit: visit + 1, heroes: new Set() })
  }

  // Derived
  const next = nextOf(heroes.length, shown)
  const nextReady = !still && next !== shown && ready.heroes.has(next)

  // Handlers
  const settled = useCallback(
    (index: number): void => {
      setReady((before) =>
        before.visit !== visit || before.heroes.has(index)
          ? before
          : { visit, heroes: new Set([...before.heroes, index]) }
      )
    },
    [visit]
  )

  // Effects
  useEffect(() => {
    shownAt.current = performance.now()
  }, [shown, source])

  useEffect(() => {
    if (!nextReady) return
    const wait = Math.max(0, shownAt.current + HERO_TURN_FLOOR_MS - performance.now())
    const timer = window.setTimeout(() => {
      setShown(next)
      setHeroes((before) => withNextComposed(before, next, pictures))
    }, wait)
    return () => {
      window.clearTimeout(timer)
    }
  }, [nextReady, next, pictures])

  // Return
  return { heroes, visit, shown, settled }
}
