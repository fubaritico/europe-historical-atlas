import type { EditorProps } from '../editorProps'

/** The keys of the top bar's gestures and of the map's name, each once: the type refuses one missing or one too many. */
const BAR_KEYS = {
  onOpen: true,
  onSave: true,
  onSaveAs: true,
  onSaveCopy: true,
  onBakeTexture: true,
  onOpenImage: true,
  onNewMap: true,
  onCloseMap: true,
  onCopy: true,
  onPaste: true,
  onSelectAll: true,
  onCopySheet: true,
  mapName: true,
} as const satisfies Partial<Record<keyof EditorProps, true>>

/** The top bar's gestures and the map's name. */
export type BarGestures = Pick<EditorProps, keyof typeof BAR_KEYS>

/**
 * The top bar's gestures and the map's name, picked from the editor's props — for the bar of the sign-in screen
 * (CARTO-535), which shows them unavailable, and of the start screen (CARTO-536).
 * @param props - the editor's props
 * @returns the gestures and the name
 */
export function barGestures(props: Omit<EditorProps, 'session' | 'start'>): BarGestures {
  const keys = Object.keys(BAR_KEYS) as (keyof BarGestures)[]
  // One key at a time, so the object built is exactly BarGestures: each value read from the props under its own key.
  return Object.fromEntries(keys.map((key) => [key, props[key]])) as BarGestures
}
