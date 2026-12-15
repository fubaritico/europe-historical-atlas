import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

/**
 * Unmounts whatever a test rendered, after every test (ATLAS-519, when React came to the atlas).
 *
 * `@testing-library/react` registers this hook by itself only when the runner's hooks are globals, and every config
 * here imports `describe`/`it`/`expect` explicitly — so without this file renders pile up in the same document, and a
 * query finds the previous test's element as well as this one's (the Cartographer's `vitest.setup.ts`, same reason).
 */
afterEach(() => {
  cleanup()
})

/**
 * `showModal()` and `close()` on `<dialog>`, because jsdom has neither — and the design system's `Modal` drives the
 * native element through them (`MessageDialog`, ATLAS-618). The stand-in does what a test can observe: it sets and
 * removes `open`, focuses an `autofocus` descendant on opening, and gives the focus back on closing — the Cartographer's
 * own stand-in (`packages/cartographer/vitest.setup.ts`), the same steps.
 */
const focusedBeforeOpening = new WeakMap<HTMLDialogElement, Element | null>()

HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  focusedBeforeOpening.set(this, document.activeElement)
  this.setAttribute('open', '')
  this.querySelector<HTMLElement>('[autofocus]')?.focus()
}
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute('open')
  const before = focusedBeforeOpening.get(this)
  focusedBeforeOpening.delete(this)
  if (before instanceof HTMLElement) before.focus()
  this.dispatchEvent(new Event('close'))
}
