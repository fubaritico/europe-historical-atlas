import { describe, expect, it } from 'vitest'

import { createLocaleStore } from './localeStore'
import { keepPageLanguage } from './pageLanguage'

describe('keepPageLanguage', () => {
  it('says the store’s language at once', () => {
    const root = { lang: '' }
    keepPageLanguage(createLocaleStore('fr'), root)
    expect(root.lang).toBe('fr')
  })

  it('follows the store when it changes, until stopped', () => {
    const store = createLocaleStore('fr')
    const root = { lang: '' }
    const stop = keepPageLanguage(store, root)
    store.set('en')
    expect(root.lang).toBe('en')
    stop()
    store.set('fr')
    expect(root.lang).toBe('en')
  })
})
