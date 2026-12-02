import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AnchorLink } from './AnchorLink'

describe('AnchorLink', () => {
  describe('happy path', () => {
    it('is a link to its path, named by its children', () => {
      render(<AnchorLink href="/sources">Sources</AnchorLink>)
      expect(screen.getByRole('link', { name: 'Sources' }).getAttribute('href')).toBe('/sources')
    })
  })

  describe('variants', () => {
    it('carries « aria-current » when it is handed one', () => {
      render(
        <AnchorLink href="/" aria-current="page">
          Atlas
        </AnchorLink>
      )
      expect(screen.getByRole('link', { name: 'Atlas' }).getAttribute('aria-current')).toBe('page')
    })

    it('carries none when it is handed none', () => {
      render(<AnchorLink href="/a-propos">À propos</AnchorLink>)
      expect(screen.getByRole('link', { name: 'À propos' }).hasAttribute('aria-current')).toBe(
        false
      )
    })
  })

  // L3: N/A — nothing to refuse: the bar hands it a path of its own table.
  // L4: N/A — no async work, no value that can fail to arrive.
  // L5: N/A — an empty path is never handed (`SITE_PATHS`); the bar's suite covers the table.
})
