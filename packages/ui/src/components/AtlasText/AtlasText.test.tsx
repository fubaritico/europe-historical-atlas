import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { RichTextError } from '@europe-historical-atlas/core/i18n/richText'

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
    it('builds a text’s markup as elements: a key as the atlas’s key, a link, an emphasis', () => {
      const { container } = render(
        <AtlasText
          variant="body"
          html={'Appuyez sur <kbd>Échap</kbd>, lisez <a href="/sources">les <em>sources</em></a>.'}
        />
      )
      const paragraph = container.querySelector('p')
      expect(paragraph?.textContent).toBe('Appuyez sur Échap, lisez les sources.')
      expect(paragraph?.querySelector('kbd.atlas-kbd')?.textContent).toBe('Échap')
      expect(screen.getByRole('link', { name: 'les sources' }).getAttribute('href')).toBe(
        '/sources'
      )
      expect(paragraph?.querySelector('a em')?.textContent).toBe('sources')
    })

    it('builds an element that holds nothing, and names a class and a label’s field as React does', () => {
      const { container } = render(
        <AtlasText
          variant="body"
          html={'a<br>b <span class="x">c</span> <label for="f">d</label>'}
        />
      )
      expect(container.querySelector('p br')).not.toBeNull()
      expect(container.querySelector('span.x')?.textContent).toBe('c')
      expect(container.querySelector('label')?.getAttribute('for')).toBe('f')
    })

    it('writes an escaped character as itself, never as markup', () => {
      const { container } = render(<AtlasText variant="body" html={'1 &lt;b&gt; 2'} />)
      expect(container.querySelector('p')?.textContent).toBe('1 <b> 2')
      expect(container.querySelector('b')).toBeNull()
    })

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

  describe('managed errors', () => {
    it('throws on forbidden markup, rather than show it or drop it in silence', () => {
      expect(() =>
        render(<AtlasText variant="body" html={'<img src="x" onerror="alert(1)">'} />)
      ).toThrow(RichTextError)
    })
  })

  describe('unmanaged errors', () => {
    it('never lets a script into the page through a text', () => {
      expect(() => render(<AtlasText variant="body" html="a<script>alert(1)</script>" />)).toThrow(
        RichTextError
      )
      expect(document.querySelector('script')).toBeNull()
    })
  })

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
