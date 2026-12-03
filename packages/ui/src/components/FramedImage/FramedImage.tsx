import clsx from 'clsx'

import { Frame } from '../Frame'

/** What a framed picture takes. */
export interface FramedImageProps {
  /** The picture's address — on the site's own origin (its security policy allows no other). */
  src: string
  /** What it shows, for a reader who cannot see it. */
  alt: string
  /** A class for the caller's layout — its margins. */
  className?: string
}

/**
 * A picture in the atlas's frame (ATLAS-616, plate 16's still of the map): the frame « Entrelacs », two rules, its body
 * holding the picture 6 px off them, cut to 16 by 8 (`page.css`). The frame only dresses: it has no title and no button.
 * @param props - the picture, its description and the caller's class
 * @param props.src - its address
 * @param props.alt - what it shows
 * @param props.className - the caller's class
 * @returns the framed picture
 */
export function FramedImage({ src, alt, className }: Readonly<FramedImageProps>) {
  // Render
  return (
    <Frame variant="entrelacs" className={clsx('atlas-framed-image', className)}>
      <img className="atlas-framed-image__image" src={src} alt={alt} />
    </Frame>
  )
}
