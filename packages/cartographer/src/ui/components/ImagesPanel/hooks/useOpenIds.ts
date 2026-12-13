import { useState } from 'react'

/**
 * The images whose settings are open under their row (EHA-705): a set, and the toggle of one.
 * @returns the set, and the toggle
 */
export function useOpenIds(): { openIds: ReadonlySet<string>; onToggle: (id: string) => void } {
  // State
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set())

  // Return
  return {
    openIds,
    onToggle: (id) => {
      setOpenIds((held) => {
        const next = new Set(held)
        if (!next.delete(id)) next.add(id)
        return next
      })
    },
  }
}
