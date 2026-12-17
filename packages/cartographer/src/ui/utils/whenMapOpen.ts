/**
 * A command that needs a map open, as the start screen has none (CARTO-536): run with the map's session when there is
 * one, declined in the console otherwise — the menus grey it there, so only a key reaches it (the dev's table, CARTO-535:
 * on the start screen, ‹cmd+O› alone).
 * @param session - the map's session, asked at each run — `null` on the start screen, and once a map that could not be
 *   opened whole was closed (CARTO-600)
 * @param command - the command's name, for the console
 * @param run - what it does with the session
 * @returns the command
 */
export function whenMapOpen<T>(
  session: () => T | null,
  command: string,
  run: (session: T) => void
): () => void {
  return () => {
    const now = session()
    if (now !== null) {
      run(now)
      return
    }
    console.warn(`[Cartographer] ${command} declined: no map is open`)
  }
}
