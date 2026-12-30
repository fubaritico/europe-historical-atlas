import { ErrorBoundary } from '../../ErrorBoundary'

import { Placeholder } from './Placeholder'

import type { CSSProperties, ReactNode } from 'react'

/** What goes in the middle row. */
export interface ShellBodyProps {
  /**
   * The page's `<h1>`, placed inside the canvas landmark.
   *
   * **It belongs to the shell because the shell owns the landmarks.** A heading loose in the body is
   * reached by no landmark, which is what a screen reader navigates by — and the map *is* this page's
   * main content, so `<main>` is where its name belongs. Guarded by `main.test.tsx`, which asserts
   * `main > h1` and caught this the moment the grid moved the heading out.
   */
  heading?: ReactNode
  /** The tool rail — ⟨navigate⟩, ⟨draw⟩, ⟨edit⟩. Step 4d-2 (c2). */
  rail?: ReactNode
  /** The map. The only zone that exists today. */
  canvas: ReactNode
  /** The panels' column: `{Territories}`, `{Line}`, `{Overrides}`, `{Layers}`, `{Cities}` — docked or floating (CARTO-342). */
  dock?: ReactNode
  /**
   * The panels' column width, in CSS pixels — or `null` when no panel is docked: the column disappears and the canvas
   * takes its width (CARTO-342). The design's `--dock-w` when not given.
   */
  dockWidth?: number | null
}

/**
 * The panels' column width as the grid reads it.
 * @param width - its width, `null` when no panel is docked, absent for the design's own
 * @returns the body's style
 */
function dockStyle(width: number | null | undefined): CSSProperties | undefined {
  return width === undefined
    ? undefined
    : ({ '--dock-w': `${String(width ?? 0)}px` } as CSSProperties)
}

/**
 * The shell's middle row: the tool rail, the map, the panels' column — each behind its own boundary, the map alone retried.
 * @param props - what goes in the three zones, as the shell was given it
 * @param props.heading - the page's `<h1>`, inside the canvas landmark
 * @param props.rail - the tool rail's content
 * @param props.canvas - the map
 * @param props.dock - the panels' content
 * @param props.dockWidth - the panels' column width, `null` when no panel is docked
 * @returns the row
 */
export function ShellBody({ heading, rail, canvas, dock, dockWidth }: ShellBodyProps) {
  // Render
  return (
    <div
      className="shell__body"
      style={dockStyle(dockWidth)}
      data-dock={dockWidth === null ? 'none' : 'shown'}
    >
      <div className="shell__rail">
        <ErrorBoundary zone="tool-rail">{rail ?? <Placeholder zone="tools" />}</ErrorBoundary>
      </div>
      <main className="shell__canvas">
        {heading}
        <ErrorBoundary zone="map" retry>
          {canvas}
        </ErrorBoundary>
      </main>
      <div className="shell__dock">
        <ErrorBoundary zone="dock">{dock ?? <Placeholder zone="panels" />}</ErrorBoundary>
      </div>
    </div>
  )
}
