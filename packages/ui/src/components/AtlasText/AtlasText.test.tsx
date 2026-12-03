import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AtlasText } from './AtlasText'
import { ATLAS_TEXT_ELEMENTS, ATLAS_TEXT_VARIANTS } from './atlasTextVariants'

describe('AtlasText', () => {
  describe('happy path', () => {
    it('sets a page title as the page’s heading, in its role’s class and the design system’s Typography', () => {
      render(<AtlasText variant="title">L’Atlas</AtlasText>)
      const heading = screen.getByRole('heading', { level: 1, name: 'L’Atlas' })
      expect(heading.classList.contains('atlas-text--title')).toBe(true)
      expect(heading.classList.contains('ui-typography')).toBe(true)
      // `inherit`: no type of the design system's own, the role's class sets it.
      expect(heading.className).not.toMatch(/ui-typography--h1/)
    })
  })

  describe('variants', () => {
    it.each(ATLAS_TEXT_VARIANTS)('renders the %s role as its own element by default', (variant) => {
      const { container } = render(<AtlasText variant={variant}>texte</AtlasText>)
      expect(container.firstElementChild?.tagName.toLowerCase()).toBe(ATLAS_TEXT_ELEMENTS[variant])
      expect(container.firstElementChild?.classList.contains(`atlas-text--${variant}`)).toBe(true)
    })

    it('takes the element it is given over its role’s, the look unchanged', () => {
      render(
        <AtlasText variant="section" as="h3">
          Date par date
        </AtlasText>
      )
      const heading = screen.getByRole('heading', { level: 3 })
      expect(heading.classList.contains('atlas-text--section')).toBe(true)
    })

    it('keeps the caller’s class and id beside its own', () => {
      render(
        <AtlasText variant="body" id="voir" className="marge">
          Un paragraphe.
        </AtlasText>
      )
      const paragraph = screen.getByText('Un paragraphe.')
      expect(paragraph.id).toBe('voir')
      expect(paragraph.classList.contains('marge')).toBe(true)
      expect(paragraph.classList.contains('atlas-text')).toBe(true)
    })
  })

  // L3: N/A — a role and a text are all it takes; the types refuse an unknown role or element.

  // L4: N/A — nothing is fetched, nothing is read from the outside.

  describe('edge cases', () => {
    it('holds inline elements — a link, a key — inside a paragraph', () => {
      render(
        <AtlasText variant="body">
          Les sources <a href="/sources">page par page</a>.
        </AtlasText>
      )
      expect(screen.getByRole('link', { name: 'page par page' }).closest('p')).not.toBeNull()
    })
  })
})
