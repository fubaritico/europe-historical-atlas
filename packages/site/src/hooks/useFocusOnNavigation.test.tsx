import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef } from 'react'
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'

import { useFocusOnNavigation } from './useFocusOnNavigation'

/**
 * A frame like the site's: a link out, and the content focused after a navigation.
 * @returns the frame
 */
function Frame() {
  // Context
  const location = useLocation()

  // Refs
  const main = useRef<HTMLElement>(null)

  // Effects
  useFocusOnNavigation(main, location.key)

  // Render
  return (
    <>
      <Link to="/sources">Sources</Link>
      <main ref={main} tabIndex={-1} aria-label="content">
        <Routes>
          <Route path="/" element={<h1>Atlas</h1>} />
          <Route path="/sources" element={<h1>Sources page</h1>} />
        </Routes>
      </main>
    </>
  )
}

/**
 * The frame in a memory router, on the Atlas page.
 * @returns the rendering
 */
function renderFrame(): ReturnType<typeof render> {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Frame />
    </MemoryRouter>
  )
}

describe('useFocusOnNavigation', () => {
  describe('happy path', () => {
    it('moves the focus to the page’s content after a navigation', async () => {
      renderFrame()
      await userEvent.setup().click(screen.getByRole('link', { name: 'Sources' }))
      expect(screen.getByRole('heading', { name: 'Sources page' })).toBeTruthy()
      expect(document.activeElement).toBe(screen.getByRole('main', { name: 'content' }))
    })
  })

  describe('edge cases', () => {
    it('leaves the focus alone on the first render: the reader starts at the top', () => {
      renderFrame()
      expect(document.activeElement).toBe(document.body)
    })
  })

  // L2: N/A — one behaviour. L3: N/A — nothing refused. L4: a target not mounted yet is skipped (`?.`): the content is
  // always mounted with the frame, so nothing to stand in for.
})
