/**
 * The map's opening, followed to its end (CARTO-600, the dev, 2026-12-17: « tant que c'est en train de s'ouvrir, tu
 * peux pas utiliser les menus de la barre du haut … s'il y a un problème à l'ouverture, alors modal, petit message,
 * OK, la carte ne s'ouvre pas, les menus se réactivent »).
 *
 * A map opens in two parts that run side by side: its file read from disk, and its backdrop prepared. The opening is
 * settled when both are, well or not. A failed read is already said by the year's session, in the error dialogue; a
 * failed backdrop is said here, in the same dialogue. **A map that cannot be opened whole is not shown** (the dev, same
 * day: « si elle ne peut pas être rendue complètement, on ne peut pas la voir »): either failing closes it, the start
 * screen under the dialogue.
 */

/** What following the opening needs. */
export interface MapOpeningDeps {
  /** The map's file read, resolving either way — the year's session reports its own failures. */
  read: Promise<unknown>
  /** The backdrop prepared, rejecting when it failed. */
  backdrop: Promise<unknown>
  /**
   * Whether the map was read and opened, asked once the read is settled.
   * @returns `false` when its read failed or was refused
   */
  opened: () => boolean
  /** Close the map that could not be opened whole: the start screen. */
  close: () => void
  /**
   * Say the map opening, or settled.
   * @param opening - whether it is still opening
   */
  setOpening: (opening: boolean) => void
  /** Say the backdrop failed, in the error dialogue. */
  backdropFailed: () => void
}

/**
 * Say the map opening now, and settled once its file is read and its backdrop prepared — the map closed **as soon as**
 * either fails: a file refused in a second is not left on screen for the ten of the backdrop's bake.
 * @param deps - the two parts, and where to say it
 * @returns once the opening is settled
 */
export async function followMapOpening(deps: MapOpeningDeps): Promise<void> {
  deps.setOpening(true)
  const state = { closed: false }
  const fail = (): void => {
    if (state.closed) return
    state.closed = true
    deps.close()
    deps.setOpening(false)
  }
  const read = deps.read.then(
    () => {
      if (!deps.opened()) fail()
    },
    (error: unknown) => {
      // The session resolves either way, by its contract: a rejection is a defect, said loudly, the map closed.
      console.error('[Cartographer] the map’s read threw, against its contract:', error)
      fail()
    }
  )
  const backdrop = deps.backdrop.then(
    () => undefined,
    () => {
      // Its own error is logged where it failed (`preparedBackdrop`). Said here unless the map is closed already: the
      // dialogue then holds the reason it closed, which this would replace.
      if (!state.closed) deps.backdropFailed()
      fail()
    }
  )
  await Promise.all([read, backdrop])
  if (!state.closed) deps.setOpening(false)
}
