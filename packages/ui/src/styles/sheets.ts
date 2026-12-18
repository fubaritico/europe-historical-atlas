/**
 * The interface's style sheets, in the order the cascade needs (ATLAS-519): the design system's tokens, the three faces
 * of lot B (self-hosted, OFL-1.1, each file fetched only when a glyph needs it), the atlas's theme over the tokens —
 * after them, so it wins — and the interface's own rules. Imported once, by the composition root.
 *
 * **The design system's components sheet (`@fubaritico/styles`) came with its first component**, the loading bar's
 * `ProgressBar` (ATLAS-522, 28/11), before the theme so the theme's tokens win. It weighed 18 kB gzipped of CSS that
 * holds the first paint (measured on the built site, 24/11).
 *
 * **The networks (`networks.css`)** come before the bar's sheet, which places them and hides them in the short bar.
 * **The site's pages (`page.css`, ATLAS-616)** come after the bar's sheet: their text roles, separators, title band,
 * legend, link-buttons and footer, and the page that holds them.
 *
 * **The loading screen (`loading-screen.css`, ATLAS-523)** comes after the pages': it lays the pages' title band
 * without the site's bar over it.
 *
 * **The windows' frame (`frame.css`, the component `Frame`) comes last**: its pieces are the atlas's own drawings
 * (`ui/svg/frame/`, a folder per variant), dressing the design system's `Card` and `Button`.
 */
import '@fubaritico/tokens/css'
import '@fubaritico/styles'
import '@fontsource/cinzel/400.css'
import '@fontsource/cinzel/500.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/eb-garamond/400.css'
import '@fontsource/eb-garamond/400-italic.css'
import '@fontsource/im-fell-english/400.css'
import '@fontsource/im-fell-english/400-italic.css'
import './theme.css'
import './interface.css'
import './logo.css'
import './networks.css'
import './site.css'
import './page.css'
import './loading-screen.css'
import './frame.css'
