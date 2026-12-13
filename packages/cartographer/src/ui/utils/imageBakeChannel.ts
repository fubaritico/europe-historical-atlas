import { createContext } from 'react'

/**
 * « Cuire » an image, by its id (CARTO-702): what the composition root hands the Images panel, which never learns how a
 * file is painted or kept. `null` without a provider — the hook that reads it refuses that, a wiring fault.
 */
export const ImageBakeContext = createContext<((id: string) => void) | null>(null)
