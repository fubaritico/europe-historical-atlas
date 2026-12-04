import { useState } from 'react'

import { Hero } from './Hero'

import type { LoadingPicture } from '../../../state/atlasStore'
import type { HeroComposition } from '@europe-historical-atlas/core/data/heroes'

/** What the heroes take. */
export interface HeroesProps {
  /** The visit's heroes composed so far. */
  heroes: readonly HeroComposition[]
  /** The index of the hero shown. */
  shown: number
  /** Every picture of the screen; none when the page held none it could read. */
  pictures: readonly LoadingPicture[]
  /**
   * A hero is ready.
   * @param index - its index
   * @returns nothing
   */
  onSettled: (index: number) => void
}

/**
 * The loading screen's heroes (ATLAS-626): laid one over the other, the one shown on top, fading in over the one before,
 * which stays whole until it is covered (`Hero`, `loading-screen.css`). **Under them a backdrop** (ATLAS-523, the dev, 2026-12-03: a darker parchment, « un léger dégradé … un peu
 * moiré »), which shows while a hero arrives, and in its place when none can be shown — no pictures, or files that
 * failed. The credit of the portrait shown (H9), in its corner — never the credit of a picture that failed, which the
 * reader cannot see (review QUAL-001 of ATLAS-523); a hero of maps only has none. Its look in
 * `ui/styles/loading-screen.css`.
 *
 * A decoration: hidden from a screen reader, which hears what the screen is from the screen itself.
 * @param props - the heroes, which is shown, the pictures
 * @param props.heroes - the heroes composed so far
 * @param props.shown - the index of the one shown
 * @param props.pictures - every picture of the screen
 * @param props.onSettled - told when a hero is ready
 * @returns the heroes over their backdrop
 */
export function Heroes({ heroes, shown, pictures, onSettled }: Readonly<HeroesProps>) {
  // State
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())

  // Derived
  const credit = heroes[shown]?.fragments
    .filter((id) => !failed.has(id))
    .map((id) => pictures.find((picture) => picture.id === id)?.credit)
    .find((each) => each !== undefined)

  // Handlers
  const onFailed = (id: string): void => {
    setFailed((before) => new Set([...before, id]))
  }

  // Render
  return (
    <div className="atlas-loading-screen__pictures" aria-hidden="true">
      {heroes.map((composition, index) => (
        <Hero
          key={`${String(index)}-${composition.template}-${composition.fragments.join('-')}`}
          composition={composition}
          index={index}
          pictures={pictures}
          shown={index === shown}
          failed={failed}
          onFailed={onFailed}
          onSettled={onSettled}
        />
      ))}
      {credit === undefined ? null : <p className="atlas-loading-screen__credit">{credit}</p>}
    </div>
  )
}
