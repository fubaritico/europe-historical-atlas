/**
 * A territory's name with the name the map gives its territory (the dev, 2026-11-16): « royaume de France (France) ».
 * Since CARTO-780 a chain's steps are territories, named as the CMS names them — no person, no dates to keep apart.
 * @param name - the territory's name, as the export gives it
 * @param mapName - the name the map gives its territory, `null` when the map draws none
 * @returns the territory's name, with the map's name when there is one
 */
export function withMapName(name: string, mapName: string | null): string {
  return mapName === null ? name : `${name} (${mapName})`
}
