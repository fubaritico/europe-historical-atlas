import { Button } from '@fubaritico/react/Button'
import { Card } from '@fubaritico/react/Card'
import { ColorField } from '@fubaritico/react/ColorField'
import { ColorPicker } from '@fubaritico/react/ColorPicker'
import { IconButton } from '@fubaritico/react/IconButton'
import { Input } from '@fubaritico/react/Input'

import { ErrorBoundary } from '../components/ErrorBoundary'
import { TerritoryForm } from '../components/TerritoryForm'
import { TerritoryList } from '../components/TerritoryList'
import { TerritoryStackMenu } from '../components/TerritoryStackMenu'
import { ToolRail } from '../components/ToolRail'
import { EMPTY_DRAFT, RANKS } from '../utils/territoryDraft'

import { BarIconCandidates } from './BarIconCandidates'
import { BrokenZone } from './BrokenZone'
import { IconSharpness } from './IconSharpness'
import { StartIconCandidates } from './StartIconCandidates'
import { StartScreenPlate } from './StartScreenPlate'

import type { WorkbenchEntry } from './Workbench'
import type { TerritoryRow } from '../utils/territoryRows'

/** Territories a new one could owe homage to, as the suzerain list offers them. */
const SUZERAINS = [
  { value: 'hre', label: 'Holy Roman Empire' },
  { value: 'byzantium', label: 'Byzantine Empire' },
]

/** A chosen colour for the colour plates — a mid blue, far from both the accent and the warning ink. */
const BLUE = { h: 214, s: 62, v: 68, a: 1 }

/** The form's callbacks, inert: a plate is looked at, not submitted. */
const INERT = {
  onField: () => undefined,
  onColour: () => undefined,
  onForceShortName: () => undefined,
  onShowName: () => undefined,
  onShowInAtlas: () => undefined,
  onSubmit: () => undefined,
  onCancel: () => undefined,
  onUseWikidata: () => undefined,
  wikidata: { kind: 'none' } as const,
}

/**
 * Every plate on the workbench, in the order they are listed.
 *
 * A plate mounts one piece of the chrome on literal data — never the store, never the backdrop — so it
 * can be looked at the second it is saved. Add one whenever a piece of the chrome has a state worth
 * judging on its own: an empty form, a filled one, an error.
 */
/** {Territories}' rows for the plate: two groups and a vassal, front first (s16). */
const PLATE_ROWS: TerritoryRow[] = [
  {
    id: 'hre',
    name: 'Holy Roman Empire',
    rank: 'empire',
    dates: '962–1806',
    colour: '#c29646',
    hasGround: true,
    depth: 0,
    suzerainName: null,
    wikidata: null,
  },
  {
    id: 'fr-couronne',
    name: 'Reaume de France',
    rank: 'kingdom',
    dates: '987–',
    colour: '#54719b',
    hasGround: true,
    depth: 0,
    suzerainName: null,
    wikidata: null,
  },
  {
    id: 'aq',
    name: 'Duchy of Aquitaine',
    rank: 'duchy',
    dates: '–',
    colour: '#6f8a52',
    hasGround: true,
    depth: 1,
    suzerainName: 'Reaume de France',
    wikidata: null,
  },
  {
    id: 'pl',
    name: 'Kingdom of Poland',
    rank: 'kingdom',
    dates: '1025–',
    colour: '#b8554a',
    hasGround: false,
    depth: 0,
    suzerainName: null,
    wikidata: null,
  },
]

export const WORKBENCH_ENTRIES: readonly WorkbenchEntry[] = [
  {
    id: 'fields',
    title: 'Fields',
    note: "The design system's Input after the fineness pass (styles/editor-chrome.css): design/chrome.css's proportions — 22px fields, 12px type, labels left and dimmed, nothing rounded. Buttons are still raw: they come last.",
    render: () => (
      <div style={{ display: 'grid', gap: 12 }}>
        <Input label="Name" placeholder="Kingdom of France" />
        <Input label="Exists from" defaultValue="987" />
        <Input
          label="Id"
          defaultValue="fr-couronne"
          message="This id is already taken in 1100."
          messageType="error"
        />
        <Input label="Wikidata id" placeholder="Q…" disabled />
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Button variant="secondary">Cancel</Button>
          <Button>OK</Button>
        </div>
      </div>
    ),
  },
  {
    id: 'dialog',
    title: 'Dialog',
    note: "A dialogue as the Modal composes it — a Card with a header, a body and a footer — drawn after Illustrator's Document Setup: a title bar in the fill and ink of the fields, title centred and bold. Mounted without the Modal shell, which would take the whole window.",
    width: 360,
    render: () => (
      <Card>
        <Card.Header>
          New territory
          <IconButton icon="XMark" aria-label="Close" />
        </Card.Header>
        <Card.Body>
          <Input label="Name" placeholder="Kingdom of France" />
          <Input label="Exists from" defaultValue="987" />
          <Input label="Wikidata id" placeholder="Q…" />
        </Card.Body>
        <Card.Footer align="end">
          <Button variant="secondary">Cancel</Button>
          <Button>OK</Button>
        </Card.Footer>
      </Card>
    ),
  },
  {
    id: 'colour-field',
    title: 'Colour field',
    note: "The design system's ColorField alone, between two Inputs so the label column and the 22px line can be compared — its row wider since 0.10.0 by the copy and paste buttons. Top: automatic, as the form opens. Bottom: a colour chosen.",
    width: 340,
    render: () => (
      <div style={{ display: 'grid', gap: 10 }}>
        <Input label="Name" defaultValue="Reaume de France" />
        <ColorField label="Colour" defaultValue={null} nullable density="compact" />
        <ColorField label="Colour" defaultValue={BLUE} nullable density="compact" />
        <Input label="Wikidata id" placeholder="Q…" />
      </div>
    ),
  },
  {
    id: 'colour-field-open',
    title: 'Colour field, open',
    note: 'The popover opened from the start, so the panel is judged against the field it hangs from without clicking. Escape or a click outside closes it; reload to bring it back.',
    width: 340,
    render: () => (
      <div style={{ display: 'grid', gap: 10 }}>
        <Input label="Suzerain" placeholder="none" />
        <ColorField label="Colour" defaultValue={BLUE} nullable density="compact" defaultOpen />
      </div>
    ),
  },
  {
    id: 'colour-picker',
    title: 'Colour picker, flat',
    note: "The panel the popover holds, laid flat — area, hue, the colour / automatic choice, the hex and its copy and paste (0.10.0) — to tune it without the popover's positioning in the way.",
    width: 340,
    render: () => <ColorPicker defaultValue={BLUE} nullable density="compact" />,
  },
  {
    id: 'territory-list',
    title: 'Territories list',
    note: "{Territories}' list after design/01: a subhead naming the year and the count, one 24px row per territory — swatch, name, the no-outline chip, rank and dates — as the tree of groups, front first, Aquitaine a vassal of France (s16). Reaume de France is the target. Click a row, or focus the list and use the arrows and Enter.",
    render: () => (
      <div className="workbench__panel">
        <TerritoryList
          year={1100}
          targetId="fr-couronne"
          onChoose={() => undefined}
          choice={[]}
          onChooseWith={() => undefined}
          onNarrow={() => undefined}
          onMenu={() => undefined}
          onEdit={() => undefined}
          onRestack={() => undefined}
          rows={PLATE_ROWS}
          search={['', () => undefined]}
        />
      </div>
    ),
  },
  {
    id: 'territory-stack-menu',
    title: 'Stacking menu',
    note: "A {Territories} row's menu (s16), opened at a point: Edit properties…, Copy, Copy the sheet, the paste named after the clipboard (CARTO-345), then the four Arrange commands, Bring to Front and Bring Forward disabled — the territory is already at the front among its siblings. The design system's Menu, placed by our shell.",
    width: 300,
    render: () => (
      <div className="workbench__panel" style={{ height: 220 }}>
        <TerritoryStackMenu
          name="Reaume de France"
          at={{ x: 40, y: 40 }}
          moves={{ front: false, forward: false, backward: true, back: true }}
          onChoose={() => undefined}
          onEdit={() => undefined}
          onSync={() => undefined}
          onCopy={() => undefined}
          onCopySheet={() => undefined}
          paste={{
            label: 'Coller la fiche de Republic of Venice sur Reaume de France…',
            enabled: true,
          }}
          onPaste={() => undefined}
          onClose={() => undefined}
        />
      </div>
    ),
  },
  {
    id: 'error-zone',
    title: 'A zone that failed',
    note: 'What an ErrorBoundary shows in place of a zone whose render threw — a panel, a bar, a menu: what failed, the error’s own words, centred both ways (the dev’s call, 2026-10-21). Framed at a panel’s size.',
    width: 280,
    render: () => (
      <div className="workbench__zone">
        <ErrorBoundary zone="dock">
          <BrokenZone />
        </ErrorBoundary>
      </div>
    ),
  },
  {
    id: 'error-zone-retry',
    title: 'The map that failed, with « Retry »',
    note: 'The canvas zone’s fallback: « Retry » remounts it, which reloads and re-bakes the backdrop (a couple of seconds) and redraws the document from the store — nothing drawn is lost. Here the zone fails again, so the fallback comes back.',
    width: 480,
    render: () => (
      <div className="workbench__zone workbench__zone--map">
        <ErrorBoundary zone="map" retry>
          <BrokenZone />
        </ErrorBoundary>
      </div>
    ),
  },
  {
    id: 'error-zone-bar',
    title: 'A bar that failed',
    note: 'The app bar, the document bar and the status bar are 24 to 30 px high: their fallback takes one line, the error’s words cut short and whole on hover. Framed at the app bar’s 30 px.',
    width: 480,
    render: () => (
      <div className="workbench__zone workbench__zone--bar">
        <ErrorBoundary zone="status-bar" compact>
          <BrokenZone />
        </ErrorBoundary>
      </div>
    ),
  },
  {
    id: 'start-screen',
    title: 'Start screen',
    note: 'What the Cartographer shows signed in with no map open (CARTO-536), over three literal maps — the automatic save left to Open….',
    width: 1200,
    render: () => <StartScreenPlate />,
  },
  {
    id: 'start-icons',
    title: 'Icons — the start screen',
    note: '« Nouvelle carte… » and « Ouvrir… », three proposals each (CARTO-536): every glyph at 16 px, at 32 px, and in place before its label. The dev chose B for « Nouvelle carte… » and A for « Ouvrir… » (2026-11-25), now in `icons/startIcons.tsx`.',
    width: 760,
    render: () => <StartIconCandidates />,
  },
  {
    id: 'bar-icons',
    title: 'Icons — the action bar',
    note: "The bar's plus, minus and trash, two ways, each in a 26 × 24 box on whole pixels as the bar will hold it: the dev's pixel drawing moved onto whole pixels, and the same traced with the tools' 1.4 round stroke. The tools above, for consistency.",
    width: 320,
    render: () => <BarIconCandidates />,
  },
  {
    id: 'icon-sharpness',
    title: 'Icons — sharpness',
    note: "Each glyph at 18 px, never scaled: today's 1.4 stroke beside the proposal — a 1 px stroke, every straight segment on a half pixel, as the cursors are drawn. The header's + is the design system's, scaled to 12 px. Judge on the screen the editor runs on.",
    width: 640,
    render: () => <IconSharpness />,
  },
  {
    id: 'tool-rail',
    title: 'Tool rail',
    note: "Illustrator's Tools panel, narrowed to three: the white arrow, the Pen, the hand. The Pen is in hand; its corner triangle says it heads a group — hold it, right-click it, or press → on it. The swatch is the aimed-at territory's colour.",
    width: 300,
    render: () => (
      <div className="workbench__rail">
        <ToolRail
          tool="draw"
          onSelect={() => undefined}
          swatch={{ name: 'Reaume de France', colour: '#54719b', picked: null }}
          onColour={() => undefined}
          penMode="free"
          onPenMode={() => undefined}
        />
      </div>
    ),
  },
  {
    id: 'tool-rail-group',
    title: 'Tool rail, Pen group open',
    note: "The Pen's hidden tools, as Illustrator lists them: the square marks the one in use, the key in brackets. Following the coast and following a river are both there.",
    width: 300,
    render: () => (
      <div className="workbench__rail">
        <ToolRail
          tool="draw"
          onSelect={() => undefined}
          swatch={null}
          onColour={() => undefined}
          initiallyOpen="draw"
          penMode="free"
          onPenMode={() => undefined}
        />
      </div>
    ),
  },
  {
    id: 'territory-form',
    title: 'Territory form',
    note: '[+ New territory] opens this, inside the Modal. Empty: nothing typed, every list on none.',
    width: 360,
    render: () => (
      <TerritoryForm
        title="New territory"
        draft={EMPTY_DRAFT}
        errors={{}}
        suzerains={SUZERAINS}
        territories={[]}
        ranks={RANKS}
        rankWarnings={[]}
        atlasBox={null}
        territoryProposals={[]}
        addToCms={null}
        {...INERT}
      />
    ),
  },
  {
    id: 'territory-form-refused',
    title: 'Territory form, refused',
    note: 'OK pressed with an id the year already holds and a year that is not a number: each message sits under its own field. The short name is forced: its box ticked.',
    width: 360,
    render: () => (
      <TerritoryForm
        title="New territory"
        draft={{
          ...EMPTY_DRAFT,
          name: 'Reaume de France',
          shortName: 'France',
          forceShortName: true,
          id: 'fr-couronne',
          idEdited: true,
          rank: 'kingdom',
          status: 'country',
          existsFrom: '98a',
          suzerain: null,
          wikidata: 'Q70972',
        }}
        errors={{ id: 'idTaken', existsFrom: 'notAYear' }}
        suzerains={SUZERAINS}
        territories={[]}
        ranks={RANKS}
        rankWarnings={[]}
        atlasBox={null}
        territoryProposals={[]}
        addToCms={null}
        {...INERT}
      />
    ),
  },
  {
    id: 'territory-form-colour',
    title: 'Territory form, colour chosen',
    note: 'Colour taken off automatic: the swatch shows it and the hex reads it. Press the swatch to judge the compact popover against the fields — it opens above, as it does inside the Modal.',
    width: 360,
    render: () => (
      <TerritoryForm
        title="New territory"
        draft={{
          ...EMPTY_DRAFT,
          name: 'Reaume de France',
          id: 'reaume-de-france',
          colour: { h: 214, s: 62, v: 68, a: 1 },
        }}
        errors={{}}
        suzerains={SUZERAINS}
        territories={[]}
        ranks={RANKS}
        rankWarnings={[]}
        atlasBox={{ shown: false }}
        territoryProposals={[]}
        addToCms={null}
        {...INERT}
      />
    ),
  },
]
