import { useCmsChannel } from '../../hooks/useCmsChannel'

import { OpenMapSync } from './internal/OpenMapSync'

import type { CartographerStoreHook } from '../../../state/store'

/**
 * The whole map brought to the same values as the CMS (CARTO-842): every difference listed, field by field, the side
 * picked for all of them or one by one. Open while the store says so; nothing online, where the chrome reaches no CMS.
 * @param props - the store
 * @param props.store - the store
 * @returns the dialogue, or nothing
 */
export function SyncMapDialog({ store }: { store: CartographerStoreHook }) {
  // Store
  const open = store((state) => state.mapSync)

  // Store actions
  const close = store((state) => state.closeMapSync)

  // Context
  const channel = useCmsChannel()

  // Render
  if (!open || channel.mode === 'online') return null
  return <OpenMapSync store={store} channel={channel} onClose={close} />
}
