import { useState } from 'react'

import { LoadingPicture } from './LoadingPicture'

import type { LoadingPicture as Picture } from '../../../state/atlasStore'

/** What the pictures take. */
export interface LoadingPicturesProps {
  /** The pictures drawn for this visit; none when their manifest could not be read. */
  pictures: readonly Picture[]
  /** The index of the picture shown. */
  shown: number
}

/**
 * The loading screen's pictures (ATLAS-523, the dev, 2026-12-03: « une composition en fondu de 3, 4 images »): laid one
 * over the other, the one shown fading in over the one before (`LoadingPicture`). **Under them a backdrop** (the dev,
 * same day: a darker parchment, « un léger dégradé … un peu moiré »), which is what shows while a picture arrives, and
 * in its place when none can be shown — no manifest, or a file that failed. The credit of the picture shown, for an
 * artist's work, in its corner — never the credit of a picture that failed, which the reader cannot see (review
 * QUAL-001). Its look in `ui/styles/loading-screen.css`.
 *
 * A decoration: hidden from a screen reader, which hears what the screen is from the screen itself.
 * @param props - the pictures and which is shown
 * @param props.pictures - the pictures
 * @param props.shown - the index of the one shown
 * @returns the pictures over their backdrop
 */
export function LoadingPictures({ pictures, shown }: Readonly<LoadingPicturesProps>) {
  // State
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())

  // Derived
  const showing = pictures[shown]
  const credit = showing === undefined || failed.has(showing.id) ? undefined : showing.credit

  // Handlers
  const onFailed = (id: string): void => {
    setFailed((before) => new Set([...before, id]))
  }

  // Render
  return (
    <div className="atlas-loading-screen__pictures" aria-hidden="true">
      {pictures.map((picture, index) => (
        <LoadingPicture
          key={picture.id}
          picture={picture}
          shown={index === shown}
          first={index === 0}
          failed={failed.has(picture.id)}
          onFailed={onFailed}
        />
      ))}
      {credit === undefined ? null : <p className="atlas-loading-screen__credit">{credit}</p>}
    </div>
  )
}
