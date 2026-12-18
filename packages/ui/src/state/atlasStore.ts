import { subscribeWithSelector } from 'zustand/middleware'
import { createStore } from 'zustand/vanilla'

import type { HeroComposition } from '@europe-historical-atlas/core/data/heroes'
import type { InterstitialPicture } from '@europe-historical-atlas/core/data/interstitial'
import type { StoreApi } from 'zustand/vanilla'

/**
 * The atlas's store (ATLAS-392, the dev, 2026-11-24) — the state the map and the interface share, outside React: the
 * map's modules subscribe to it, the React interface reads it by `useStore(store, selector)`
 * (`files/plans/atlas/interface-integration.md`, § 3).
 *
 * **Settled facts only, each written by one owner**: the map writes what it knows (the years it has, the year it shows),
 * the interface what the reader chose (the year requested). Never the camera, the zoom or the hover — per-frame state
 * goes through no store (`rules/troubleshooting.md`). What the interface asks the map to **do** goes through the map's
 * commands, never through a value written here.
 */

/**
 * A request for a year. **Numbered**, so two requests for the same year are two requests (review QUAL-001, ARCH-002):
 * asking the year on screen again starts a new drawing — the dev panel asks it with every political tunable — unless
 * another year is being drawn, which it then gives up (ATLAS-641, `app/yearBridge`); and the older drawing cannot settle
 * the newer request.
 */
export interface YearRequest {
  /** The year requested. */
  readonly year: number
  /** Its number, rising with each request in this store. */
  readonly serial: number
}

/** A map being made: the step running and how far it is. */
export interface MapLoading {
  /** The step running, in the reader's language: « Tracé des frontières… ». */
  readonly label: string
  /** How far, a whole percentage in `[0, 100]`. */
  readonly percent: number
}

/**
 * A picture of the loading screen (ATLAS-523), ready to be shown: its files by format as a `srcset`, the lightest format
 * first, and where its focus is — made from the pictures' manifest (`core/data/interstitial`), drawn in the page.
 */
export type LoadingPicture = InterstitialPicture

/** A message the map has for the reader, said in a window with « OK » (ATLAS-618, the dev, 2026-12-15). */
export interface AtlasMessage {
  /** The window's title: what happened. */
  readonly title: string
  /** What the reader has instead. */
  readonly text: string
}

/** What the map and the interface share. */
export interface AtlasState {
  /** The years that have a map, in their order — written by the map once it has started; empty until then. */
  readonly years: readonly number[]
  /**
   * The year whose map is on screen — written by the map; `null` before the first. **When the first year failed**, the
   * year whose failure is said: the map leaves its events standing under its notice (`loading/stages/political.ts`,
   * `startYear`) — review ARCH-003; the error screen of ATLAS-394 will settle what the reader sees then.
   */
  readonly shownYear: number | null
  /**
   * The request the map is drawing — written by the interface (the century selector, the dev panel's slider); replaced by a
   * newer request that overtakes it, `null` once the newest is over, its year drawn or failed. Named apart from the
   * map's own `sources.askedYear`, which is the year drawn (review ARCH-001).
   */
  readonly requested: YearRequest | null
  /**
   * The map being made, as the interface shows it — written by the map; `null` when nothing is being made. The first
   * map's progress is shown on the loading screen while the atlas is {@link AtlasState.opening}, a later map's in the
   * cartouche (ATLAS-523).
   */
  readonly loading: MapLoading | null
  /**
   * Whether the atlas is opening — its loading screen up, from the page's first moment until the first map is wholly laid
   * (ATLAS-523): written by the map, `true` until then. The progress of that first map is `loading`, shown on the screen.
   */
  readonly opening: boolean
  /** The pictures the loading screen shows, drawn at this visit — written by the map; none until they are drawn. */
  readonly pictures: readonly LoadingPicture[]
  /**
   * The visit's first hero (ATLAS-626), composed by the page and its fragments already asked for — written by the map
   * with the pictures; `null` when the page composed none, and the screen composes it.
   */
  readonly firstHero: HeroComposition | null
  /**
   * The message the map has for the reader — written by the map, shown by the interface once the atlas is open, `null`
   * once read or when there is none.
   */
  readonly message: AtlasMessage | null
}

/** What may be done to it, each by its owner. */
export interface AtlasActions {
  /**
   * The map has started (written by the map): the years it has, and the year it laid first.
   * @param years - the years that have a map
   * @param shown - the year laid first — see {@link AtlasState.shownYear} for when it failed
   */
  started: (years: readonly number[], shown: number | null) => void
  /**
   * Request a year (written by the interface). A newer request overtakes one in flight, even for the same year: the map
   * draws the newest.
   * @param year - the year requested
   */
  requestYear: (year: number) => void
  /**
   * A request is over (written by the map): the year drawn becomes the year shown. Ignored when a newer request has
   * overtaken it — that one settles for itself.
   * @param serial - the number of the request that is over
   * @param drawn - the year now on the map: the one requested, or the one before when the request failed
   */
  yearSettled: (serial: number, drawn: number | null) => void
  /**
   * A map has started being made (written by the map).
   * @param label - its first step, in the reader's language
   */
  loadingBegan: (label: string) => void
  /**
   * It moved on (written by the map). **Ignored when nothing would change** — the same percentage under the same
   * step — so a compute reporting each row of a bake re-renders the bar a hundred times at most, never per row.
   * Ignored too when no map is being made.
   * @param percent - how far, a whole percentage
   * @param label - the step now running, when it changed
   */
  loadingReported: (percent: number, label?: string) => void
  /** It is over — drawn, failed or overtaken (written by the map). */
  loadingEnded: () => void
  /** The first map is wholly laid: the loading screen gives way to it (written by the map). */
  opened: () => void
  /**
   * The loading screen's pictures for this visit, and its first hero (written by the map).
   * @param pictures - every picture the screen may show
   * @param first - the first hero the page composed; `null` when it composed none
   */
  picturesDrawn: (pictures: readonly LoadingPicture[], first: HeroComposition | null) => void
  /**
   * Say something to the reader (written by the map): a newer message replaces one not read yet.
   * @param message - its title and its text
   */
  say: (message: AtlasMessage) => void
  /** The message is read: the reader pressed « OK » (written by the interface). */
  messageRead: () => void
}

/** The store's whole state: the facts and their actions. */
export type AtlasStoreState = AtlasState & AtlasActions

/**
 * The message's two actions: said by the map, read by the reader.
 * @param set - the store's setter
 * @returns the actions
 */
function messageActions(
  set: (partial: Pick<AtlasState, 'message'>) => void
): Pick<AtlasActions, 'say' | 'messageRead'> {
  return {
    say: (message): void => {
      set({ message })
    },
    messageRead: (): void => {
      set({ message: null })
    },
  }
}

/**
 * Create the atlas's store — one per page, made at the composition root and handed to both sides.
 * @returns the store: `getState`, `setState`, and `subscribe` with a selector
 */
export function createAtlasStore() {
  let serials = 0
  return createStore<AtlasStoreState>()(
    subscribeWithSelector((set, get) => ({
      years: [],
      shownYear: null,
      requested: null,
      loading: null,
      opening: true,
      pictures: [],
      firstHero: null,
      message: null,
      ...messageActions(set),
      opened: (): void => {
        set({ opening: false })
      },
      picturesDrawn: (pictures, first): void => {
        set({ pictures: [...pictures], firstHero: first })
      },
      started: (years, shown): void => {
        set({ years: [...years], shownYear: shown })
      },
      requestYear: (year): void => {
        serials += 1
        set({ requested: { year, serial: serials } })
      },
      yearSettled: (serial, drawn): void => {
        if (get().requested?.serial !== serial) return
        set({ shownYear: drawn, requested: null })
      },
      loadingBegan: (label): void => {
        set({ loading: { label, percent: 0 } })
      },
      loadingReported: (percent, label): void => {
        const loading = get().loading
        if (loading === null) return
        const next = { label: label ?? loading.label, percent }
        if (next.label === loading.label && next.percent === loading.percent) return
        set({ loading: next })
      },
      loadingEnded: (): void => {
        set({ loading: null })
      },
    }))
  )
}

/** The store a {@link createAtlasStore} call returns, for whoever has to name it. */
export type AtlasStore = ReturnType<typeof createAtlasStore>

/**
 * The facts of the store, **typed** read-only — what `useStore(store, selector)` needs (`getState`, `getInitialState`,
 * `subscribe`), without the actions or `setState`, so a reader's code cannot write a fact that is not its own (review
 * ARCH-004). The type is the guard: at runtime it is the store itself, actions included (review QUAL-001 of ATLAS-519)
 * — a facade would have to wrap `getState` too, and one losing `getInitialState` breaks `useStore` silently.
 */
export type AtlasFacts = Pick<StoreApi<AtlasState>, 'getState' | 'getInitialState' | 'subscribe'>

/** The interface's side of the store (ATLAS-519): it reads every fact, and writes only what the reader chose. */
export interface InterfaceSide {
  /** The facts, typed read-only. */
  readonly facts: AtlasFacts
  /**
   * Request a year — the reader's choice.
   * @param year - the year
   */
  requestYear: (year: number) => void
  /** The message is read — the reader pressed « OK ». */
  messageRead: () => void
}

/**
 * The interface's side of a store: the facts, typed read-only, and the actions the interface owns.
 * @param store - the atlas's store
 * @returns its interface side
 */
export function interfaceSideOf(store: AtlasStore): InterfaceSide {
  return {
    facts: store,
    requestYear: (year): void => {
      store.getState().requestYear(year)
    },
    messageRead: (): void => {
      store.getState().messageRead()
    },
  }
}
