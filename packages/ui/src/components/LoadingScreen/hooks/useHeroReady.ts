import { useEffect, useRef } from 'react'

import type { HeroComposition } from '@europe-historical-atlas/core/data/heroes'

/**
 * Follow a hero's fragments until it is ready (ATLAS-626): each decoded, or failed — a failed fragment is ready as it
 * is, off the screen, whether it fails in this hero or failed in one before. Says it once, and measures how long it
 * took from the hero's mounting as a `performance` entry, « atlas:hero N », for the browser's tools (« Fast 4G » before
 * closing a change).
 * @param composition - the hero's composition
 * @param index - its index in the visit
 * @param failed - the pictures whose file failed
 * @param onSettled - told once it is ready, with its index
 * @returns what a fragment calls once decoded, with its picture's name
 */
export function useHeroReady(
  composition: HeroComposition,
  index: number,
  failed: ReadonlySet<string>,
  onSettled: (index: number) => void
): (id: string) => void {
  // Refs
  const start = useRef<number | null>(null)
  const ready = useRef(new Set<string>())
  const told = useRef(false)

  // Handlers
  const report = (id: string): void => {
    ready.current.add(id)
    if (told.current || ready.current.size < new Set(composition.fragments).size) return
    told.current = true
    if (start.current !== null)
      performance.measure(`atlas:hero ${String(index + 1)}`, {
        start: start.current,
        end: performance.now(),
      })
    onSettled(index)
  }

  // Effects
  useEffect(() => {
    start.current = performance.now()
  }, [])

  useEffect(() => {
    composition.fragments.filter((id) => failed.has(id)).forEach(report)
  })

  // Return
  return report
}
