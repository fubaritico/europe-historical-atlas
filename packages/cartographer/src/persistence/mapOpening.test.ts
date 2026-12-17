import { describe, expect, it, vi } from 'vitest'

import { followMapOpening } from './mapOpening'

/**
 * A promise and the hands that settle it.
 * @returns the promise, its resolve and its reject
 */
function deferred() {
  let resolve: (value?: unknown) => void = () => undefined
  let reject: (reason?: unknown) => void = () => undefined
  const promise = new Promise<unknown>((ok, ko) => {
    resolve = ok
    reject = ko
  })
  return { promise, resolve, reject }
}

/**
 * Follow an opening whose two parts the test settles.
 * @returns the parts, what was said, and the following
 */
function follow(opened = true) {
  const read = deferred()
  const backdrop = deferred()
  const said: string[] = []
  const backdropFailed = vi.fn()
  const done = followMapOpening({
    read: read.promise,
    backdrop: backdrop.promise,
    opened: () => opened,
    close: () => said.push('closed'),
    setOpening: (opening) => said.push(opening ? 'opening' : 'settled'),
    backdropFailed,
  })
  return { read, backdrop, said, backdropFailed, done }
}

describe('followMapOpening', () => {
  describe('happy path', () => {
    it('says the map opening at once, and settled once read and prepared', async () => {
      const { read, backdrop, said, backdropFailed, done } = follow()
      expect(said).toEqual(['opening'])
      read.resolve()
      backdrop.resolve()
      await done
      expect(said).toEqual(['opening', 'settled'])
      expect(backdropFailed).not.toHaveBeenCalled()
    })
  })

  describe('variants', () => {
    it('stays opening while the backdrop is still prepared, the file read', async () => {
      const { read, backdrop, said, done } = follow()
      read.resolve()
      await Promise.resolve()
      await Promise.resolve()
      expect(said).toEqual(['opening'])
      backdrop.resolve()
      await done
      expect(said).toEqual(['opening', 'settled'])
    })
  })

  describe('managed errors', () => {
    // The dev: « modal, petit message, OK, la carte ne s'ouvre pas, les menus se réactivent »
    // The dev: « si elle ne peut pas être rendue complètement, on ne peut pas la voir »
    it('says a failed backdrop in the dialogue, closes the map, then settles the opening', async () => {
      const { read, backdrop, said, backdropFailed, done } = follow()
      read.resolve()
      backdrop.reject(new Error('worker died'))
      await done
      expect(backdropFailed).toHaveBeenCalledTimes(1)
      expect(said).toEqual(['opening', 'closed', 'settled'])
    })

    it('closes a map whose read failed — said by its session —, the backdrop prepared', async () => {
      const { read, backdrop, said, backdropFailed, done } = follow(false)
      read.resolve()
      backdrop.resolve()
      await done
      expect(backdropFailed).not.toHaveBeenCalled()
      expect(said).toEqual(['opening', 'closed', 'settled'])
    })
  })

  describe('variants, a failure', () => {
    // A file refused in a second is not left on screen for the ten of the backdrop's bake
    it('closes the map as soon as its read fails, the backdrop still prepared', async () => {
      const { read, backdrop, said, done } = follow(false)
      read.resolve()
      await Promise.resolve()
      await Promise.resolve()
      expect(said).toEqual(['opening', 'closed', 'settled'])
      backdrop.resolve()
      await done
      expect(said).toEqual(['opening', 'closed', 'settled'])
    })

    it('says nothing of a backdrop failing after the map was closed, the dialogue holding why', async () => {
      const { read, backdrop, said, backdropFailed, done } = follow(false)
      read.resolve()
      backdrop.reject(new Error('late'))
      await done
      expect(backdropFailed).not.toHaveBeenCalled()
      expect(said).toEqual(['opening', 'closed', 'settled'])
    })
  })

  describe('unmanaged errors', () => {
    it('closes the map and settles the opening, said in the console, when the read rejects', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { read, backdrop, said, backdropFailed, done } = follow()
      read.reject(new Error('unexpected'))
      backdrop.resolve()
      await done
      expect(said).toEqual(['opening', 'closed', 'settled'])
      expect(backdropFailed).not.toHaveBeenCalled()
      expect(error).toHaveBeenCalledTimes(1)
      error.mockRestore()
    })
  })

  // L5: N/A — two promises; their order is the variants' subject
})
