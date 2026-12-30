import type { StateCreator } from 'zustand'

/**
 * Where the panels are — CARTO-342 (the dev, 2026-11-02: *"draggable, resizable, magnetised to the right column, like
 * in Illustrator"*; `files/plans/cartographer/panels-dock.md`): which are docked in the right column and in what order,
 * which float over the window and where, how wide the column is, how tall a docked panel is.
 *
 * **Out of the undo line, like the layers**: moving a panel changes what the author sees, never the year. **Written on
 * release only**: a drag in progress moves the panel by its style, never through the store (`rules/troubleshooting.md`).
 */

/** The panels of the dock, in their opening order. */
export const PANEL_IDS = [
  'territories',
  'line',
  'overrides',
  'layers',
  'cities',
  'images',
  'envelope',
  'transform',
] as const

/** One of {@link PANEL_IDS}. */
export type PanelId = (typeof PANEL_IDS)[number]

/** A rectangle in CSS pixels of the window. */
export interface PanelRect {
  /** From the window's left edge. */
  readonly x: number
  /** From the window's top edge. */
  readonly y: number
  /** Its width. */
  readonly width: number
  /** Its height. */
  readonly height: number
}

/** How the panels are laid out. */
export interface PanelLayout {
  /** The panels docked in the column, top to bottom. A panel not listed here floats. */
  readonly docked: readonly PanelId[]
  /** Each floating panel's rectangle. */
  readonly floating: Readonly<Partial<Record<PanelId, PanelRect>>>
  /** The column's width, in CSS pixels. */
  readonly dockWidth: number
  /** A docked panel's height when the author set one; otherwise it takes its content's, `{Territories}` what is left. */
  readonly heights: Readonly<Partial<Record<PanelId, number>>>
}

/** The column's width at opening — the design's `--dock-w`. */
export const DEFAULT_DOCK_WIDTH = 280

/** The narrowest and widest the column may be made. */
export const DOCK_WIDTH_RANGE = { min: 200, max: 640 } as const

/**
 * A column width kept within {@link DOCK_WIDTH_RANGE}, in whole pixels — one rule for the drag, the store and a kept
 * layout (review ARCH-004).
 * @param width - in CSS pixels
 * @returns the width the column takes
 */
export function clampDockWidth(width: number): number {
  return Math.round(Math.min(DOCK_WIDTH_RANGE.max, Math.max(DOCK_WIDTH_RANGE.min, width)))
}

/** Every panel docked, in the opening order, at the design's width. */
export const DEFAULT_PANEL_LAYOUT: PanelLayout = {
  docked: PANEL_IDS,
  floating: {},
  dockWidth: DEFAULT_DOCK_WIDTH,
  heights: {},
}

/** The lists whose filter text the store holds — `{Territories}`' and `{Cities}`'. */
export type FilteredList = 'territories' | 'cities'

/** The panels' state. */
export interface PanelsState {
  /** Where the panels are. */
  panelLayout: PanelLayout
  /**
   * What is typed in each list's filter — held here rather than in the list (CARTO-427, the dev, 2026-11-13: *"when I
   * reload the Cartographer, it remembers the zoom, the position, the filters"*), so the page's storage can keep it.
   */
  listQueries: Readonly<Record<FilteredList, string>>
  /**
   * The floating panels from the back to the front (CARTO-710): the last one activated — clicked, focused, floated or
   * resized — is the last here and drawn over the others. Not part of the kept layout: a reload starts them level.
   */
  panelFront: readonly PanelId[]
  /**
   * The docked panel open (CARTO-336, the dev: *"on ne va pas avoir cinquante panneaux ouverts"*): the other docked
   * panels are folded on their head. When it is not docked — floated, or never docked — the column's first panel is
   * the open one ({@link openDocked}). Not part of the kept layout: a reload opens `{Territories}`.
   */
  openPanel: PanelId
}

/** What may be done to the panels. */
export interface PanelsActions {
  /**
   * Take a panel out of the column, or move it while it floats.
   * @param id - the panel
   * @param rect - where it floats
   */
  floatPanel: (id: PanelId, rect: PanelRect) => void
  /**
   * Dock a panel in the column, at a place — from the column itself (a move in the stack) or from the window.
   * @param id - the panel
   * @param index - its place among the docked panels once docked, from 0
   */
  dockPanel: (id: PanelId, index: number) => void
  /**
   * Set the column's width, kept within {@link DOCK_WIDTH_RANGE}.
   * @param width - in CSS pixels
   */
  setDockWidth: (width: number) => void
  /**
   * Set a docked panel's height.
   * @param id - the panel
   * @param height - in CSS pixels
   */
  setPanelHeight: (id: PanelId, height: number) => void
  /**
   * Install a whole layout — the one kept from the last session.
   * @param layout - the layout
   */
  setPanelLayout: (layout: PanelLayout) => void
  /**
   * Set what is typed in a list's filter.
   * @param list - the list
   * @param query - the text
   */
  setListQuery: (list: FilteredList, query: string) => void
  /**
   * Bring a panel in front of the other floating panels — clicked or focused, like a window made active. Nothing is
   * written when it is already in front, so a click inside a front panel renders nothing, nor when it is docked.
   * @param id - the panel
   */
  bringPanelToFront: (id: PanelId) => void
  /**
   * Open a docked panel, the other docked panels folding on their head (CARTO-336).
   * @param id - the panel
   */
  openDockedPanel: (id: PanelId) => void
}

/** The slice: the layout, and the ways to change it. */
export type PanelsSlice = PanelsState & PanelsActions

/**
 * A layout with a panel docked at a place, wherever it was.
 * @param layout - the layout before
 * @param id - the panel
 * @param index - its place once docked
 * @returns the layout after
 */
export function withPanelDocked(layout: PanelLayout, id: PanelId, index: number): PanelLayout {
  const others = layout.docked.filter((docked) => docked !== id)
  const at = Math.max(0, Math.min(others.length, Math.round(index)))
  const floating = Object.fromEntries(
    Object.entries(layout.floating).filter(([floated]) => floated !== id)
  ) as PanelLayout['floating']
  return { ...layout, docked: [...others.slice(0, at), id, ...others.slice(at)], floating }
}

/**
 * A layout with a panel floating at a rectangle, wherever it was.
 * @param layout - the layout before
 * @param id - the panel
 * @param rect - where it floats
 * @returns the layout after
 */
export function withPanelFloating(layout: PanelLayout, id: PanelId, rect: PanelRect): PanelLayout {
  return {
    ...layout,
    docked: layout.docked.filter((docked) => docked !== id),
    floating: { ...layout.floating, [id]: rect },
  }
}

/**
 * The order of the floating panels with one brought to the front.
 * @param front - the order before, back to front
 * @param id - the panel
 * @returns the order after: the panel last, the others in their order
 */
export function withPanelInFront(front: readonly PanelId[], id: PanelId): readonly PanelId[] {
  return [...front.filter((other) => other !== id), id]
}

/**
 * The height a folded panel floats at when the author never set one (CARTO-336, the dev: *"il doit être sorti
 * ouvert"*): folded, its frame is its head alone, so the rectangle the drag hands over has no body in it. The author
 * resizes it from there.
 */
export const UNFOLDED_FLOAT_HEIGHT = 320

/**
 * Where a panel floats once dropped out of the column: a folded one opens, at the height the author gave it in the
 * column, else {@link UNFOLDED_FLOAT_HEIGHT}; the open one, or one already floating, keeps the rectangle it was dropped
 * with (CARTO-336).
 * @param state - the layout and the panel chosen open
 * @param state.panelLayout - where the panels are
 * @param state.openPanel - the panel chosen open
 * @param id - the panel
 * @param rect - the rectangle the gesture hands over
 * @returns the rectangle it floats at
 */
export function floatedRect(
  state: Pick<PanelsState, 'panelLayout' | 'openPanel'>,
  id: PanelId,
  rect: PanelRect
): PanelRect {
  const { panelLayout, openPanel } = state
  if (!isFolded(panelLayout, openPanel, id)) return rect
  return { ...rect, height: panelLayout.heights[id] ?? UNFOLDED_FLOAT_HEIGHT }
}

/**
 * The docked panel open, `{Territories}` until another is chosen, and its setter (CARTO-336).
 * @param set - the store's setter
 * @param get - the store's getter
 * @returns the state and its action
 */
function foldActions(
  set: (partial: Pick<PanelsSlice, 'openPanel'>) => void,
  get: () => Pick<PanelsSlice, 'openPanel'>
): Pick<PanelsSlice, 'openPanel' | 'openDockedPanel'> {
  return {
    openPanel: 'territories',
    openDockedPanel: (id): void => {
      if (get().openPanel !== id) set({ openPanel: id })
    },
  }
}

/**
 * The docked panel shown open: the one chosen when it is docked, else the column's first — never none while the column
 * holds a panel (CARTO-336).
 * @param layout - where the panels are
 * @param open - the panel chosen open
 * @returns the panel open, `null` for an empty column
 */
export function openDocked(layout: PanelLayout, open: PanelId): PanelId | null {
  return layout.docked.includes(open) ? open : (layout.docked[0] ?? null)
}

/**
 * Whether a panel is folded on its head: docked, and not the one open (CARTO-336) — the one rule the dock and the
 * float read.
 * @param layout - where the panels are
 * @param open - the panel chosen open
 * @param id - the panel
 * @returns `true` for a docked panel other than the open one
 */
export function isFolded(layout: PanelLayout, open: PanelId, id: PanelId): boolean {
  return layout.docked.includes(id) && openDocked(layout, open) !== id
}

/**
 * Open a panels slice: every panel docked, at the design's width.
 * @param set - the store's setter
 * @param get - the store's getter
 * @returns the slice
 */
export const createPanelsSlice: StateCreator<
  PanelsSlice,
  [['zustand/subscribeWithSelector', never]],
  [],
  PanelsSlice
> = (set, get) => ({
  panelLayout: DEFAULT_PANEL_LAYOUT,
  listQueries: { territories: '', cities: '' },
  panelFront: [],
  ...foldActions(set, get),
  setListQuery: (list, query): void => {
    set({ listQueries: { ...get().listQueries, [list]: query } })
  },
  floatPanel: (id, rect): void => {
    // Floated or resized, it is the one the author is handling: in front.
    set({
      panelLayout: withPanelFloating(get().panelLayout, id, floatedRect(get(), id, rect)),
      panelFront: withPanelInFront(get().panelFront, id),
    })
  },
  dockPanel: (id, index): void => {
    set({
      panelLayout: withPanelDocked(get().panelLayout, id, index),
      panelFront: get().panelFront.filter((other) => other !== id),
    })
  },
  bringPanelToFront: (id): void => {
    const front = get().panelFront
    // A docked panel has no place among the floating ones; one already in front needs no write.
    if (get().panelLayout.floating[id] === undefined || front[front.length - 1] === id) return
    set({ panelFront: withPanelInFront(front, id) })
  },
  setDockWidth: (width): void => {
    // A drag never produces a non-number: reaching it is a defect, said, and the width left as it was.
    if (!Number.isFinite(width)) {
      console.error(
        `[Cartographer] the column was given the width ${String(width)}; kept as it was.`
      )
      return
    }
    const dockWidth = clampDockWidth(width)
    set({ panelLayout: { ...get().panelLayout, dockWidth } })
  },
  setPanelHeight: (id, height): void => {
    if (!Number.isFinite(height) || height <= 0) {
      console.error(
        `[Cartographer] the ${id} panel was given the height ${String(height)}; kept as it was.`
      )
      return
    }
    const layout = get().panelLayout
    set({ panelLayout: { ...layout, heights: { ...layout.heights, [id]: Math.round(height) } } })
  },
  setPanelLayout: (panelLayout): void => {
    const dockWidth = clampDockWidth(panelLayout.dockWidth)
    set({ panelLayout: { ...panelLayout, dockWidth } })
  },
})
