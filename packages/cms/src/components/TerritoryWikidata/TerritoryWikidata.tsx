'use client'

import { Button } from '@payloadcms/ui'

import { useTerritoryFields } from './hooks/useTerritoryFields'
import { useTerritoryItem } from './hooks/useTerritoryItem'
import { ItemFacts } from './internal/ItemFacts'
import { proposalsOf } from './utils/proposals'

import type { NotASubject } from '@europe-historical-atlas/core/data/wikidataSubject'

/** What an item that is no territory is called — the Cartographer's words. */
const NOT_A_TERRITORY: Readonly<Record<NotASubject, string>> = {
  category: 'une catégorie de Wikipédia',
  disambiguation: 'une page d’homonymie',
  list: 'une liste de Wikipédia',
  person: 'une personne',
}

/**
 * Under a territory's Wikidata id, what Wikidata says of it (CMS-803; the dev, 2026-12-25): its name, what it is, its
 * dates, its Wikipedia articles — as the Cartographer's form of a territory does. Two kingdoms of Poland bear one name, and
 * only the item tells 1300–1320 from 1386–1569. The search by the name is beside the name (`TerritorySearch`).
 *
 * **It proposes, it never writes**: a field changes on « Reprendre » alone, and the base on « Save ».
 * @returns the block
 */
export function TerritoryWikidata() {
  const { wikidata, held, take } = useTerritoryFields()
  const { reading, retry } = useTerritoryItem(wikidata)

  return (
    <div className="field-type territory-wikidata">
      <div role="status">
        {reading.kind === 'reading' && <p>Lecture de Wikidata…</p>}
        {reading.kind === 'failed' && (
          <p className="territory-wikidata__error">{reading.message}</p>
        )}
        {reading.kind === 'found' && reading.item.notASubject !== null && (
          <p className="territory-wikidata__error">
            {reading.item.wikidata} est {NOT_A_TERRITORY[reading.item.notASubject]}, pas un
            territoire : vérifiez l’identifiant.
          </p>
        )}
      </div>
      {reading.kind === 'failed' && (
        <Button buttonStyle="secondary" size="small" margin={false} onClick={retry}>
          Réessayer
        </Button>
      )}
      {reading.kind === 'found' && (
        <ItemFacts
          asked={String(wikidata).trim()}
          item={reading.item}
          proposals={reading.item.notASubject === null ? proposalsOf(held, reading.item) : []}
          onTake={take}
        />
      )}
    </div>
  )
}
