import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

import { describe, expect, it } from 'vitest'

/** The site pages' sheet, found through the interface's public `styles/sheets` export — it sits beside it. */
const PAGE_CSS = join(
  dirname(createRequire(import.meta.url).resolve('@europe-historical-atlas/ui/styles/sheets')),
  'page.css'
)

/**
 * Where the block opened at `open` closes, its nested blocks skipped.
 * @param text - the sheet's text
 * @param open - the index of the block's `{`
 * @returns the index just past its `}`
 */
function blockEnd(text: string, open: number): number {
  let depth = 1
  let at = open + 1
  while (depth > 0 && at < text.length) {
    if (text[at] === '{') depth += 1
    if (text[at] === '}') depth -= 1
    at += 1
  }
  return at
}

/**
 * The declarations of a rule's body, property to value, spaces folded.
 * @param body - what the rule's braces hold
 * @returns its declarations
 */
function declarationsOf(body: string): [string, string][] {
  return body
    .split(';')
    .filter((declaration) => declaration.includes(':'))
    .map((declaration) => {
      const colon = declaration.indexOf(':')
      const value = declaration.slice(colon + 1).trim()
      return [declaration.slice(0, colon).trim(), value.replace(/\s+/g, ' ')]
    })
}

/**
 * The top-level rules of a stylesheet, by selector — each selector of a list on its own, its declarations merged in
 * the order written. At-rules (`@media`…) are skipped whole: the layout asked for holds at every width.
 * @param css - the sheet's text
 * @returns each selector's declarations, property to value
 */
function topLevelRules(css: string): Map<string, Map<string, string>> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules = new Map<string, Map<string, string>>()
  let at = 0
  for (let open = text.indexOf('{'); open !== -1; open = text.indexOf('{', at)) {
    const prelude = text.slice(at, open).trim()
    const close = blockEnd(text, open)
    const declarations = prelude.startsWith('@')
      ? []
      : declarationsOf(text.slice(open + 1, close - 1))
    for (const selector of prelude.startsWith('@') ? [] : prelude.split(',')) {
      const merged = rules.get(selector.trim()) ?? new Map<string, string>()
      for (const [property, value] of declarations) merged.set(property, value)
      rules.set(selector.trim(), merged)
    }
    at = close
  }
  return rules
}

describe('the foot at the bottom of the window — the sheet', () => {
  // jsdom lays nothing out, and Vitest hands a stylesheet over empty: the sheet is read as a file and its rules parsed.
  const rules = topLevelRules(readFileSync(PAGE_CSS, 'utf8'))

  describe('happy path', () => {
    it('makes the page a column at least the window’s height', () => {
      const page = rules.get('.atlas-page')
      expect(page?.get('display')).toBe('flex')
      expect(page?.get('flex-direction')).toBe('column')
      expect(page?.get('min-height')).toBe('100dvh')
    })

    it('makes the content grow, so the foot after it is pushed to the bottom, never shrunk', () => {
      expect(rules.get('.atlas-page__main')?.get('flex')).toBe('1 0 auto')
    })
  })

  describe('variants', () => {
    it('lays the foot in the flow — never fixed over the page', () => {
      expect(rules.get('.atlas-site-footer')?.get('position')).toBeUndefined()
    })
  })

  describe('managed errors', () => {
    it('reads a selector of a list on its own, and skips what an at-rule holds', () => {
      const parsed = topLevelRules(
        '.a, .b { color: red } @media (width < 1px) { .a { color: blue } }'
      )
      expect(parsed.get('.a')?.get('color')).toBe('red')
      expect(parsed.get('.b')?.get('color')).toBe('red')
    })
  })

  // L4: N/A — a sheet missing from the interface fails its read, loudly, as any thrown error in a suite.

  describe('edge cases', () => {
    it('ignores a rule written in a comment', () => {
      const parsed = topLevelRules('/* .a { color: blue } */ .a { color: red }')
      expect(parsed.get('.a')?.get('color')).toBe('red')
    })
  })
})
