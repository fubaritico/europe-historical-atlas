import { useEffect } from 'react'

/**
 * Open the line an address's anchor names, and bring it into view (ATLAS-678, scenario 18: « the page opens on Knin,
 * unfolded »): a city of the pages of sources is a line that unfolds on its proofs (`details`), and a link to it — from
 * the contradictions, the search, the map — ends with its anchor. The browser scrolls to an anchor by itself only
 * when the page is loaded whole; after a navigation of the router it does not, and it never unfolds anything.
 *
 * An anchor that names nothing on the page does nothing: the page is read from its top, as any other.
 * @param hash - the address's anchor with its « # », as the router's location gives it — empty when it has none
 */
export function useOpenAnchored(hash: string): void {
  // Effects
  useEffect(() => {
    if (hash.length < 2) return
    const anchored = document.getElementById(decodeURIComponent(hash.slice(1)))
    if (anchored === null) return
    const fold =
      anchored instanceof HTMLDetailsElement ? anchored : anchored.querySelector('details')
    if (fold !== null) fold.open = true
    anchored.scrollIntoView()
  }, [hash])
}
