/**
 * « Importer des territoires… » where no map is open — the sign-in and the start screens, whose bars show it greyed: the
 * dialogue lives with the map open (`SignedInEditor`, CARTO-736), so a call here is declined and said, never silent.
 */
export function importWithoutMap(): void {
  console.warn(
    '[Cartographer] « Importer des territoires » declined: no map is open to import into.'
  )
}
