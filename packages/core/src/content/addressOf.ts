/**
 * The address of a page of sources (ATLAS-617): the last part of its URL, made from a name — `royaume-de-france`,
 * `sisic-1925`. Pure, so the index that names a page and the build that writes it agree by construction.
 */

/**
 * A name as a part of an address: lower case, without accents, its words joined by hyphens.
 * @param name - the name, in any script
 * @returns the address part — empty when the name has no Latin letter nor digit
 */
export function slugOf(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Something that gets an address: its key, unique among its kind, and the name the address is made from. */
export interface Addressed {
  /** Its key — a record's id, a territory's number. */
  readonly key: string
  /** The name its address is made from. */
  readonly name: string
}

/** What stands in an address for a name that gives no slug. */
const NAMELESS = 'x'

/**
 * One address each, never two alike: the name's slug when it is alone to have it; the slug, two hyphens and the key
 * when several share it; `x`, two hyphens and the key when the name gives no slug (a title in Cyrillic). A slug never
 * holds two hyphens in a row, so an address made with a key cannot be another name's slug.
 *
 * **Computed over the whole register, never over one year's part of it**: a page then keeps its address from a year
 * to the next, which is what « ‹ 1200 › » follows. A record entered later under a name already taken moves the older
 * one to its suffixed address — the one case an address changes.
 * @param items - everything of one kind
 * @returns each key's address
 * @throws {Error} when two keys still get one address — two keys alike but for their punctuation —, naming them: one
 *   page would be written over the other
 */
export function uniqueAddresses(items: readonly Addressed[]): Map<string, string> {
  const sharing = new Map<string, number>()
  for (const { name } of items) {
    const slug = slugOf(name)
    sharing.set(slug, (sharing.get(slug) ?? 0) + 1)
  }
  const addresses = new Map<string, string>()
  const taken = new Map<string, string>()
  for (const { key, name } of items) {
    const slug = slugOf(name)
    const alone = slug !== '' && sharing.get(slug) === 1
    const address = alone ? slug : `${slug === '' ? NAMELESS : slug}--${slugOf(key)}`
    const other = taken.get(address)
    if (other !== undefined)
      throw new Error(`[core] « ${other} » and « ${key} » get one address, ${address}`)
    taken.set(address, key)
    addresses.set(key, address)
  }
  return addresses
}
