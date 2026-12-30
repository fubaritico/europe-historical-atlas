import type { YearDocument } from './yearDocument'
import type { BorderDress, RunBorder } from './yearFormat'

/**
 * What one gesture of `{Line}` sets on a border: its pattern, its ink, its weight — a key present sets that field, `null`
 * gives it back to the rule, a key absent leaves it as it was (CARTO-665: choosing a colour keeps the pattern).
 */
export type BorderPatch = Partial<{
  /** The pattern, as the hands table names it. */
  hand: string | null
  /** The ink, `#rrggbb`. */
  color: string | null
  /** The multiplier of the rule's width. */
  weight: number | null
  /** How opaque the stroke is, from `0` to `1`. */
  opacity: number | null
  /** Whether the atlas lays it close up only. */
  closeUpOnly: boolean | null
}>

/** The fields a patch sets, as an override holds them. */
interface Dressing {
  /** The pattern. */
  hand: string | null
  /** The ink. */
  color: string | null
  /** The weight. */
  weight: number | null
  /** The opacity. */
  opacity: number | null
  /** Whether the atlas lays it close up only. */
  closeUpOnly: boolean | null
}

/**
 * Whether an override says anything about the stroke — a pattern, an ink, a weight or an opacity (CARTO-665).
 * @param dress - the override
 * @returns `true` when one of them is set
 */
export function dresses(dress: BorderDress): boolean {
  return (
    dress.hand !== null ||
    (dress.color ?? null) !== null ||
    (dress.weight ?? null) !== null ||
    (dress.opacity ?? null) !== null ||
    dress.closeUpOnly === true
  )
}

/**
 * The dressing an override holds, absent fields read as unset — a file written before CARTO-665 holds no ink.
 * @param dress - the override, or none
 * @returns its fields
 */
function dressingOf(dress: BorderDress | undefined): Dressing {
  if (dress === undefined)
    return { hand: null, color: null, weight: null, opacity: null, closeUpOnly: null }
  return {
    hand: dress.hand,
    color: dress.color ?? null,
    weight: dress.weight ?? null,
    opacity: dress.opacity ?? null,
    closeUpOnly: dress.closeUpOnly ?? null,
  }
}

/**
 * A dressing as a file holds it: the pattern always, the ink and the weight only when set — so a file without them, as
 * every file before CARTO-665, is written back unchanged.
 * @param dressing - the three fields
 * @returns the fields to store
 */
function stored(
  dressing: Dressing
): Pick<BorderDress, 'hand' | 'color' | 'weight' | 'opacity' | 'closeUpOnly'> {
  return {
    hand: dressing.hand,
    ...(dressing.color === null ? {} : { color: dressing.color }),
    ...(dressing.weight === null ? {} : { weight: dressing.weight }),
    ...(dressing.opacity === null ? {} : { opacity: dressing.opacity }),
    ...(dressing.closeUpOnly === true ? { closeUpOnly: true } : {}),
  }
}

/**
 * A dressing with a patch laid over it.
 * @param dressing - what was there
 * @param patch - what the gesture sets
 * @returns the result
 */
function patched(dressing: Dressing, patch: BorderPatch): Dressing {
  return {
    hand: patch.hand === undefined ? dressing.hand : patch.hand,
    color: patch.color === undefined ? dressing.color : patch.color,
    weight: patch.weight === undefined ? dressing.weight : patch.weight,
    opacity: patch.opacity === undefined ? dressing.opacity : patch.opacity,
    closeUpOnly: patch.closeUpOnly === undefined ? dressing.closeUpOnly : patch.closeUpOnly,
  }
}

/**
 * The author's hand on the borders (`s13`): which segments a run override covers, and the edits that set,
 * replace or clear one.
 *
 * **The unit is the segment, two consecutive anchors.** The dev's gesture is a marquee — *"même si ça
 * sélectionne les points, ça sélectionne les lignes"* — so a style dresses the segments between selected
 * anchors, and half a border may be dotted and the other half not. A run override is stored as a run of
 * anchors (`format.md`), and read here back into its segments.
 */

/** A segment: two anchor indices, unordered. */
export type Segment = readonly [number, number]

/**
 * The key a segment is matched by, whichever way it is walked.
 * @param a - one end
 * @param b - the other
 * @returns the key
 */
export function segmentKey(a: number, b: number): string {
  return a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`
}

/**
 * The segments of a run, as keys.
 * @param run - anchors in order
 * @returns one key per consecutive pair
 */
function keysOf(run: readonly number[]): string[] {
  const keys: string[] = []
  for (let at = 0; at + 1 < run.length; at += 1) {
    const a = run[at]
    const b = run[at + 1]
    if (a !== undefined && b !== undefined) keys.push(segmentKey(a, b))
  }
  return keys
}

/** Which run override covers each dressed segment, by {@link segmentKey} — built once, read per segment. */
export type RunCover = ReadonlyMap<string, number>

/**
 * Index every segment the run overrides dress, the **last** override listed winning, so a later style wins over an
 * earlier one. Built once per reading: scanning every override for every segment made the derivation grow with the
 * number of dressed segments — 1.3 s a gesture on the 1400 once 62 stretches were pasted (2026-12-08).
 * @param doc - the document, as it stands; an index outlives no edit of `doc.runs`
 * @returns each dressed segment's override index in `doc.runs`
 */
export function runCover(doc: YearDocument): RunCover {
  const cover = new Map<string, number>()
  doc.runs.forEach((override, index) => {
    for (const key of keysOf(override.run)) cover.set(key, index)
  })
  return cover
}

/**
 * Which run override covers a segment — the **last** one listed, so a later style wins over an earlier one.
 * @param cover - the document's index, from {@link runCover}
 * @param a - one end
 * @param b - the other
 * @returns the override's index in `doc.runs`, or `-1`
 */
export function coveringRun(cover: RunCover, a: number, b: number): number {
  return cover.get(segmentKey(a, b)) ?? -1
}

/**
 * Each anchor's neighbours along some segments — a segment from an anchor to itself, or given twice,
 * counted once or not at all.
 * @param segments - the segments
 * @returns the neighbours of every anchor that ends one
 */
function linksOf(segments: readonly Segment[]): Map<number, number[]> {
  const links = new Map<number, number[]>()
  const seen = new Set<string>()
  for (const [a, b] of segments) {
    const key = segmentKey(a, b)
    if (a === b || seen.has(key)) continue
    seen.add(key)
    links.set(a, [...(links.get(a) ?? []), b])
    links.set(b, [...(links.get(b) ?? []), a])
  }
  return links
}

/**
 * Cut a run into stretches of consecutive segments that carry the same label.
 * @param run - the anchors, in order
 * @param labels - one label per segment, `run.length - 1` of them
 * @param same - whether two labels go together
 * @returns each stretch's anchors (sharing its ends with its neighbours) and its label
 */
export function stretchesBy<T>(
  run: readonly number[],
  labels: readonly T[],
  same: (a: T, b: T) => boolean
): { run: number[]; label: T }[] {
  const out: { run: number[]; label: T }[] = []
  let start = 0
  for (let at = 1; at <= labels.length; at += 1) {
    // `start` is always a valid index here: it only takes values below `labels.length`.
    const label = labels[start] as T
    const next = labels[at]
    if (at < labels.length && next !== undefined && same(label, next)) continue
    out.push({ run: run.slice(start, at + 1), label })
    start = at
  }
  return out
}

/**
 * Chain loose segments into runs: each maximal path of segments sharing an end becomes one run.
 *
 * A fork — three segments at one anchor — ends the chains there, so no run ever has to choose a branch.
 * @param segments - the segments, in any order and either way round
 * @returns the runs, each at least two anchors
 */
export function chainSegments(segments: readonly Segment[]): number[][] {
  const links = linksOf(segments)
  const used = new Set<string>()
  const walk = (start: number, first: number): number[] => {
    const run = [start]
    let from = start
    let at = first
    for (;;) {
      used.add(segmentKey(from, at))
      run.push(at)
      const here = at
      const onward = (links.get(here) ?? []).filter((other) => !used.has(segmentKey(here, other)))
      // A fork or an end stops the chain, as does a loop coming back to where it began.
      const next = onward[0]
      if ((links.get(here)?.length ?? 0) !== 2 || next === undefined) break
      from = here
      at = next
    }
    return run
  }
  const runs: number[][] = []
  // Ends and forks first, so an open path is walked from one end; what remains is a closed loop.
  for (const pass of ['open', 'loop'] as const)
    for (const [anchor, others] of links) {
      if (pass === 'open' && others.length === 2) continue
      for (const other of others)
        if (!used.has(segmentKey(anchor, other))) runs.push(walk(anchor, other))
    }
  return runs.filter((run) => run.length >= 2)
}

/**
 * Remove some segments from every run override, keeping the rest of each as its own runs — same hand,
 * same source, same note.
 * @param doc - the document, edited in place
 * @param keys - the segments to take out
 */
function withoutSegments(doc: YearDocument, keys: ReadonlySet<string>): void {
  const kept: RunBorder[] = []
  for (const override of doc.runs) {
    const remaining: Segment[] = []
    for (let at = 0; at + 1 < override.run.length; at += 1) {
      const a = override.run[at]
      const b = override.run[at + 1]
      if (a !== undefined && b !== undefined && !keys.has(segmentKey(a, b))) remaining.push([a, b])
    }
    for (const run of chainSegments(remaining)) kept.push({ ...override, run })
  }
  doc.runs = kept
}

/**
 * Dress some segments — a pattern, an ink, a weight, an opacity, a reach, or `null` to give one back — as one stretch override each chain
 * of segments that end up dressed alike.
 *
 * **What was there keeps the rest of itself**: a segment already dressed by an older run is taken out of it, the older
 * run's other segments keep their dressing, and the chosen segments keep what the patch does not touch — choosing a
 * colour keeps their pattern (CARTO-665). Nothing else in the document moves.
 * @param doc - the document, edited in place
 * @param segments - the segments chosen, from the marquee
 * @param patch - what to set; a `null` field gives that field back to the pair and the rule
 * @returns `false` when there was no segment to dress — and nothing happened
 */
export function dressSegments(
  doc: YearDocument,
  segments: readonly Segment[],
  patch: BorderPatch
): boolean {
  const runs = chainSegments(segments)
  if (runs.length === 0) return false
  const cover = runCover(doc)
  // Each chosen segment's dressing once patched, read before the older runs give it up.
  const byDressing = new Map<string, { dressing: Dressing; segments: Segment[] }>()
  for (const run of runs)
    for (let at = 0; at + 1 < run.length; at += 1) {
      const a = run[at]
      const b = run[at + 1]
      if (a === undefined || b === undefined) continue
      const dressing = patched(dressingOf(doc.runs[coveringRun(cover, a, b)]), patch)
      const key = JSON.stringify(dressing)
      const group = byDressing.get(key) ?? { dressing, segments: [] }
      group.segments.push([a, b])
      byDressing.set(key, group)
    }
  withoutSegments(doc, new Set(runs.flatMap(keysOf)))
  for (const { dressing, segments: alike } of byDressing.values()) {
    const dress = { ...stored(dressing), source: null, note: null }
    if (!dresses(dress)) continue
    for (const run of chainSegments(alike)) doc.runs.push({ run, ...dress })
  }
  return true
}

/**
 * Dress the whole limit between two territories — a pattern, an ink, a weight, an opacity, a reach, or `null` to give one
 * back.
 *
 * A pair entry also states what the limit **is** (`type`); clearing its dressing keeps that fact, and an entry
 * left with nothing at all is removed.
 * @param doc - the document, edited in place
 * @param between - the two territories, either order
 * @param patch - what to set; a `null` field gives that field back to the rule
 * @returns `false` when the two are the same territory — and nothing happened
 */
export function dressPair(
  doc: YearDocument,
  between: readonly [string, string],
  patch: BorderPatch
): boolean {
  const [a, b] = between
  if (a === b) return false
  const at = doc.pairs.findIndex(
    (pair) =>
      (pair.between[0] === a && pair.between[1] === b) ||
      (pair.between[0] === b && pair.between[1] === a)
  )
  const existing = at >= 0 ? doc.pairs[at] : undefined
  const dressing = patched(dressingOf(existing), patch)
  if (existing === undefined) {
    const fresh = {
      between: [a, b] as [string, string],
      type: 'indefinite' as const,
      ...stored(dressing),
      source: null,
      note: null,
    }
    if (dresses(fresh)) doc.pairs.push(fresh)
    return true
  }
  const {
    color: _color,
    weight: _weight,
    opacity: _opacity,
    closeUpOnly: _closeUpOnly,
    ...rest
  } = existing
  const updated = { ...rest, ...stored(dressing) }
  const empty =
    !dresses(updated) &&
    updated.type === 'indefinite' &&
    updated.source === null &&
    updated.note === null
  doc.pairs = empty
    ? doc.pairs.filter((_, index) => index !== at)
    : doc.pairs.map((pair, index) => (index === at ? updated : pair))
  return true
}

/**
 * Clear one override — `{Overrides}`' `[Clear]`.
 * @param doc - the document, edited in place
 * @param kind - a run override or a pair override
 * @param index - its index in `doc.runs` or `doc.pairs`
 * @returns `false` when there is no such override — and nothing happened
 */
export function clearOverride(doc: YearDocument, kind: 'run' | 'pair', index: number): boolean {
  const list = kind === 'run' ? doc.runs : doc.pairs
  if (index < 0 || index >= list.length) return false
  if (kind === 'run') doc.runs = doc.runs.filter((_, at) => at !== index)
  else doc.pairs = doc.pairs.filter((_, at) => at !== index)
  return true
}
