/**
 * Which tool is in the author's hand, and which polity the Pen draws for.
 *
 * **Its own slice, because `{Tools}` owns it alone** — the split here is by who *writes* a piece of state,
 * and the strip is the only writer of the active tool. The drawing target sits beside it rather than in the
 * edition because it is the same kind of thing: a pointer held by the session, not a fact of the document.
 *
 * **Why neither may enter the undo line, and this is not a preference.** `s99` settles it in one line —
 * *"a history step holds the document, not the session… the active tool, the zoom, the pan, the layer
 * visibility and the open panel stay out. Undo must never put a tool back in someone's hand, and choosing
 * a tool must never become a step to undo."* Keeping both out of the edition slice is what makes that cost
 * nothing instead of requiring care at every action.
 *
 * **The target is an id, never the polity.** The document is mutated in place, so a held object would go
 * stale in silence — and an id has a second, better property: it stops resolving the moment the polity
 * leaves the document. Undo the creation and the target evaporates on its own, with nothing to clear. That
 * is what `describeDrawingTarget` is for, and it is why this slice carries no `releaseTarget`.
 */

import { isSeveral, nextChoice } from './polityChoice'

import type { ChoiceKeys, PolityChoice } from './polityChoice'
import type { ToolMessageKey } from '../i18n/tools'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'
import type { StateCreator } from 'zustand'

/**
 * The tool a click obeys: the hand, the Pen, the white arrow, or ⟨retrace⟩ — the correction tool that
 * redraws a stretch of an outline already closed (`H-46`, the dev, 2026-10-14).
 */
export type EditorTool = 'navigate' | 'draw' | 'edit' | 'retrace'

/**
 * Whether a tool places points the Pen's way — the Pen itself, and ⟨retrace⟩, which draws its new run
 * exactly as the Pen does: snapping to the coast and the rivers, following a neighbour, or freehand.
 * @param tool - a tool
 * @returns `true` for the Pen and ⟨retrace⟩
 */
export function isPenTool(tool: EditorTool): tool is 'draw' | 'retrace' {
  return tool === 'draw' || tool === 'retrace'
}

/**
 * How the Pen places its points — the variants of its group (`s02`'s ⟨free point⟩, ⟨snap to coast⟩,
 * ⟨snap to river⟩), and the Pencil, its freehand mode (the dev, 2026-10-11). In the group's order.
 */
export const PEN_MODES = ['free', 'coast', 'river', 'pencil'] as const

/** One of {@link PEN_MODES}. */
export type PenMode = (typeof PEN_MODES)[number]

/**
 * What a mode is called under the tool in hand — the Pen's own name, or ⟨retrace⟩'s with it, so the bar
 * never says "Pen" while the author holds ⟨retrace⟩. The names are `toolMessages`', in the page's language.
 * @param tool - the tool in hand
 * @param mode - the mode
 * @param t - the tools' names
 * @returns the label
 */
export function modeLabel(tool: EditorTool, mode: PenMode, t: Translate<ToolMessageKey>): string {
  const name = t('penMode', { mode })
  return tool === 'retrace' ? t('modeUnder', { tool: t('toolName', { tool }), mode: name }) : name
}

/** The modes that follow a layer — the coast, or a river — as opposed to placing points freely. */
export type FollowingMode = Extract<PenMode, 'coast' | 'river'>

/**
 * Whether a mode follows a layer.
 * @param mode - a Pen mode
 * @returns `true` for the coast and the river modes
 */
export function isFollowingMode(mode: PenMode): mode is FollowingMode {
  return mode === 'coast' || mode === 'river'
}

/**
 * Whether a variant id names a mode of the Pen — the one check, beside the one list (QUAL-115).
 * @param id - a row id from the Pen's group
 * @returns `true` for a {@link PenMode}
 */
export function isPenMode(id: string): id is PenMode {
  return PEN_MODES.some((mode) => mode === id)
}

/**
 * The mode after this one, in the group's order and round again — what ‹P› does with the Pen already in
 * hand (the dev, 2026-10-11: pressing ‹P› again must change the Pen).
 * @param mode - the mode in use
 * @returns the next one
 */
export function nextPenMode(mode: PenMode): PenMode {
  const next = PEN_MODES[(PEN_MODES.indexOf(mode) + 1) % PEN_MODES.length]
  if (next === undefined) {
    // Out of range only if PEN_MODES were empty: said, and the mode kept rather than replaced.
    console.error(`[Cartographer] no Pen mode follows "${mode}"; the mode is unchanged.`)
    return mode
  }
  return next
}

/** A line's style, as copied (the dev, 2026-12-07) — each field `null` for the rule's. */
export interface CopiedLineStyle {
  /** The pattern. */
  hand: string | null
  /** The ink, `#rrggbb`. */
  color: string | null
  /** The multiplier of the rule's width. */
  weight: number | null
  /** How opaque the stroke is, from `0` to `1` (the dev, 2026-12-08). */
  opacity: number | null
  /** Whether the atlas lays it close up only (the dev, 2026-12-08). */
  closeUpOnly: boolean | null
}

/** What the session holds about tools. */
export interface ToolState {
  /** The tool a click obeys. `s00`'s Background opens on ⟨navigate⟩. */
  tool: EditorTool
  /**
   * The id of the polity the Pen is drawing for; `null` when the author has aimed at nobody.
   *
   * It may name a polity the document no longer holds — see the header. Read it through
   * `describeDrawingTarget` rather than trusting it.
   */
  target: string | null
  /**
   * The polities chosen in `{Polities}` when they are **two or more** (CARTO-769, `s26`) — then there is no target, so no
   * outline is selected and no tool edits (the dev, 2026-11-03: one edits one polity at a time). Empty otherwise: one
   * polity chosen is the target. In the order of the rows shown; it may name a polity the document no longer holds.
   */
  choice: readonly string[]
  /** The row a later ‹shift›-click in `{Polities}` ranges from (`s26`); `null` with none. */
  choiceAnchor: string | null
  /** How the Pen places its points. ⟨free point⟩ is the default (`s02`). */
  penMode: PenMode
  /**
   * The mode the Pen goes back to when, following a coast or a river, a click lands where neither takes
   * it (`s02`, *"The Pen finds the coast and the rivers by itself"*): the plain Pen or the Pencil it came
   * from, and the plain Pen when the coast or river mode was chosen by hand.
   */
  layerReturn: PenMode
  /**
   * The anchors the white arrow has selected, published by the canvas after every gesture so the chrome
   * can act on them — `{Line}` dresses the segments between them (`s13`). The canvas's session holds the
   * live selection; this is its copy, out of the undo line like the tool and the target.
   */
  selectedAnchors: readonly number[]
  /**
   * The edge the white arrow's click selected on the target's outline (CARTO-397), published like the anchors: a
   * selection is points or an edge, never both, so `{Line}` dresses this one segment when no anchor is selected
   * (the dev, 2026-12-07: a click on a border must dress it too). `null` when no edge is selected.
   */
  selectedEdge: readonly [number, number] | null
  /**
   * A line's style copied — its pattern, ink and weight, each `null` for the rule's — to be laid on another stretch or
   * override (the dev, 2026-12-07: copy and paste in `{Line}` and on each row of `{Overrides}`). `null` until one is
   * copied. Out of the undo line: copying changes nothing in the map.
   */
  copiedLineStyle: CopiedLineStyle | null
  /**
   * How many times ‹cmd+A› was asked — Édition › Tout sélectionner (`open-outlines.md`). A counter, so asking twice
   * is two changes the canvas hears; the canvas owns the selection, and answers by selecting every point of the
   * polity selected. Out of the undo line, like the selection itself.
   */
  selectAllAsked: number
  /**
   * A warning the canvas raised for the warning dialogue (`AlarmDialog`) — the dev, 2026-11-05: a suzerain not carved
   * because its outline is open is said *in a dialogue*, not in the status bar. A new object each time, so the same
   * sentence twice is two warnings; the root raises it on the alarm board.
   */
  warning: { text: string } | null
  /**
   * An error the canvas raised for the same dialogue, under the error sign — the dev, 2026-11-06: an overlap the geometry
   * refused to compute is said *in an error dialogue*. A new object each time, as {@link warning}.
   */
  error: { text: string } | null
  /**
   * The polity whose form is open, or `null` (CARTO-246). Here rather than in `{Polities}` so the list's
   * double-click and the map's ask for the same thing, and the panel — which owns the form — opens it; the
   * canvas never knows the form. Outside the undo line, like the tool and the target. It may name a polity
   * the document no longer holds (an undo): the panel then opens nothing.
   */
  polityForm: string | null
  /** The polity whose « Synchronize polity » is open (CARTO-794), or `null`. */
  politySync: string | null
  /**
   * Whether a write to the CMS is on its way (CARTO-794). Held here, not by the dialogue that sent it: closed and opened
   * again before the answer, it would offer to create the same territory twice.
   */
  cmsSending: boolean
}

/** What the chrome may do to the tools. */
export interface ToolActions {
  /**
   * Put a tool in the author's hand — the strip, and ‹P› / ‹A› / ‹space›.
   *
   * **It does not touch the target.** Pressing ‹P› with a polity already aimed at goes on drawing for it,
   * which is what `s02`'s *"[Draw territory] hands me the Pen again, with it as the target"* describes from
   * the other side. Whether ‹P› *alone* ought instead to forget a target chosen long ago is not specified
   * by `s02`; it is recorded in `next.md` rather than decided here.
   */
  selectTool: (tool: EditorTool) => void
  /**
   * Aim the Pen at a polity: it becomes the target **and** ⟨draw⟩ becomes the active tool.
   *
   * One action and not two, because `s02` states them as one consequence of one gesture — *"it becomes the
   * drawing target / And ⟨draw⟩ becomes the active tool, without my asking for it"*. Two actions would let
   * a caller do half of it, and the half that gets forgotten is the tool, which leaves a banner naming a
   * target the author cannot draw for.
   *
   * It does not check that the id exists: the document is the authority on that, and
   * `describeDrawingTarget` is where the question is asked. Validating here would put the same
   * lookup in two places.
   */
  aimAt: (polityId: string) => void
  /**
   * Aim at a polity **without touching the tool** — what clicking its fill with the white arrow does,
   * and what clicking it in `{Polities}` will. `aimAt` is this plus the Pen, for the form's OK.
   *
   * `null` aims at nobody — the arrow's click on unclaimed ground, as in Illustrator (the dev,
   * 2026-10-11).
   */
  chooseTarget: (polityId: string | null) => void
  /**
   * A click on a row of `{Polities}` with ‹ctrl›, ‹cmd› or ‹shift› (CARTO-769, `s26`): the choice by an operating
   * system's rules (`polityChoice.nextChoice`). Two or more chosen leave no target; one is the target; none, nobody.
   * @param polityId - the row clicked
   * @param keys - the keys it was made with
   * @param order - the rows shown, in their order — a range never reaches a row the filter hides
   */
  chooseWith: (polityId: string, keys: ChoiceKeys, order: readonly string[]) => void
  /**
   * Keep in the choice only the rows still shown (`s26`): a polity the filter comes to hide leaves it, so an action
   * never touches a row the author cannot see. A choice of two or more only — the target alone is left as it is.
   * @param shown - the rows shown
   */
  narrowChoice: (shown: readonly string[]) => void
  /**
   * Open a polity's form — a double-click on its row in `{Polities}`, or in its fill on the map with the
   * white arrow (CARTO-246).
   * @param polityId - whose form
   */
  openPolityForm: (polityId: string) => void
  /** Close the form — validated or cancelled. */
  closePolityForm: () => void
  /**
   * Open « Synchronize polity » on a polity, or on its suzerain from it (CARTO-794).
   * @param polityId - whose
   */
  openPolitySync: (polityId: string) => void
  /** Close « Synchronize polity ». */
  closePolitySync: () => void
  /**
   * Say whether a write to the CMS is on its way.
   * @param sending - `true` from the click to the answer, a failure included
   */
  setCmsSending: (sending: boolean) => void
  /**
   * Choose a variant of the Pen, which also puts the Pen in hand — what choosing a row of its group
   * does in Illustrator.
   */
  choosePenMode: (mode: PenMode) => void
  /**
   * Change how points are placed **without changing the tool in hand** — ‹R› pressed again under ⟨retrace⟩
   * goes round the modes as ‹P› does under the Pen, and stays ⟨retrace⟩.
   * @param mode - the mode to place points in
   */
  turnPenMode: (mode: PenMode) => void
  /**
   * The Pen reached a coast or a river on its own: it follows it from now on (`s02`, the dev, 2026-10-12).
   * From the plain Pen or the Pencil it remembers that mode to go back to; from the other water it keeps
   * the one it already had, so the land gives back the mode the Pen started from.
   * @param mode - the mode that follows what was reached
   */
  reachLayer: (mode: FollowingMode) => void
  /**
   * Leave the water for the mode the Pen came from — the first click neither a coast nor a river takes.
   * Under any other mode there is nothing to leave: it changes nothing and returns `null`, which is
   * ordinary — it runs after every free click — and so says nothing.
   * @returns the mode it went back to, for the result zone to name, or `null` when the Pen followed nothing
   */
  leaveLayer: () => PenMode | null
  /**
   * Publish the white arrow's selection — the canvas calls it when its selection changes.
   * @param anchors - the selected anchor indices
   */
  setSelectedAnchors: (anchors: readonly number[]) => void
  /**
   * Publish the edge the white arrow's click selected — the canvas calls it when it changes.
   * @param edge - the edge's two anchors, or `null` when none is selected
   */
  setSelectedEdge: (edge: readonly [number, number] | null) => void
  /**
   * Keep a line's style, to paste it elsewhere.
   * @param style - the pattern, the ink and the weight
   */
  copyLineStyle: (style: CopiedLineStyle) => void
  /**
   * ‹cmd+A›: take the white arrow and ask the canvas to select every point of the polity selected — the tool first,
   * so the canvas's restart for a new tool runs before the selection is made.
   */
  askSelectAll: () => void
  /**
   * Raise a warning in the warning dialogue.
   * @param text - the sentence, in the page's language
   */
  raiseWarning: (text: string) => void
  /**
   * Raise an error in the same dialogue, under the error sign.
   * @param text - the sentence, in the page's language
   */
  raiseError: (text: string) => void
}

/** The slice: the tool, the target, and the two ways they change. */
export type ToolSlice = ToolState & ToolActions

/**
 * The store's fields for a choice (`s26`): two or more polities are the choice and no target; one is the target; none
 * leaves nobody.
 * @param choice - the polities chosen and the anchor
 * @returns the target, the choice and the anchor to set
 */
function asChoice(choice: PolityChoice): Pick<ToolState, 'target' | 'choice' | 'choiceAnchor'> {
  if (isSeveral(choice.chosen))
    return { target: null, choice: choice.chosen, choiceAnchor: choice.anchor }
  return { target: choice.chosen[0] ?? null, choice: [], choiceAnchor: choice.anchor }
}

/**
 * The choice of several polities in `{Polities}` (`s26`): a click with ‹ctrl›, ‹cmd› or ‹shift›, and the filter narrowing
 * it — out of the undo line, like the target.
 * @param set - the store's setter
 * @param get - the store's getter
 * @returns `chooseWith` and `narrowChoice`
 */
function choiceActions(
  set: (partial: Partial<ToolState>) => void,
  get: () => ToolSlice
): Pick<ToolActions, 'chooseWith' | 'narrowChoice'> {
  return {
    chooseWith: (polityId, keys, order): void => {
      const { target, choice, choiceAnchor } = get()
      const current = {
        chosen: choice.length > 0 ? choice : target === null ? [] : [target],
        anchor: choiceAnchor,
      }
      set(asChoice(nextChoice(current, polityId, keys, order)))
    },
    narrowChoice: (shown): void => {
      const { choice, choiceAnchor } = get()
      const kept = choice.filter((id) => shown.includes(id))
      if (kept.length !== choice.length) set(asChoice({ chosen: kept, anchor: choiceAnchor }))
    },
  }
}

/**
 * « Synchronize polity »: which polity it is open on, and the write to the CMS on its way (CARTO-794).
 * @param set - the store's setter
 * @returns the state and its actions
 */
function politySyncState(
  set: (partial: Partial<ToolState>) => void
): Pick<ToolState, 'politySync' | 'cmsSending'> &
  Pick<ToolActions, 'openPolitySync' | 'closePolitySync' | 'setCmsSending'> {
  return {
    politySync: null,
    cmsSending: false,
    openPolitySync: (polityId: string): void => {
      set({ politySync: polityId })
    },
    closePolitySync: (): void => {
      set({ politySync: null })
    },
    setCmsSending: (sending): void => {
      set({ cmsSending: sending })
    },
  }
}

/**
 * The polity form's, the white arrow's selection's, the warning's and the error's actions — out of the undo line, like
 * the tool.
 * @param set - the store's setter
 * @param get - the store's getter
 * @returns the eight actions
 */
function formAndSelection(
  set: (partial: Partial<ToolState>) => void,
  get: () => ToolSlice
): Pick<
  ToolActions,
  | 'openPolityForm'
  | 'closePolityForm'
  | 'setSelectedAnchors'
  | 'setSelectedEdge'
  | 'copyLineStyle'
  | 'askSelectAll'
  | 'raiseWarning'
  | 'raiseError'
> {
  return {
    openPolityForm: (polityId: string): void => {
      set({ polityForm: polityId })
    },
    closePolityForm: (): void => {
      set({ polityForm: null })
    },
    setSelectedAnchors: (anchors): void => {
      set({ selectedAnchors: [...anchors] })
    },
    setSelectedEdge: (edge): void => {
      set({ selectedEdge: edge === null ? null : [edge[0], edge[1]] })
    },
    copyLineStyle: (style): void => {
      set({ copiedLineStyle: { ...style } })
    },
    askSelectAll: (): void => {
      get().selectTool('edit')
      set({ selectAllAsked: get().selectAllAsked + 1 })
    },
    raiseWarning: (text: string): void => {
      set({ warning: { text } })
    },
    raiseError: (text: string): void => {
      set({ error: { text } })
    },
  }
}

/**
 * Open a tool slice.
 *
 * **No dependencies and no currying**, unlike the other two slices — and that is the honest shape rather
 * than an inconsistency. `s00`'s Background fixes the opening state (*"⟨navigate⟩ is the active tool"*,
 * nothing aimed at), so there is nothing for a composition root to choose; a `deps` argument with one
 * possible value would be structure for nothing.
 * @param set - the store's setter, supplied by the combined store
 * @param get - the store's getter, for the actions that read the current state before changing it
 * @returns the slice
 */
export const createToolSlice: StateCreator<
  ToolSlice,
  [['zustand/subscribeWithSelector', never]],
  [],
  ToolSlice
> = (set, get) => ({
  tool: 'navigate',
  target: null,
  choice: [],
  choiceAnchor: null,
  selectedAnchors: [],
  selectedEdge: null,
  copiedLineStyle: null,
  selectAllAsked: 0,
  warning: null,
  error: null,
  polityForm: null,
  ...formAndSelection(set, get),
  ...politySyncState(set),
  penMode: 'free',
  layerReturn: 'free',
  selectTool: (tool: EditorTool): void => {
    set({ tool })
  },
  chooseTarget: (polityId: string | null): void => {
    set(asChoice({ chosen: polityId === null ? [] : [polityId], anchor: polityId }))
  },
  aimAt: (polityId: string): void => {
    set({ tool: 'draw', ...asChoice({ chosen: [polityId], anchor: polityId }) })
  },
  ...choiceActions(set, get),

  choosePenMode: (mode: PenMode): void => {
    // Chosen by hand, a coast or river mode goes back to the plain Pen when the water is left.
    set({ tool: 'draw', penMode: mode, layerReturn: 'free' })
  },
  turnPenMode: (mode: PenMode): void => {
    set({ penMode: mode, layerReturn: 'free' })
  },
  reachLayer: (mode: FollowingMode): void => {
    const { penMode, layerReturn, tool } = get()
    if (penMode === mode) {
      // Reaching what is already followed would change nothing: no gesture calls this, so a caller that
      // does is a defect, said rather than absorbed.
      console.error(
        `[Cartographer] the Pen already follows ${mode === 'coast' ? 'the coast' : 'a river'}.`
      )
      return
    }
    const back = isFollowingMode(penMode) ? layerReturn : penMode
    // ⟨retrace⟩ reaches the water too, and stays ⟨retrace⟩: only the way points are placed changes.
    set({ tool: tool === 'retrace' ? 'retrace' : 'draw', penMode: mode, layerReturn: back })
  },
  leaveLayer: (): PenMode | null => {
    const { penMode, layerReturn } = get()
    if (!isFollowingMode(penMode)) return null
    set({ penMode: layerReturn, layerReturn: 'free' })
    return layerReturn
  },
})
