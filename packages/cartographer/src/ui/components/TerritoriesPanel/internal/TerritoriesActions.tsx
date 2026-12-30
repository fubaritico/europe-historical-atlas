import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { BarIcon } from '../../../icons/barIcons'
import { TERRITORIES_PANEL_MESSAGES } from '../i18n'

/**
 * `{Territories}`' action bar — a strip at the foot of the panel holding its commands (`s07`, *The panel's
 * action bar*). The dev's request, 2026-10-12: *"pouvoir ajouter ou supprimer une territory à partir d'une
 * petite barre localisée en bas du panneau […] et toutes manipulations ultérieures"* — so every later panel
 * command lands here too (D4).
 *
 * **A view and nothing else**: it shows two buttons and says when they are pressed. Whom to delete, whether
 * to ask first, what to report — all of that is its caller's (`TerritoriesPanel`). Mounted alone in the
 * workbench with two callbacks.
 *
 * Plain buttons in the design's 26 × 24 `icon-btn` boxes, placed on whole pixels so the dev's glyphs stay
 * sharp (`icons/barIcons.tsx`). The design system's `IconButton` takes only its own icon set, which holds
 * neither glyph; the class names keep the button replaceable the day it does.
 */

/** What the bar needs. */
export interface TerritoriesActionsProps {
  /** Open the new-territory dialogue. */
  onNew: () => void
  /** Ask to delete the selected territory. */
  onDelete: () => void
  /**
   * Whether there is a territory to delete — the one selected (D3). Without it the trash is disabled, and
   * says why in its title.
   */
  canDelete: boolean
}

/**
 * Render the bar.
 * @param props - the two commands and whether deleting is possible
 * @param props.onNew - opens the new-territory dialogue, called by `[+]`
 * @param props.onDelete - asks to delete the selected territory, called by the trash
 * @param props.canDelete - whether a territory is selected to delete; the trash is disabled without one
 * @returns the bar
 */
export function TerritoriesActions({ onNew, onDelete, canDelete }: TerritoriesActionsProps) {
  // Context
  const t = useTranslation(TERRITORIES_PANEL_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)

  // Render
  return (
    <div className="territories__actions" role="toolbar" aria-label={t('actionsLabel')}>
      <button
        type="button"
        className="bar-action"
        aria-label={action('newTerritory')}
        title={action('newTerritory')}
        onClick={onNew}
      >
        <BarIcon name="plus" />
      </button>
      <button
        type="button"
        className="bar-action"
        aria-label={action('deleteTerritory')}
        title={canDelete ? action('deleteTerritory') : t('deleteNeedsTerritory')}
        disabled={!canDelete}
        onClick={onDelete}
      >
        <BarIcon name="trash" />
      </button>
    </div>
  )
}
