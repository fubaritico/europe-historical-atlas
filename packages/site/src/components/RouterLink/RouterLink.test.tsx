import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'

import { RouterLink } from './RouterLink'

/**
 * A link among two pages of a memory router, the first shown.
 * @returns the rendering
 */
function renderInRouter(): ReturnType<typeof render> {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<RouterLink href="/sources">Sources</RouterLink>} />
        <Route path="/sources" element={<h1>Sources page</h1>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('RouterLink', () => {
  describe('happy path', () => {
    it('is a link to its path', () => {
      renderInRouter()
      expect(screen.getByRole('link', { name: 'Sources' }).getAttribute('href')).toBe('/sources')
    })

    it('moves the router to its page when followed, with no document loaded', async () => {
      renderInRouter()
      await userEvent.setup().click(screen.getByRole('link', { name: 'Sources' }))
      expect(screen.getByRole('heading', { name: 'Sources page' })).toBeTruthy()
    })
  })

  describe('variants', () => {
    it('carries « aria-current » when it is handed one', () => {
      render(
        <MemoryRouter>
          <RouterLink href="/" aria-current="page">
            Atlas
          </RouterLink>
        </MemoryRouter>
      )
      expect(screen.getByRole('link', { name: 'Atlas' }).getAttribute('aria-current')).toBe('page')
    })
  })

  // L3: N/A — the bar hands it a path of its own table. L4: N/A — nothing asynchronous of its own.
  // L5: outside a router React Router throws — the site renders every page inside one, by construction.
})
