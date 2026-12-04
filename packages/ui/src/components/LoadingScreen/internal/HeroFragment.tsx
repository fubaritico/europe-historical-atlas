import { fadeMask, slotSizes } from '@europe-historical-atlas/core/data/heroes'

import type { LoadingPicture } from '../../../state/atlasStore'
import type { HeroSlot } from '@europe-historical-atlas/core/data/heroes'
import type { CSSProperties, SyntheticEvent } from 'react'

/** What one fragment of a hero takes. */
export interface HeroFragmentProps {
  /** Its picture. */
  picture: LoadingPicture
  /** The place of the template it lies in. */
  slot: HeroSlot
  /** Whether it belongs to the visit's first hero, fetched before the others. */
  first: boolean
  /**
   * Its file is loaded and decoded: it can be shown at once.
   * @param id - the picture's name
   * @returns nothing
   */
  onDecoded: (id: string) => void
  /**
   * Its file could not be loaded.
   * @param id - the picture's name
   * @returns nothing
   */
  onFailed: (id: string) => void
}

/**
 * Write a share as a CSS percentage.
 * @param share - the share
 * @returns « 35% »
 */
function percent(share: number): string {
  return `${String(Math.round(share * 1000) / 10)}%`
}

/**
 * Where a slot lies in the band, how it is enlarged and turned, and how it fades — its template's numbers as CSS.
 * @param slot - the slot
 * @returns its style
 */
function slotStyle(slot: HeroSlot): CSSProperties {
  const mask = slot.fade === undefined ? undefined : fadeMask(slot.fade)
  return {
    left: percent(slot.left),
    width: percent(slot.width),
    transform: `scale(${String(slot.scale)}) rotate(${String(slot.rotate)}deg)`,
    top: percent(slot.top),
    height: percent(slot.height),
    ...(mask === undefined ? {} : { maskImage: mask, WebkitMaskImage: mask }),
  }
}

/**
 * One fragment of a hero (ATLAS-626): its picture laid in its template's place, enlarged, turned and faded into what
 * lies under it; its formats, the lightest first, asked for at the width its place draws it at — the width the page's
 * preload asked for (`slotSizes`) —, cropped around its focus. Said ready once **decoded**, so the hero fades in whole.
 * A file that fails is said in the console and told up to the heroes, which take it off the screen in every hero and the credit — the backdrop
 * shows in its place (ATLAS-523).
 * @param props - the picture, its place, whether its hero is the first, and what to tell
 * @param props.picture - the picture
 * @param props.slot - its place
 * @param props.first - whether its hero is the visit's first
 * @param props.onDecoded - told when it is ready to be shown
 * @param props.onFailed - told when its file fails
 * @returns the fragment
 */
export function HeroFragment({
  picture,
  slot,
  first,
  onDecoded,
  onFailed,
}: Readonly<HeroFragmentProps>) {
  // Derived
  const sizes = slotSizes(slot)

  // Handlers
  const onLoad = (event: SyntheticEvent<HTMLImageElement>): void => {
    // A file that loaded and cannot be decoded is said; the browser draws it as it can, and the hero is not held back.
    event.currentTarget.decode().then(
      () => {
        onDecoded(picture.id)
      },
      (error: unknown) => {
        console.warn(
          `[atlas] the loading screen's picture « ${picture.id} » could not be decoded ahead; shown as it comes`,
          error
        )
        onDecoded(picture.id)
      }
    )
  }
  const onError = (): void => {
    console.warn(
      `[atlas] the loading screen's picture « ${picture.id} » could not be loaded; its backdrop shows instead`
    )
    onFailed(picture.id)
  }

  // Render
  return (
    <picture className="atlas-loading-screen__fragment" style={slotStyle(slot)}>
      <source type="image/avif" srcSet={picture.avif} sizes={sizes} />
      <source type="image/webp" srcSet={picture.webp} sizes={sizes} />
      <img
        src={picture.src}
        alt=""
        decoding="async"
        fetchPriority={first ? 'high' : 'low'}
        style={{ objectPosition: picture.position }}
        onLoad={onLoad}
        onError={onError}
      />
    </picture>
  )
}
