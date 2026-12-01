import { Card } from '@fubaritico/react'

/** What the band needs. */
export interface FrameBandProps {
  /** Its id, which names the window. */
  id: string
  /** Its text; none, no band. */
  title: string | undefined
}

/**
 * The frame's dark band, its title — none when the frame has no title (the list of the centuries names itself,
 * ATLAS-609).
 * @param props - its id and text
 * @param props.id - its id
 * @param props.title - its text, or none
 * @returns the band, or nothing
 */
export function FrameBand({ id, title }: Readonly<FrameBandProps>) {
  // Render
  if (title === undefined) return null
  return (
    <Card.Header id={id} className="fr-band">
      {title}
    </Card.Header>
  )
}
