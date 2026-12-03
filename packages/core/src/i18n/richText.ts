/**
 * A text with markup (the dev, 2026-12-03: a text component « doit accepter du html et le sanitizer par sécurité »),
 * read here into a tree of plain nodes, which the interface builds as elements one by one — never handed to the
 * browser as HTML.
 *
 * **What is forbidden, not what is allowed** (the dev, same day, refusing a list of allowed tags: « il faut que tu
 * interdises »): any tag passes but those active by nature, and any attribute but those that act. A text's danger
 * lies only there — an element that runs, loads, submits or escapes its namespace, an attribute that runs a handler,
 * loads a resource or leads to a script. **Anything forbidden throws**, as a message the catalogue cannot build does
 * (`catalogue.ts`): a defect of the text, caught by the tests that read every catalogue.
 */

/** The tags a text may never hold: they run, load, submit, or open another namespace. */
export const FORBIDDEN_TAGS: ReadonlySet<string> = new Set([
  'script',
  'style',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'link',
  'meta',
  'base',
  'template',
  'slot',
  'form',
  'input',
  'button',
  'select',
  'option',
  'textarea',
  'svg',
  'math',
  'noscript',
  'portal',
])

/**
 * The attributes a text may never write, besides every `on…` handler: they load, run or ping — and `tabindex`, which
 * would make a word a stop of the keyboard's path that does nothing.
 */
export const FORBIDDEN_ATTRIBUTES: ReadonlySet<string> = new Set([
  'style',
  'src',
  'srcset',
  'srcdoc',
  'formaction',
  'action',
  'background',
  'poster',
  'xlink:href',
  'ping',
  'data',
  'codebase',
  'dynsrc',
  'lowsrc',
  'tabindex',
])

/**
 * An address a text may write: a page of the site — `/` or `/…`, never `//` nor `/\`, which a browser reads as another
 * host — or `https:`; with no space and no backslash anywhere (and no control character: `hasControlCharacter`).
 */
const SAFE_HREF = /^(?:\/(?![/\\])|https:\/\/)[^\s\\]*$/

/**
 * Whether an address holds a control character, which a browser may drop before reading the rest.
 * @param value - the address
 * @returns whether one is there
 */
function hasControlCharacter(value: string): boolean {
  for (let at = 0; at < value.length; at += 1) {
    const code = value.charCodeAt(at)
    if (code < 0x20 || code === 0x7f) return true
  }
  return false
}

/** The elements that hold nothing and close themselves. */
const VOID_TAGS: ReadonlySet<string> = new Set(['br', 'hr', 'wbr'])

/** A piece of a text: words, or an element with its attributes and its own pieces inside. */
export type RichNode =
  | {
      /** Plain words, entities decoded. */
      kind: 'text'
      /** The words. */
      text: string
    }
  | {
      /** An element. */
      kind: 'element'
      /** Its tag, in lower case. */
      tag: string
      /** Its attributes, by name in lower case, values decoded — none of them forbidden. */
      attributes: Readonly<Record<string, string>>
      /** What it holds — none for an element that closes itself. */
      children: RichNode[]
    }

/** What a text that holds something forbidden throws: its reason, and the text. */
export class RichTextError extends Error {
  /**
   * @param reason - what in the text is forbidden
   * @param source - the text
   */
  constructor(reason: string, source: string) {
    super(`[Atlas] a text holds forbidden markup — ${reason}: « ${source} »`)
    this.name = 'RichTextError'
  }
}

/** A tag, opening or closing, with what follows its name up to its `>`. */
const TAG = /<(\/?)([A-Za-z][A-Za-z0-9-]*)([^<>]*)>/g

/** One attribute: its name, and its value in double quotes. */
const ATTRIBUTE = /\s+([A-Za-z][A-Za-z0-9:_-]*)="([^"]*)"/y

/** The entities a text may write, and what they stand for. */
const ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
}

/**
 * Words between two tags, their entities decoded; a stray `<` or `>` refused, as markup no one can read.
 * @param words - the raw words
 * @param source - the whole text, for the error
 * @returns the words
 */
function decode(words: string, source: string): string {
  if (/[<>]/.test(words)) throw new RichTextError('a « < » or « > » outside a tag', source)
  return words.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity] ?? entity)
}

/**
 * A tag's attributes, each `name="value"`, none forbidden; an address only to a page of the site or `https:`.
 * @param written - what follows the tag's name
 * @param source - the whole text, for the error
 * @returns the attributes
 */
function attributesOf(written: string, source: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  const rest = written.replace(/\s*\/?\s*$/, '')
  ATTRIBUTE.lastIndex = 0
  while (ATTRIBUTE.lastIndex < rest.length) {
    const start = ATTRIBUTE.lastIndex
    const match = ATTRIBUTE.exec(rest)
    if (match === null)
      throw new RichTextError(`an attribute it cannot read: ${rest.slice(start)}`, source)
    const name = (match[1] ?? '').toLowerCase()
    const value = decode(match[2] ?? '', source)
    if (name.startsWith('on') || FORBIDDEN_ATTRIBUTES.has(name))
      throw new RichTextError(`the attribute « ${name} » is forbidden`, source)
    if (name === 'href' && !(SAFE_HREF.test(value) && !hasControlCharacter(value)))
      throw new RichTextError(`an address must be a page of the site or https: ${value}`, source)
    attributes[name] = value
  }
  return attributes
}

/** The elements still open while a text is read, innermost last. */
type OpenElements = { tag: string; children: RichNode[] }[]

/**
 * One tag met in a text: a closing one pairs with the innermost open element, an opening one is added where the
 * reading stands and, unless it holds nothing, opened.
 * @param tag - its name, in lower case
 * @param closing - whether it closes
 * @param written - what follows its name
 * @param into - where the reading stands
 * @param open - the elements still open
 * @param source - the whole text, for the error
 */
function meetTag(
  tag: string,
  closing: boolean,
  written: string,
  into: RichNode[],
  open: OpenElements,
  source: string
): void {
  if (FORBIDDEN_TAGS.has(tag) || tag.includes('-'))
    throw new RichTextError(`the tag « ${tag} » is forbidden`, source)
  if (closing) {
    if (written.trim() !== '') throw new RichTextError(`a closing « ${tag} » takes nothing`, source)
    if (open.pop()?.tag !== tag) throw new RichTextError(`« ${tag} » closed out of order`, source)
    return
  }
  const children: RichNode[] = []
  into.push({ kind: 'element', tag, attributes: attributesOf(written, source), children })
  if (!VOID_TAGS.has(tag)) open.push({ tag, children })
}

/**
 * Read a text, refusing what is forbidden.
 * @param source - the text, as a catalogue writes it
 * @returns its pieces, in order
 * @throws {RichTextError} when the text holds a forbidden tag or attribute, or tags it cannot pair
 */
export function parseRichText(source: string): RichNode[] {
  const root: RichNode[] = []
  const open: OpenElements = []
  const into = (): RichNode[] => open.at(-1)?.children ?? root
  let at = 0
  for (const match of source.matchAll(TAG)) {
    const [whole, closing, name = '', written = ''] = match
    const words = source.slice(at, match.index)
    if (words !== '') into().push({ kind: 'text', text: decode(words, source) })
    at = match.index + whole.length
    meetTag(name.toLowerCase(), closing === '/', written, into(), open, source)
  }
  const rest = source.slice(at)
  if (rest !== '') into().push({ kind: 'text', text: decode(rest, source) })
  const unclosed = open.at(-1)
  if (unclosed !== undefined) throw new RichTextError(`« ${unclosed.tag} » left open`, source)
  return root
}
