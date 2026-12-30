import { paintOrder } from '../data/paintOrder'
import { claimHoldsTogether } from '../data/yearFormat'

import type { YearDocument } from '../data/yearDocument'

/**
 * What is wrong with a document that no operation should have produced — said, never skipped.
 *
 * **Every consumer of a document has a branch for these**, and each one used to skip the bad entry in
 * silence: the scene drops an index past the anchor table, the fills drop a claim whose territory has no
 * colour. Skipping is right for painting — a frame is not the place to throw — and wrong as the only
 * answer, because nothing then tells anyone. The dev's rule, 2026-10-11: *"on ne peut pas se permettre de
 * laisser les choses sans message."* So the faults are listed here, once, and the caller reports them.
 * @param doc - the document to check
 * @returns one sentence per fault, empty when the document is sound
 */
export function documentFaults(doc: YearDocument): string[] {
  const faults: string[] = []
  const territories = new Set(doc.territories.map((territory) => territory.id))
  for (const claim of doc.claims) {
    if (!territories.has(claim.territory)) {
      faults.push(`a claim names "${claim.territory}", which the registry does not hold`)
    }
    for (const ring of claim.rings) {
      const outside = ring.filter((index) => index < 0 || index >= doc.anchors.length)
      if (outside.length > 0) {
        faults.push(
          `a ring of "${claim.territory}" points past the anchor table: ${outside.join(', ')}`
        )
      }
    }
    // The open positions are kept in step with the rings by `outlines.ts`; one naming no ring is a writer that was not.
    if (!claimHoldsTogether(claim)) {
      faults.push(
        `the open outlines of "${claim.territory}" name ${(claim.open ?? []).join(', ')}, against ${String(claim.rings.length)} rings, or a ring is under its floor`
      )
    }
  }
  // Painted last rather than lost (`paintOrder`), and said here once per version, not per frame.
  const looped = paintOrder(doc.territories).looped
  if (looped.length > 0) {
    faults.push(`homage forms a loop through ${looped.map((id) => `"${id}"`).join(', ')}`)
  }
  return faults
}
