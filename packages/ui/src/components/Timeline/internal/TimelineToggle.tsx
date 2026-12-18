import { Button } from '@fubaritico/react'

/** What the toggle needs. */
export interface TimelineToggleProps {
  /** Whether the frieze is shown. */
  open: boolean
  /** The id of what it shows and hides. */
  controls: string
  /** Its word now: « voir la frise » or « cacher la frise ». */
  label: string
  /** Show or hide the frieze. */
  onToggle: () => void
}

/**
 * The button astride the frieze's top edge that shows and hides it (the dev, 2026-12-18; lot B, plate 15, `.grip`, its
 * « tout voir »): the design system's `Button`, dressed as the plate's — long, 28 px tall, dark, ringed inside in the ink
 * then the gold, its word in italics (`ui/styles/interface.css`, `.atlas-timeline__toggle`). It stays when the frieze is
 * hidden, so the frieze can be shown again.
 * @param props - whether it is open, what it controls, its word and its gesture
 * @param props.open - whether the frieze is shown
 * @param props.controls - the id of what it shows and hides
 * @param props.label - its word now
 * @param props.onToggle - show or hide the frieze
 * @returns the button
 */
export function TimelineToggle({ open, controls, label, onToggle }: Readonly<TimelineToggleProps>) {
  // Render
  return (
    <Button
      type="button"
      className="atlas-timeline__toggle"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
    >
      {label}
    </Button>
  )
}
