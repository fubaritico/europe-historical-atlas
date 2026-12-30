import type { Command, ShortcutText } from '../../../i18n/commandKeys'
import type { ActionMessageKey } from '../../i18n/actions'
import type { PasteCommand } from '../../utils/pasteCommand'
import type { StackingMove } from '@europe-historical-atlas/core/editor/stacking'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/** What the menus read of the editor: whether a map is open, the history, the selection, the clipboard. */
export interface EditorMenuState {
  /** Whether a map is open — `false` on the start screen (CARTO-536). */
  mapOpen: boolean
  /** The gesture an undo would take back, or `null`. */
  undoLabel: string | null
  /** The gesture a redo would apply again, or `null`. */
  redoLabel: string | null
  /** The name of the territory selected, or `null` when none is. */
  selected: string | null
  /** Whether something is selected that ‹cmd+C› copies — a territory, or two anchors and more. */
  canCopy: boolean
  /** The one paste, named after what the clipboard holds (`ui/utils/pasteCommand`). */
  paste: PasteCommand
  /** Whether the automatic save also writes the copy `<map>.autosave.<date>` (2026-11-28). */
  keepAutosaveCopies: boolean
  /** Whether the reference images are being edited, the drawing set aside (CARTO-697). */
  imageMode: boolean
  /**
   * The reference image the images' mode has selected — its lock and the moves that would change anything — or `null`
   * when none is, or the mode is off (CARTO-708).
   */
  image: { locked: boolean; moves: Record<StackingMove, boolean> } | null
  /** What the territories' menu reads besides (CARTO-795). */
  territories: TerritoriesMenuState
}

/** What the territories' menu reads (CARTO-795) — what is selected and the paste are {@link EditorMenuState}'s. */
export interface TerritoriesMenuState {
  /** Which stacking moves would change anything for the territory selected, or `null` when none is. */
  moves: Record<StackingMove, boolean> | null
  /** How many territories are chosen together in the list (`s26`); below two, the one selected is what counts. */
  chosen: number
  /** Whether the CMS can be reached — not online. */
  canSync: boolean
}

/** What the commands of the territories' menu do, on the territory selected — or those chosen, for the copy and the deletion. */
export interface TerritoriesMenuGestures {
  /** « Nouveau territoire »: its dialogue. */
  onNew: () => void
  /** « Propriétés… »: its dialogue, filled. */
  onEdit: () => void
  /** « Synchroniser avec le CMS… » (CARTO-794). */
  onSync: () => void
  /** « Copier le territoire »: the territory whole, even with points selected. */
  onCopy: () => void
  /** « Copier la fiche »: its sheet alone. */
  onCopySheet: () => void
  /** The paste, onto the territory selected. */
  onPaste: () => void
  /** A stacking command. */
  onArrange: (move: StackingMove) => void
  /** « Supprimer… »: the confirmation first. */
  onDelete: () => void
}

/** What the menus' commands do. */
export interface EditorMenuGestures {
  /** The territories' menu (CARTO-795). */
  territories: TerritoriesMenuGestures
  /** « Nouvelle carte… »: a year and a name, then an empty map (CARTO-536). */
  onNewMap: () => void
  /** « Fermer la carte »: back to the start screen (CARTO-536). */
  onCloseMap: () => void
  /** *Open…*. */
  onOpen: () => void
  /** *Save*. */
  onSave: () => void
  /** *Save as…*. */
  onSaveAs: () => void
  /** *Save a copy*. */
  onSaveCopy: () => void
  /** « Générer la texture »: the map saved, then computed ahead for the atlas (ATLAS-598). */
  onBakeTexture: () => void
  /** « Ouvrir une image… »: a plate from the disk, laid over the map (CARTO-697). */
  onOpenImage: () => void
  /** « Importer des territoires… »: territories of the CMS ticked into the map, their chains kept (CARTO-736). */
  onImportTerritories: () => void
  /** Undo, the gesture in progress first. */
  onUndo: () => void
  /** Redo. */
  onRedo: () => void
  /** Copy what is selected. */
  onCopy: () => void
  /** Paste what the clipboard holds. */
  onPaste: () => void
  /** Select every point of the territory selected. */
  onSelectAll: () => void
  /** Copy the territory selected's sheet alone. */
  onCopySheet: () => void
  /** « Éditer les images chargées » / « Éditer la carte »: change of mode (CARTO-697). */
  onToggleImageMode: () => void
  /** « Garder une copie à chaque ouverture »: tick or untick the autosave copies (2026-11-28). */
  onToggleAutosaveCopies: () => void
  /** « Verrouiller l'image » / « Déverrouiller l'image »: the image selected (CARTO-708). */
  onToggleImageLock: () => void
  /** A stacking command on the image selected (CARTO-708). */
  onArrangeImage: (move: StackingMove) => void
}

/** The words and the keys the menus are written with. */
export interface EditorMenuWords {
  /** The shared actions' labels. */
  action: Translate<ActionMessageKey>
  /** A command's shortcut, as this system writes it. */
  shortcut: (command: Command) => ShortcutText
}
