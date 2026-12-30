import { useCallback } from 'react'

import { useTranslation } from '../../../hooks/useTranslation'
import { APP_MESSAGES } from '../../../i18n/app'
import { writeResult } from '../../../utils/statusBar'
import { MapArea } from '../../MapArea'
import { TerritoryDialogs } from '../../TerritoriesPanel'
import { useRelayedResults } from '../hooks/useRelayedResults'
import { useStatusZones } from '../hooks/useStatusZones'

import { DocBarPanel } from './DocBarPanel'
import { Dock } from './Dock'
import { InertToolRail } from './InertToolRail'
import { OpenMapAppBar } from './OpenMapAppBar'
import { Shell } from './Shell'
import { StatusRow } from './StatusRow'

import type { EditorProps } from '../editorProps'
import type { ReactNode } from 'react'

/**
 * The editor once someone is signed in (CARTO-535) and a map is open (CARTO-536 — with none, the start screen): the
 * shell filled, with the map in its zone and the status bar in its row, and who is signed in at the top bar's right end.
 *
 * **Why this is a component rather than JSX in `main.tsx`.** The status bar's node has to be reachable from two
 * places — the shell renders it, the map writes into it — so something has to hold a ref across both, and a ref needs
 * a component. `main.tsx` cannot: it is a module, not a component, and declaring one there is what Fast Refresh cannot
 * reload (`react-refresh/only-export-components`). It is the binding of the shell/view/binding split
 * (`react-canvas-and-panels`): it knows there is a store and which zone takes what, and holds no layout of its own.
 *
 * The status `<p>` is rendered **after** the canvas in tree order, so its ref is attached after the
 * canvas's. That is safe and worth stating once: nothing reads `statusRef.current` until a pointer
 * moves, which is long after the commit that fills both.
 * @param props - the store, how to load, the names, and the relay for messages from outside React
 * @param props.store - the store the canvas draws from and every panel reads
 * @param props.load - how to fetch and bake the backdrop, handed to the map
 * @param props.style - the colours and sizes the painter reads
 * @param props.heading - the page's `<h1>`, placed by the shell inside the canvas landmark
 * @param props.onOpen - opens the *Open…* dialogue, called by the top bar
 * @param props.onSave - saves the map open, called by the top bar's `[Save]`
 * @param props.onSaveAs - opens the *Save as…* dialogue, called by the top bar
 * @param props.onSaveCopy - saves a copy, called by the top bar
 * @param props.onBakeTexture - saves the map and computes it ahead for the atlas, called by the menu bar
 * @param props.onNewMap - opens « Nouvelle carte », called by the menu bar
 * @param props.onCloseMap - closes the map, back to the start screen, called by the menu bar
 * @param props.onCopy - copies what is selected, called by the menu bar
 * @param props.onPaste - pastes what the clipboard holds, called by the menu bar
 * @param props.onSelectAll - selects every point of the territory selected, called by the menu bar
 * @param props.onCopySheet - copies the territory selected's sheet alone, called by the menu bar
 * @param props.mapName - the map open's name, for the top bar
 * @param props.history - the canvas's undo and redo, for the document bar's buttons
 * @param props.imageDesk - the reference images' pixels, and where the canvas tells the middle of the screen
 * @param props.colours - where the territories' colours come from, for the canvas and the panels
 * @param props.wikidata - where the territory form reads Wikidata from
 * @param props.results - messages from outside React, written into the result zone
 * @param props.account - who is signed in, for the top bar's right end
 * @returns the shell, filled where there is something to put in it
 */
export function SignedInEditor({
  store,
  load,
  style,
  heading,
  history,
  imageDesk,
  colours,
  wikidata,
  results,
  account,
  // The top bar's gestures, the map's name and the clipboard — onNewMap, onOpen, onCloseMap, onSave, onSaveAs,
  // onSaveCopy, onBakeTexture, onOpenImage, onCopy, onPaste, onSelectAll, onCopySheet, mapName — handed on as they are.
  ...bar
}: Omit<EditorProps, 'session' | 'start'> & { account: ReactNode }) {
  // Store
  const year = store((state) => state.document.year)
  const docked = store((state) => state.panelLayout.docked.length)
  const dockWidth = store((state) => state.panelLayout.dockWidth)

  // Context
  const app = useTranslation(APP_MESSAGES)

  // Refs
  const { status, action, result: resultRef, feature } = useStatusZones()

  // Handlers
  // The same across renders: the panels are memoised on it (`DockedPanel`).
  const handleResult = useCallback(
    (message: string | null) => {
      writeResult(resultRef.current, message)
    },
    [resultRef]
  )

  // Effects
  useRelayedResults(results, resultRef)

  // Render
  return (
    <Shell
      heading={heading}
      appbar={<OpenMapAppBar {...bar} {...{ store, history, account }} onResult={results.say} />}
      docbar={<DocBarPanel {...bar} store={store} history={history} />}
      canvas={
        <MapArea
          {...{ store, load, style }}
          label={app('mapLabel', { year: String(year) })}
          statusRef={status}
          actionRef={action}
          resultRef={resultRef}
          featureRef={feature}
          {...{ colours, history, imageDesk }}
        />
      }
      rail={<InertToolRail store={store} colours={colours} />}
      dock={<Dock store={store} colours={colours} onResult={handleResult} />}
      status={<StatusRow action={action} result={resultRef} position={status} feature={feature} />}
      dialogues={<TerritoryDialogs store={store} onResult={handleResult} wikidata={wikidata} />}
      dockWidth={docked === 0 ? null : dockWidth}
    />
  )
}
