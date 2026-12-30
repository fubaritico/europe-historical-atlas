"""Which territory of a map a city sheet of the export votes for — the one reading corridor.py, partition.py and
terres_libres.py share (CMS-784: three copies of it still climbed the chain of titles)."""


def territory_of(city, by_territory, by_wikidata):
    """The territory a sheet belongs to: its holder's, else the nearest drawn territory above it in its chain.

    :param city: a sheet of the export's year file (`ContentCity`, `packages/core/src/data/contentFormat.ts`).
    :param by_territory: the map's territory ids by the number of their CMS territory.
    :param by_wikidata: the map's territory ids by their Wikidata id.
    :returns: the territory's id, or None when neither the holder nor its chain is drawn.
    """
    holder = city.get('holder') or {}
    if holder.get('territory') in by_territory:
        return by_territory[holder['territory']]
    if holder.get('wikidata') in by_wikidata:
        return by_wikidata[holder['wikidata']]
    for reading in city.get('chain') or []:
        for step in reading['territories']:  # from the city's own territory up: the nearest lord drawn wins
            if step.get('territory') in by_territory:
                return by_territory[step['territory']]
    return None
