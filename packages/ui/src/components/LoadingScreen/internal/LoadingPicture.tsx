import clsx from 'clsx'

import type { LoadingPicture as Picture } from '../../../state/atlasStore'

/** What one picture takes. */
export interface LoadingPictureProps {
  /** The picture. */
  picture: Picture
  /** Whether it is the one faded in. */
  shown: boolean
  /** Whether it is the first drawn, fetched before the others. */
  first: boolean
  /** Whether its file failed — then it is off the screen. */
  failed: boolean
  /**
   * Its file could not be loaded.
   * @param id - the picture's name
   * @returns nothing
   */
  onFailed: (id: string) => void
}

/**
 * One picture of the loading screen: its formats, the lightest first, for the browser to take the first it reads and
 * the width the screen needs; cropped to fill its space around its focus (`object-position`). A file that fails is said
 * in the console and taken off the screen — never the browser's broken image over the backdrop, which shows in its
 * place.
 * @param props - the picture, whether it is shown, whether it is the first
 * @param props.picture - the picture
 * @param props.shown - whether it is faded in
 * @param props.first - whether it is fetched first
 * @param props.failed - whether its file failed
 * @param props.onFailed - told when its file fails
 * @returns the picture; nothing once its file failed
 */
export function LoadingPicture({
  picture,
  shown,
  first,
  failed,
  onFailed,
}: Readonly<LoadingPictureProps>) {
  // Handlers
  const onError = (): void => {
    console.warn(
      `[atlas] the loading screen's picture « ${picture.id} » could not be loaded; its backdrop shows instead`
    )
    onFailed(picture.id)
  }

  // Render
  if (failed) return null
  return (
    <picture className={clsx('atlas-loading-screen__picture', { 'is-shown': shown })}>
      <source type="image/avif" srcSet={picture.avif} sizes="100vw" />
      <source type="image/webp" srcSet={picture.webp} sizes="100vw" />
      <img
        src={picture.src}
        alt=""
        decoding="async"
        fetchPriority={first ? 'high' : 'low'}
        style={{ objectPosition: picture.position }}
        onError={onError}
      />
    </picture>
  )
}
