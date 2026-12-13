import { GearButton } from './GearButton'
import { LockButton } from './LockButton'
import { RemoveButton } from './RemoveButton'

import type { ImageListProps } from '../imageListProps'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * The three buttons at the end of an image's row, tight together (the dev, 2026-12-13): its lock (CARTO-708), its gear
 * (EHA-705) and its bin.
 * @param props - the image and what the buttons do
 * @param props.image - the image
 * @param props.open - whether its settings are open
 * @param props.gearOff - whether its gear is off
 * @param props.onToggleLock - the lock was pressed
 * @param props.onToggleSettings - the gear was pressed
 * @param props.onRemove - the bin was pressed
 * @returns the three buttons, three cells of the row
 */
export function RowTools({
  image,
  open,
  gearOff,
  onToggleLock,
  onToggleSettings,
  onRemove,
}: Pick<ImageListProps, 'onToggleLock' | 'onToggleSettings' | 'onRemove'> & {
  image: ReferenceImage
  open: boolean
  gearOff: boolean
}) {
  // Derived
  const { id, name } = image

  // Handlers
  const handleLock = () => {
    onToggleLock(id)
  }
  const handleGear = () => {
    onToggleSettings(id)
  }
  const handleRemove = () => {
    onRemove(id)
  }

  // Render
  return (
    <>
      <LockButton
        name={name}
        locked={image.locked === true}
        off={image.hidden === true}
        onToggle={handleLock}
      />
      <GearButton name={name} open={open} off={gearOff} onToggle={handleGear} />
      <RemoveButton name={name} onRemove={handleRemove} />
    </>
  )
}
