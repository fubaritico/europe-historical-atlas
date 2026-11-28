/**
 * The command's own usage, said with each refusal. **Words, never flags**: `payload run` hands a script its plain words
 * alone and keeps every `--flag` for itself (3.92, `bin/index.js`: `process.argv` rebuilt from minimist's `_`) — an
 * `--essai` was swallowed so on 2026-11-28, and the trial wrote the real base. So the mode is a word, required first:
 * a lost word refuses the command instead of writing.
 */
export const BATCH_USAGE =
  'usage : pnpm cms:batch essai|ecrire <fichier.json> [resultat=<fichier.json>] [rythme=<opérations par seconde>] — ex. pnpm cms:batch essai lots/1200-rhin.json'

/** What the command is asked. */
export interface BatchAsked {
  /** The file of operations. */
  readonly file: string
  /** Whether it runs on a copy of the base (`essai`), the base left as it was — `false` only for `ecrire`. */
  readonly dryRun: boolean
  /** Where the result is written — `<file>.resultat.json` unless said. */
  readonly out: string
  /** How many operations a second at most — {@link DEFAULT_PACE} unless said. */
  readonly pace: number
}

/** Operations a second at most, unless `rythme=` says: the admin stays answering while a large file runs. */
export const DEFAULT_PACE = 20

/** The two modes, the first word. */
const MODES: Readonly<Record<string, boolean>> = { essai: true, ecrire: false }

/**
 * A pace, as `rythme=` gives it.
 * @param text - the value written
 * @returns the operations a second
 * @throws {Error} when it is not a number above 0
 */
function paceOf(text: string): number {
  const value = Number(text)
  if (!Number.isFinite(value) || value <= 0)
    throw new Error(
      `rythme= attend un nombre d’opérations par seconde, plus grand que 0 — ${BATCH_USAGE}`
    )
  return value
}

/**
 * The words after the mode: the files, and the two options.
 * @param words - the words
 * @returns the files named, the result path if given, the pace
 * @throws {Error} on a word that is neither a file nor a known option
 */
function readWords(words: readonly string[]): {
  files: string[]
  out: string | undefined
  pace: number
} {
  const files: string[] = []
  let out: string | undefined
  let pace = DEFAULT_PACE
  for (const word of words) {
    if (word.startsWith('resultat=')) out = word.slice('resultat='.length)
    else if (word.startsWith('rythme=')) pace = paceOf(word.slice('rythme='.length))
    else if (word.startsWith('-') || word.includes('='))
      throw new Error(`mot inconnu « ${word} » — ${BATCH_USAGE}`)
    else files.push(word)
  }
  return { files, out, pace }
}

/**
 * Read the command's arguments: the mode first — `essai` runs on a copy of the base, `ecrire` writes it — then the file,
 * then `resultat=<path>` for where the result goes and `rythme=<n>` for how many operations a second at most. Anything
 * else is refused with the usage, a flag above all: it would never have reached the script.
 * @param argv - the words after the script's name
 * @returns what is asked
 * @throws {Error} when the mode or the file is missing, a word is unknown, or `rythme=` is no positive number
 */
export function parseBatchArgs(argv: readonly string[]): BatchAsked {
  const [mode, ...rest] = argv
  const dryRun = mode === undefined ? undefined : MODES[mode]
  if (dryRun === undefined) throw new Error(`le premier mot est essai ou ecrire — ${BATCH_USAGE}`)
  const { files, out, pace } = readWords(rest)
  const [file, ...more] = files
  if (file === undefined) throw new Error(`le fichier manque — ${BATCH_USAGE}`)
  if (more.length > 0)
    throw new Error(`un seul fichier attendu, « ${more.join(' ')} » en plus — ${BATCH_USAGE}`)
  if (out === '') throw new Error(`resultat= attend un chemin — ${BATCH_USAGE}`)
  return { file, dryRun, out: out ?? file.replace(/(\.json)?$/, '.resultat.json'), pace }
}
