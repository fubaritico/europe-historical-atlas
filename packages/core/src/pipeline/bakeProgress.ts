/**
 * **What a year's generation says as it goes** (CARTO-648, the dev, 2026-12-05: while « Générer la texture » runs, a
 * window says what is being done) — the contracts of its two hops, each read by both its ends so a line cannot be
 * written one way and read another: the atlas's `bake:year` writes a line as each step starts, which the Cartographer's
 * dev server reads; the dev server tells its page one event a line, a JSON, which the page reads.
 *
 * Also the suffix a generated file is written under before it is whole: renamed once written, so a file half written
 * never stands under its real name, and removed when the generation is stopped (the dev, same evening: on any problem
 * the file being generated is deleted, the files before it kept).
 */

/** A year's steps, in the order `bake:year` runs them. */
export const YEAR_BAKE_STEPS = [
  'names',
  'overlaps',
  'bands',
  'tiles',
  'fills',
  'ready',
  'images',
] as const

/**
 * One of a year's steps: the names placed, the overlaps computed, the bands' distances measured whole and by tile,
 * the fills written ready to lay, the year settled with its tribes (ATLAS-598, ATLAS-638).
 */
export type YearBakeStep = (typeof YEAR_BAKE_STEPS)[number]

/** The suffix a generated file carries while it is being written. */
export const PART_SUFFIX = '.part'

/** A line announcing a step: `[bake] 1200: start bands`. */
const STEP_LINE = /^\[bake\] \d{1,4}: start ([a-z]+)$/

/** A line saying a step's time: `[bake] 1200: bands in 4.2 s`. */
const DONE_LINE = /^\[bake\] \d{1,4}: [a-z]+ in \d+\.\d s$/

/**
 * Whether a word is one of a year's steps.
 * @param word - what a line named
 * @returns `true` for a step of {@link YEAR_BAKE_STEPS}
 */
export function isYearBakeStep(word: string): word is YearBakeStep {
  return (YEAR_BAKE_STEPS as readonly string[]).includes(word)
}

/**
 * The line `bake:year` writes as a step starts.
 * @param year - the year generated
 * @param step - the step starting
 * @returns the line, without its end of line
 */
export function bakeStepLine(year: number, step: YearBakeStep): string {
  return `[bake] ${String(year)}: start ${step}`
}

/**
 * The line `bake:year` writes once a step is done.
 * @param year - the year generated
 * @param step - the step done
 * @param ms - the time it took, in ms
 * @returns the line, without its end of line
 */
export function bakeDoneLine(year: number, step: YearBakeStep, ms: number): string {
  return `[bake] ${String(year)}: ${step} in ${(ms / 1000).toFixed(1)} s`
}

/**
 * Whether a line of `bake:year` only says where it is — a step starting or its time — and not why it stopped.
 * @param line - one line of what the command wrote
 * @returns `true` for a line {@link bakeStepLine} or {@link bakeDoneLine} wrote
 */
export function isBakeProgressLine(line: string): boolean {
  const trimmed = line.trim()
  return STEP_LINE.test(trimmed) || DONE_LINE.test(trimmed)
}

/**
 * Why `bake:year` ended badly: the last line it said that is not its progress, or its exit.
 * @param output - what the command wrote on its error stream
 * @param code - its exit code, or `null` when it was stopped
 * @returns the reason, a sentence
 */
export function bakeFailureReason(output: string, code: number | null): string {
  const lines = output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !isBakeProgressLine(line))
  return lines[lines.length - 1] ?? `the command ended with code ${String(code)}`
}

/**
 * The step a line of `bake:year` announces.
 * @param line - one line of what the command wrote
 * @returns the step starting, or `null` for any other line — a step's time, a warning
 */
export function stepOfBakeLine(line: string): YearBakeStep | null {
  const word = STEP_LINE.exec(line.trim())?.[1]
  return word !== undefined && isYearBakeStep(word) ? word : null
}

/** One thing the Cartographer's dev server tells its page while a year is generated. */
export type BakeEvent =
  /** A step starts. */
  | { readonly kind: 'step'; readonly step: YearBakeStep }
  /** Every step is done and every file written: how long it took, in seconds. */
  | { readonly kind: 'done'; readonly seconds: number }
  /** The generation stopped on a fault: the step it was in (`null` before the first), and why, in the command's words. */
  | { readonly kind: 'failed'; readonly step: YearBakeStep | null; readonly reason: string }

/**
 * The line an event is sent as.
 * @param event - the event
 * @returns its JSON, with its end of line
 */
export function bakeEventLine(event: BakeEvent): string {
  return `${JSON.stringify(event)}\n`
}

/**
 * The JSON object a line holds.
 * @param line - the line
 * @returns its fields, or `null` when it is not a JSON object
 */
function fieldsOf(line: string): Record<string, unknown> | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(line)
  } catch {
    // Not JSON: not an event — the caller says so.
    return null
  }
  return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null
}

/**
 * A failure's fields read as one.
 * @param fields - the line's fields, its kind `failed`
 * @returns the failure, or `null` without a reason or with a step nobody knows — never read as « before the first step »
 */
function failureOf(fields: Record<string, unknown>): BakeEvent | null {
  if (typeof fields.reason !== 'string') return null
  if (fields.step === null) return { kind: 'failed', step: null, reason: fields.reason }
  return typeof fields.step === 'string' && isYearBakeStep(fields.step)
    ? { kind: 'failed', step: fields.step, reason: fields.reason }
    : null
}

/**
 * Read one line the dev server sent.
 * @param line - the line, without its end
 * @returns the event, or `null` when the line is not one — which the page says, never reads as an end
 */
export function bakeEventOf(line: string): BakeEvent | null {
  const fields = fieldsOf(line)
  if (fields === null) return null
  switch (fields.kind) {
    case 'step':
      return typeof fields.step === 'string' && isYearBakeStep(fields.step)
        ? { kind: 'step', step: fields.step }
        : null
    case 'done':
      return typeof fields.seconds === 'number' && Number.isFinite(fields.seconds)
        ? { kind: 'done', seconds: fields.seconds }
        : null
    case 'failed':
      return failureOf(fields)
    default:
      return null
  }
}
