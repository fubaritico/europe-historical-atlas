import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AnchorLink } from '../AnchorLink'

import { ButtonLink } from './ButtonLink'

import type { SiteLinkProps } from '../SiteNav'

/** A stand-in for the router's link, marking what it made. */
function MarkedLink({ href, children, className }: Readonly<SiteLinkProps>) {
  // Render
  return (
    <a href={href} className={className} data-made-by="router">
      {children}
    </a>
  )
}

describe('ButtonLink', () => {
  describe('happy path', () => {
    it('is a link to its address, dressed in the design system’s Button skin and its variant', () => {
      render(
        <ButtonLink href="/atlas" variant="dark" link={AnchorLink}>
          Ouvrir l’atlas
        </ButtonLink>
      )
      const link = screen.getByRole('link', { name: 'Ouvrir l’atlas' })
      expect(link.getAttribute('href')).toBe('/atlas')
      expect(link.classList.contains('ui-button')).toBe(true)
      expect(link.classList.contains('atlas-button-link')).toBe(true)
      expect(link.classList.contains('atlas-button-link--dark')).toBe(true)
      expect(screen.queryByRole('button')).toBeNull()
    })
  })

  describe('variants', () => {
    it('wears the light variant', () => {
      render(
        <ButtonLink href="/a-propos" variant="light" link={AnchorLink}>
          Comment c’est fait
        </ButtonLink>
      )
      expect(screen.getByRole('link').classList.contains('atlas-button-link--light')).toBe(true)
    })

    it('draws an arrow after its words, hidden from a screen reader, its name unchanged', () => {
      render(
        <ButtonLink href="/atlas" variant="dark" link={AnchorLink} arrow>
          Ouvrir l’atlas
        </ButtonLink>
      )
      const link = screen.getByRole('link', { name: 'Ouvrir l’atlas' })
      const arrow = link.querySelector('svg.atlas-button-link__arrow')
      expect(arrow?.getAttribute('aria-hidden')).toBe('true')
      expect(link.lastElementChild).toBe(arrow)
    })

    it('is made by the link it is handed — the router’s on the site', () => {
      render(
        <ButtonLink href="/a-propos" variant="light" link={MarkedLink}>
          Comment c’est fait
        </ButtonLink>
      )
      const link = screen.getByRole('link')
      expect(link.getAttribute('data-made-by')).toBe('router')
      expect(link.classList.contains('atlas-button-link')).toBe(true)
    })
  })

  describe('managed errors', () => {
    // L3: N/A — an address, words, a variant and a link are all it takes; the types require them.
    it('has no arrow unless asked', () => {
      render(
        <ButtonLink href="/atlas" variant="dark" link={AnchorLink}>
          Ouvrir l’atlas
        </ButtonLink>
      )
      expect(screen.getByRole('link').querySelector('svg')).toBeNull()
    })
  })

  // L4: N/A — nothing is fetched; a link that drops the class it is handed is that link's own fault.

  describe('edge cases', () => {
    it('leads to an address outside the site’s routes all the same', () => {
      render(
        <ButtonLink href="/atlas/?year=1100" variant="dark" link={AnchorLink}>
          1100
        </ButtonLink>
      )
      expect(screen.getByRole('link').getAttribute('href')).toBe('/atlas/?year=1100')
    })
  })
})
