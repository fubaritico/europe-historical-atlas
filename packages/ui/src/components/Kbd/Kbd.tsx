import type { ReactNode } from 'react'

/** What a key takes. */
export interface KbdProps {
  /** The key's name, as the reader sees it on the keyboard: « échap », « ? ». */
  children: ReactNode
}

/**
 * A keyboard key in a sentence (ATLAS-616, lot B's `.kbd`, plate 16): a `<kbd>`, so a screen reader and a stylesheet
 * both know it for a key — a small face of parchment, its bottom edge thicker.
 * @param props - the key's name
 * @param props.children - the key's name
 * @returns the key
 */
export function Kbd({ children }: Readonly<KbdProps>) {
  // Render
  return <kbd className="atlas-kbd">{children}</kbd>
}
