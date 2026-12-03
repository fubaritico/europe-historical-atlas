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
 * The band at the top of a page of the site (ATLAS-616, lot B's `.band`, plates 16 to 18), in two parts with white
 * between them (the dev, 2026-12-03): the title's part — two rules, the page's title in spaced capitals on a dark strip
 * (`__strip`, the theme « lot 2 (b) », the loading screen's band, plate 1), two rules —, then the decorative part, a
 * frieze of beads (`__decor`).
 * @param props - the title, and how it is drawn
 * @param props.title - the title, as it is read
 * @param props.lettering - the title, as it is drawn
 * @returns the band
 */
export function TitleBand({ title, lettering }: Readonly<TitleBandProps>) {
  // Render
  return (
    <div className="atlas-title-band">
      <div className="atlas-title-band__heading">
        <Separator variant="double" />
        <div className="atlas-title-band__strip">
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
        </div>
        <Separator variant="double" />
      </div>
      <div className="atlas-title-band__decor">
        <Separator variant="frieze" />
      </div>
    </div>
  )
}
