'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import { useEffect, useId, useRef } from 'react'

import { useTerritorySequence } from './hooks/useTerritorySequence'
import { AddElement } from './internal/AddElement'
import { AttachCities } from './internal/AttachCities'
import { CitiesUnder } from './internal/CitiesUnder'
import { ElementSequence } from './internal/ElementSequence'
import { UnreadableElements } from './internal/UnreadableElements'

import type { ReactNode } from 'react'

import './territorySequence.css'

/** What the sequence is and how it works, said under its title (the dev, 2026-12-23). */
const ABOUT =
  'Les suzerains de ce territoire au fil du temps : un élément par suzerain, avec son année de début et, si on la connaît, son année de fin. Sans fin connue, un élément dure jusqu’au début du suivant. Un espace vide sur la frise est une période où l’on ne sait pas. Cliquez sur une barre, ou sur « Modifier », pour ouvrir l’élément et le corriger.'

/**
 * What a read shows: that it runs, its failure, or its rows.
 * @param answer - the answer, `null` while it is read
 * @param show - draws the rows
 * @returns what to show
 */
function shown<T>(
  answer: { ok: true; rows: T[] } | { ok: false; message: string } | null,
  show: (rows: T[]) => ReactNode
): ReactNode {
  if (answer === null) return <p className="field-description">Lecture…</p>
  if (!answer.ok)
    return (
      <p className="territory-sequence__error" role="alert">
        {answer.message}
      </p>
    )
  return show(answer.rows)
}

/**
 * The blocks of a saved territory.
 * @param props - the territory
 * @param props.territory - its id
 * @returns its sequence, and its cities
 */
function SavedTerritory({ territory }: { territory: number | string }) {
  const { elements, cities, reload } = useTerritorySequence(territory)
  // One set of ids a block: a territory opened in a drawer over its own page renders it twice (review A11Y-001)
  const ids = useId()
  const title = useRef<HTMLHeadingElement>(null)
  const removed = useRef(false)

  // Effects
  // The line removed held the focus: once the list is read again without it, the focus goes to the block's title
  useEffect(() => {
    if (!removed.current) return
    removed.current = false
    title.current?.focus()
  }, [elements])

  // Handlers
  const handleRemove = () => {
    removed.current = true
    reload()
  }

  // Derived
  const proposedYear = cities?.ok === true ? (cities.rows.at(-1)?.year ?? null) : null

  // Render
  return (
    <div className="field-type territory-sequence">
      <section aria-labelledby={`${ids}-sequence`}>
        <h3 id={`${ids}-sequence`} ref={title} tabIndex={-1}>
          Sous l’autorité de
        </h3>
        <p className="field-description territory-sequence__about">{ABOUT}</p>
        {shown(elements, (rows) => (
          <ElementSequence elements={rows} onChange={reload} onRemove={handleRemove} />
        ))}
        {elements?.ok === true && <UnreadableElements ids={elements.unreadable} />}
        <AddElement territory={territory} onCreate={reload} />
      </section>
      <section aria-labelledby={`${ids}-cities`}>
        <h3 id={`${ids}-cities`}>Les villes sous son autorité</h3>
        {shown(cities, (rows) => (
          <CitiesUnder cities={rows} />
        ))}
        <AttachCities territory={territory} proposedYear={proposedYear} onAttached={reload} />
      </section>
    </div>
  )
}

/**
 * On a territory's page (CMS-777; the dev, 2026-12-22): its dated sequence « sous l'autorité de » — the frieze, its
 * elements, « Ajouter un élément » — and the cities under its authority. Shown once the territory is saved.
 * @returns the blocks, or the sentence that asks to save first
 */
export function TerritorySequence() {
  const { id } = useDocumentInfo()
  if (id === undefined)
    return (
      <p className="field-description">
        Enregistrez d’abord le territoire : sa séquence « sous l’autorité de » et ses villes se
        saisissent ensuite ici.
      </p>
    )
  // Keyed, so another territory's page never shows the rows of the one before
  return <SavedTerritory key={id} territory={id} />
}
