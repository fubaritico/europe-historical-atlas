import { describe, expect, it } from 'vitest'

import {
  YEAR_BAKE_STEPS,
  bakeDoneLine,
  bakeEventLine,
  bakeEventOf,
  bakeFailureReason,
  bakeStepLine,
  isBakeProgressLine,
  isYearBakeStep,
  stepOfBakeLine,
} from './bakeProgress'

import type { BakeEvent } from './bakeProgress'

describe('bakeProgress', () => {
  it('reads back every step from the line written for it', () => {
    for (const step of YEAR_BAKE_STEPS) expect(stepOfBakeLine(bakeStepLine(1200, step))).toBe(step)
  })

  it('reads a line with its end of line and its spaces', () => {
    expect(stepOfBakeLine('  [bake] 1100: start images\r')).toBe('images')
  })

  it('reads no step from a step time, a warning or an unknown step', () => {
    expect(stepOfBakeLine('[bake] 1200: ready in 4.2 s')).toBeNull()
    expect(stepOfBakeLine('[atlas] a border hand is not drawn')).toBeNull()
    expect(stepOfBakeLine('[bake] 1200: start everything')).toBeNull()
  })

  it('tells the progress lines it writes from any other line', () => {
    expect(isBakeProgressLine(bakeStepLine(1300, 'images'))).toBe(true)
    expect(isBakeProgressLine(bakeDoneLine(1300, 'images', 4210))).toBe(true)
    // A real error that happens to start with the tag is not progress.
    expect(isBakeProgressLine('[bake] 1300: Error: a distance is broken')).toBe(false)
  })

  it('tells a step from any other word', () => {
    expect(isYearBakeStep('ready')).toBe(true)
    expect(isYearBakeStep('Ready')).toBe(false)
  })
})

// CARTO-648: what the dev server tells the page while « Générer la texture » runs, one JSON a line.

describe('bake events', () => {
  describe('happy path', () => {
    it('reads back every event from the line it is sent as', () => {
      const events: BakeEvent[] = [
        { kind: 'step', step: 'images' },
        { kind: 'done', seconds: 12.5 },
        { kind: 'failed', step: 'ready', reason: 'broken' },
        { kind: 'failed', step: null, reason: 'could not run' },
      ]
      for (const event of events) {
        const line = bakeEventLine(event)
        expect(line.endsWith('\n')).toBe(true)
        expect(bakeEventOf(line.trimEnd())).toEqual(event)
      }
    })
  })

  describe('unmanaged errors', () => {
    // Mutation: a line read leniently could be taken for « done » and close the window on a half generation.
    it('reads no event from what is not one', () => {
      for (const line of [
        'not json',
        '42',
        'null',
        '{"kind":"done"}',
        '{"kind":"done","seconds":"12"}',
        '{"kind":"step","step":"everything"}',
        '{"kind":"failed","step":"everything","reason":"x"}',
        '{"kind":"failed","step":"ready"}',
        '{"kind":"started"}',
      ])
        expect(bakeEventOf(line)).toBeNull()
    })
  })
})

describe('bakeFailureReason', () => {
  it('answers the last line the command said', () => {
    expect(bakeFailureReason('a warning\n\nError: territories.json does not read\n  \n', 1)).toBe(
      'Error: territories.json does not read'
    )
  })

  // Mutation: a command killed after announcing a step would give « [bake] 1200: start ready » as its reason.
  it('leaves out the lines announcing a step or its time, written by the same builders', () => {
    const output = [
      bakeDoneLine(1200, 'names', 3100),
      'Error: broken',
      bakeStepLine(1200, 'ready'),
      '',
    ].join('\n')
    expect(bakeFailureReason(output, 1)).toBe('Error: broken')
  })

  it('answers the exit code of a command that said nothing', () => {
    expect([bakeFailureReason('', 1), bakeFailureReason(' \n', null)]).toEqual([
      'the command ended with code 1',
      'the command ended with code null',
    ])
  })
})
