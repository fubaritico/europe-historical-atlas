import { use } from 'react'

import { ImageBakeContext } from '../utils/imageBakeChannel'

/**
 * How the Images panel bakes an image (CARTO-702).
 * @returns the command the composition root provided
 * @throws {Error} when no provider is above — a wiring fault, said loudly
 */
export function useImageBake(): (id: string) => void {
  // Context
  const bake = use(ImageBakeContext)

  // Guards
  if (bake === null)
    throw new Error('[Cartographer] no ImageBakeContext above this component — a wiring fault')

  // Return
  return bake
}
