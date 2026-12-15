import { Modal } from '@fubaritico/react/Modal'
import { useStore } from 'zustand'

import { useTranslation } from '../../hooks/useTranslation'
import { AtlasText } from '../AtlasText'
import { Frame } from '../Frame'

import { MESSAGE_DIALOG_MESSAGES } from './i18n'

import type { InterfaceSide } from '../../state/atlasStore'

/** What the window needs. */
export interface MessageDialogProps {
  /** The atlas's store: the message read, « OK » told. */
  side: InterfaceSide
}

/**
 * **A message of the map, in a window over a veil** (ATLAS-618, the dev, 2026-12-15: _« la boîte de dialogue avec frame
 * + le message + bouton OK »_): the frame « Sceau », the message's title in its band, its text under it, « OK » astride
 * the bottom edge. Shown once the atlas is open — never over the loading screen —, closed by « OK » or ‹escape›, which
 * mark the message read.
 * @param props - the store's interface side
 * @param props.side - the store, read and told
 * @returns the window
 */
export function MessageDialog({ side }: MessageDialogProps) {
  // Store
  const message = useStore(side.facts, (state) => state.message)
  const opening = useStore(side.facts, (state) => state.opening)

  // Context
  const t = useTranslation(MESSAGE_DIALOG_MESSAGES)

  // Handlers
  const close = (): void => {
    side.messageRead()
  }

  // Render
  return (
    <Modal
      isOpen={message !== null && !opening}
      onClose={close}
      aria-label={message?.title ?? ''}
      className="atlas-message"
    >
      <Frame
        variant="sceau"
        title={message?.title ?? ''}
        action={{ label: t('ok'), onAction: close }}
        className="atlas-message__frame"
      >
        <AtlasText variant="body">{message?.text ?? ''}</AtlasText>
      </Frame>
    </Modal>
  )
}
