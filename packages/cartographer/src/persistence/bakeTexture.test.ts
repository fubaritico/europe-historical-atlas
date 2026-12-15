import { afterEach, describe, expect, it, vi } from 'vitest'

import { bakeEventLine } from '@europe-historical-atlas/core/pipeline/bakeProgress'

import {
  bakeAfterSave,
  bakeGesture,
  createBakeTexture,
  isAtlasYear,
  refusalReasonOf,
} from './bakeTexture'
import { createBakeWindow } from './bakeWindow'
import { persistenceWords } from './persistenceWords'

import type { BakeWindowState } from './bakeWindow'
import type { SaveFirstAnswer } from './mapChange'
import type { Notice } from './notice'
import type { BakeEvent } from '@europe-historical-atlas/core/pipeline/bakeProgress'

// ATLAS-598, the dev, 2026-11-29: « Générer la texture » — asked of the dev server.
// CARTO-648, the dev, 2026-12-05: in a window over a veil, each step said, « Annuler » stopping it.

const words = () => persistenceWords('fr')

/**
 * The gesture over a transport, and what it said.
 * @param fetchFile - the transport
 * @returns the gesture, the notices, the window's states and the transport
 */
function gesture(fetchFile: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  const said: Notice[] = []
  const shown: (BakeWindowState | null)[] = []
  const window = createBakeWindow()
  window.subscribe(() => shown.push(window.current()))
  const spy = vi.fn(fetchFile)
  const bake = createBakeTexture({
    fetchFile: spy,
    route: '/__bake',
    window,
    report: (notice) => said.push(notice),
    words,
  })
  return { bake, said, shown, window, fetchFile: spy }
}

/**
 * A transport answering a stream of events, cut where the text is cut.
 * @param pieces - the body's pieces, as they arrive
 * @returns the transport
 */
const streaming =
  (...pieces: string[]) =>
  (): Promise<Response> =>
    Promise.resolve(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            for (const piece of pieces) controller.enqueue(new TextEncoder().encode(piece))
            controller.close()
          },
        })
      )
    )

/** The lines of some events. */
const lines = (...events: BakeEvent[]): string => events.map(bakeEventLine).join('')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createBakeTexture', () => {
  describe('happy path', () => {
    it('shows each step in the window, closes it when done, then says how long it took', async () => {
      const { bake, said, shown, fetchFile } = gesture(
        streaming(
          lines(
            { kind: 'step', step: 'names' },
            { kind: 'step', step: 'ready' },
            { kind: 'done', seconds: 37.4 }
          )
        )
      )
      expect(await bake('1200')).toBe(true)
      expect(fetchFile.mock.calls[0]?.[0]).toBe('/__bake/1200')
      expect(fetchFile.mock.calls[0]?.[1]?.method).toBe('POST')
      expect(shown).toEqual([
        { phase: 'running', year: '1200', step: null },
        { phase: 'running', year: '1200', step: 'names' },
        { phase: 'running', year: '1200', step: 'ready' },
        null,
      ])
      expect(said).toEqual([
        {
          tone: 'success',
          topic: 'texture',
          text: words().t('textureDone', { year: '1200', seconds: '37' }),
        },
      ])
    })
  })

  describe('variants', () => {
    // Mutation: reading each piece as a line would miss an event cut in two.
    it('reads an event cut in two pieces, and a last line with no end', async () => {
      const text = lines({ kind: 'step', step: 'ready' }, { kind: 'done', seconds: 2 }).trimEnd()
      const { bake, shown } = gesture(streaming(text.slice(0, 10), text.slice(10)))
      expect(await bake('1100')).toBe(true)
      expect(shown).toContainEqual({ phase: 'running', year: '1100', step: 'ready' })
    })
  })

  describe('managed errors', () => {
    it('declines a map that is not a year of the atlas, with no request and no window, said', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { bake, said, shown, fetchFile } = gesture(streaming(''))
      expect(await bake('1200-dessin')).toBe(false)
      expect(fetchFile).not.toHaveBeenCalled()
      expect(shown).toEqual([])
      expect(said).toEqual([
        {
          tone: 'warning',
          topic: 'texture',
          text: words().t('textureNotAYear', { name: '1200-dessin' }),
        },
      ])
      expect(warn).toHaveBeenCalledTimes(1)
    })

    it('keeps the window open on the step that failed and the command’s words, said on the console', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { bake, window } = gesture(
        streaming(
          lines(
            { kind: 'step', step: 'images' },
            { kind: 'failed', step: 'images', reason: 'Error: broken' }
          )
        )
      )
      expect(await bake('1300')).toBe(false)
      expect(window.current()).toEqual({
        phase: 'failed',
        year: '1300',
        step: 'images',
        reason: 'Error: broken',
      })
      expect(String(error.mock.calls[0]?.[0])).toContain('Error: broken')
    })

    it('shows the server’s refusal in the window, before any step', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { bake, window } = gesture(() =>
        Promise.resolve(
          new Response(JSON.stringify({ reason: 'the texture of 1100 is still being generated' }), {
            status: 409,
          })
        )
      )
      expect(await bake('1200')).toBe(false)
      expect(window.current()).toMatchObject({
        phase: 'failed',
        step: null,
        reason: 'the texture of 1100 is still being generated',
      })
    })

    it('shows a server gone in the window', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { bake, window } = gesture(() => Promise.reject(new TypeError('Failed to fetch')))
      expect(await bake('1200')).toBe(false)
      expect(window.current()).toMatchObject({
        phase: 'failed',
        reason: 'no answer from the dev server',
      })
      expect(error).toHaveBeenCalledTimes(1)
    })

    // « Annuler »: the request is aborted — the server stops the computation — and a toast says the files before stay.
    it('aborts the request on « Annuler », closes the window and says it was cancelled', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      let signal: AbortSignal | undefined
      const { bake, said, window } = gesture((_input, init) => {
        signal = init?.signal ?? undefined
        return Promise.resolve(
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(new TextEncoder().encode(lines({ kind: 'step', step: 'names' })))
                signal?.addEventListener('abort', () => {
                  controller.error(new DOMException('aborted', 'AbortError'))
                })
              },
            })
          )
        )
      })
      const outcome = bake('1200')
      await vi.waitFor(() => {
        expect(window.current()).toMatchObject({ step: 'names' })
      })
      window.cancel()
      expect(await outcome).toBe(false)
      expect([signal?.aborted, window.current()]).toEqual([true, null])
      expect(said).toEqual([
        { tone: 'info', topic: 'texture', text: words().t('textureCancelled', { year: '1200' }) },
      ])
      expect(warn).toHaveBeenCalledTimes(1)
    })

    // Review QUAL-003: « Annuler » while a refusal's body is read is a cancellation, never a failure.
    it('says a cancellation pressed while a refusal is read', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      let read: (text: string) => void = () => undefined
      const { bake, said, window } = gesture(() =>
        Promise.resolve({
          ok: false,
          status: 409,
          body: null,
          json: () =>
            new Promise(
              (resolve) =>
                (read = (text) => {
                  resolve(JSON.parse(text))
                })
            ),
        } as unknown as Response)
      )
      const outcome = bake('1200')
      await vi.waitFor(() => {
        expect(window.current()).not.toBeNull()
      })
      window.cancel()
      read('{"reason":"the texture of 1100 is still being generated"}')
      expect(await outcome).toBe(false)
      expect(said.map(({ tone }) => tone)).toEqual(['info'])
      expect(error).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    // Mutation: an answer ending with no « done » read as done would close the window on a half generation.
    it('fails an answer that ends before the generation did', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { bake, window } = gesture(streaming(lines({ kind: 'step', step: 'names' })))
      expect(await bake('1200')).toBe(false)
      expect(window.current()).toMatchObject({
        phase: 'failed',
        step: 'names',
        reason: 'the dev server ended its answer before the generation ended',
      })
    })

    it('fails, and stops the server, on a line that is not an event', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      let signal: AbortSignal | undefined
      const { bake, window } = gesture((input, init) => {
        signal = init?.signal ?? undefined
        return streaming('<html>\n')()
      })
      expect(await bake('1200')).toBe(false)
      expect(window.current()).toMatchObject({ phase: 'failed' })
      expect(signal?.aborted).toBe(true)
    })
  })
})

describe('refusalReasonOf', () => {
  it('answers the server’s reason, or its status when it gives none', () => {
    expect([
      refusalReasonOf(409, { reason: 'the texture of 1200 is still being generated' }),
      refusalReasonOf(500, null),
      refusalReasonOf(502, { reason: 12 }),
    ]).toEqual([
      'the texture of 1200 is still being generated',
      'the dev server answered HTTP 500',
      'the dev server answered HTTP 502',
    ])
  })
})

describe('isAtlasYear', () => {
  it('takes a map named by its year alone', () => {
    expect(['1200', '900', '1'].map(isAtlasYear)).toEqual([true, true, true])
  })

  it('refuses a working map, a copy, an autosave, an empty name', () => {
    expect(
      ['1200-dessin', '1200.copy.2026-11-29', '1200.autosave', '', '12000', ' 1200'].map(
        isAtlasYear
      )
    ).toEqual([false, false, false, false, false, false])
  })
})

/**
 * The menu's gesture over a session.
 * @param modified - whether the map holds changes
 * @param answer - the author's answer to « save first? », or a question that cannot be asked
 * @param saved - whether the save lands
 * @returns what happened, in order, what was asked, and what it resolved
 */
async function afterSave(
  modified: boolean,
  answer: SaveFirstAnswer | 'busy',
  saved = true
): Promise<{ order: string[]; asked: string[]; generated: boolean; said: Notice[] }> {
  const order: string[] = []
  const asked: string[] = []
  const said: Notice[] = []
  const generated = await bakeAfterSave({
    bake: (map) => {
      order.push(`bake ${map}`)
      return Promise.resolve(true)
    },
    askSaveFirst: (reason) => {
      asked.push(reason.kind)
      return answer === 'busy'
        ? Promise.reject(new Error('« save first? » is already asking'))
        : Promise.resolve(answer)
    },
    report: (notice) => said.push(notice),
    words,
  })({
    isModified: () => modified,
    save: () => {
      order.push('save')
      return Promise.resolve(saved)
    },
    map: () => '1200',
  })
  return { order, asked, generated, said }
}

describe('bakeAfterSave', () => {
  describe('happy path', () => {
    it('generates a map with no change at once, asking nothing', async () => {
      expect(await afterSave(false, 'yes')).toMatchObject({
        order: ['bake 1200'],
        asked: [],
        generated: true,
      })
    })
  })

  describe('variants', () => {
    // The dev, 2026-12-05: « Voulez-vous enregistrer la carte et lancer la génération ? » — yes saves, then generates.
    it('asks a map holding changes, and on yes saves then generates', async () => {
      expect(await afterSave(true, 'yes')).toMatchObject({
        order: ['save', 'bake 1200'],
        asked: ['bake'],
        generated: true,
      })
    })

    it('generates nothing on no, nor when the question is dismissed', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      for (const answer of ['no', 'cancel'] as const)
        expect(await afterSave(true, answer)).toMatchObject({ order: [], generated: false })
      expect(warn).toHaveBeenCalledTimes(2)
    })
  })

  describe('managed errors', () => {
    it('generates nothing when the save did not land', async () => {
      expect(await afterSave(true, 'yes', false)).toMatchObject({
        order: ['save'],
        generated: false,
      })
    })

    it('says a question that could not be asked, and generates nothing', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { order, said } = await afterSave(true, 'busy')
      expect(order).toEqual([])
      expect(said).toEqual([
        { tone: 'alarm', topic: 'texture', text: words().t('textureAskFailed') },
      ])
      expect(error).toHaveBeenCalledTimes(1)
    })
  })
})

describe('bakeGesture', () => {
  // Review QUAL-001: while the map saves, the page is not yet behind the window — a second click starts nothing.
  it('starts one generation at a time, from the question to the end, said on the console', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    let answer: (yes: SaveFirstAnswer) => void = () => undefined
    const asked = vi.fn(() => new Promise<SaveFirstAnswer>((resolve) => (answer = resolve)))
    const gestureWhole = bakeGesture(
      () => Promise.reject(new Error('not reached')),
      '/__bake',
      asked,
      () => 0,
      words
    )
    const session = { isModified: () => true, save: () => Promise.resolve(true), map: () => '1200' }
    gestureWhole.run(session)
    gestureWhole.run(session)
    expect(asked).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledTimes(1)
    answer('no')
    await vi.waitFor(() => {
      gestureWhole.run(session)
      expect(asked).toHaveBeenCalledTimes(2)
    })
  })
})
