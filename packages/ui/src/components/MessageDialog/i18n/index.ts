import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link MESSAGE_DIALOG_MESSAGES}.
 *
 * Its messages:
 * - `ok` — The window's one button, which closes it.
 */
export type MessageDialogMessageKey = keyof typeof en

/** {@link MessageDialogMessageKey}, in French and English. */
export const MESSAGE_DIALOG_MESSAGES: Catalogue<MessageDialogMessageKey> = { fr, en }
