import { AtlasText } from '../AtlasText'
import { Separator } from '../Separator'

/** What a title band takes. */
export interface TitleBandProps {
  /** The page's title, as it is read — the page's one `h1`. */
  title: string
  /**
   * The title as it is drawn, when it differs: lot B writes « L'λtlλs » so Cinzel's capitals draw the atlas's Λ (plate
   * 16). Shown, and hidden from a screen reader, which reads `title`. None, `title` is drawn.
   */
  lettering?: string
}

/**
 * The band at the top of a page of the site (ATLAS-616, lot B's `.band`, plates 16 to 18): two rules, the page's title
 * in spaced capitals, two rules, a frieze of beads.
 * @param props - the title, and how it is drawn
 * @param props.title - the title, as it is read
 * @param props.lettering - the title, as it is drawn
 * @returns the band
 */
export function TitleBand({ title, lettering }: Readonly<TitleBandProps>) {
  // Render
  return (
    <div className="atlas-title-band">
      <Separator variant="double" />
      <AtlasText variant="title" as="h1" className="atlas-title-band__title">
        {lettering === undefined ? (
          title
        ) : (
          <>
            <span className="atlas-visually-hidden">{title}</span>
            <span aria-hidden="true">{lettering}</span>
          </>
        )}
      </AtlasText>
      <Separator variant="double" />
      <Separator variant="frieze" />
    </div>
  )
}
