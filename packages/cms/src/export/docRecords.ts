import { onlineAddress } from '@europe-historical-atlas/core/data/contentFormat'

import { isMomentRefusal, orderRefusal, toHistoricalMoment } from '../fields/dateReading'
import { describeDateRefusalFr } from '../fields/historicalDate'
import { nameForms } from '../fields/nameForms'

import type { MomentFields } from '../fields/dateReading'
import type {
  ContentPlace,
  ContentSource,
  EventIcon,
  LocalizedText,
  RegisteredSource,
} from '@europe-historical-atlas/core/data/contentFormat'
import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/*
 * What Payload answers for the records the content file is made of, and how each is read — shared by the events'
 * export and the cities' (`toContent.ts`, `toContentCity.ts`), declared structurally so both are exercised with
 * literals and never need a database.
 */

/** A localized field with every locale: `{ fr, en }`, either possibly missing. */
export type DocLocalized = Partial<Record<'fr' | 'en', string | null>> | null | undefined

/** A record named in French, its other languages in its table (CMS-495): a place, a person, a register's entry. */
export interface DocNamed {
  /** Its French name — its only one since 2026-11-23; the others are its `otherNames` (CMS-495). */
  name: string | null | undefined
  /** Its names in the other languages, as the register's table holds them (CMS-495). */
  otherNames?: unknown
}

/** A record's id: a number in SQLite. */
export type DocId = number | string

/** An event type. */
export interface DocEventType extends DocNamed {
  /** Its id. */
  id: DocId
  /** The shape its events stand on the map as. */
  icon?: EventIcon | null
  /** The colour its pins wear. */
  colour?: string | null
}

/** A place; Payload stores a point as `[longitude, latitude]`. */
export interface DocPlace extends DocNamed {
  /** Its id. */
  id: DocId
  /** `[lon, lat]`. */
  location: [number, number] | null | undefined
  /** Its Wikidata id. */
  wikidata?: string | null
  /** When it began to exist. */
  existsFrom?: MomentFields | null
  /** When it ceased to; empty while it exists. */
  existsTo?: MomentFields | null
}

/** A source. */
export interface DocSource {
  /** Its id. */
  id: DocId
  /** Its title. */
  title: string
  /** Its author. */
  author?: string | null
  /** What the reader is shown: the work and the page (CMS-711). */
  citation?: string | null
  /** What is ours alone: its address or path, its provenance (CMS-711). */
  meta?: { url?: string | null; provenance?: string | null } | null
  /** Its publisher. */
  publisher?: string | null
  /** The year of the edition read. */
  editionYear?: number | null
  /** Its kind, one of the collection's options. */
  kind?: string | null
  /** Its licence, one of the collection's options. */
  licence?: string | null
  /** The sources it repeats, resolved or not. */
  copyOf?: (DocSource | DocId)[] | null
}

/**
 * An empty string is no text.
 * @param text - a field's value
 * @returns the text, or `null`
 */
export function present(text: string | null | undefined): string | null {
  return text === null || text === undefined || text.trim() === '' ? null : text
}

/**
 * A record's name in both languages the format carries (CMS-495): its French name, and the English line of its table.
 * @param record - the record
 * @param where - what it is, for the error
 * @returns its name in French and in English
 * @throws {Error} when it has no French name — the register requires one
 */
export function namesOf(record: DocNamed, where: string): LocalizedText {
  const english = nameForms(record.otherNames).find(({ language }) => language === 'en')
  return localized({ fr: record.name ?? null, en: english?.form ?? null }, where)
}

/**
 * A text the format requires, French at least.
 * @param value - the field, every locale
 * @param where - what it is, for the error
 * @returns the text in both languages
 */
export function localized(value: DocLocalized, where: string): LocalizedText {
  const fr = present(value?.fr)
  if (fr === null) throw new Error(`[CMS] ${where}: no French text`)
  return { fr, en: present(value?.en) }
}

/**
 * A text the format allows to be absent.
 * @param value - the field, every locale
 * @param where - what it is, for the error
 * @returns the text, or `null` when neither language is written
 */
export function optionalLocalized(value: DocLocalized, where: string): LocalizedText | null {
  if (present(value?.fr) === null && present(value?.en) === null) return null
  return localized(value, where)
}

/**
 * A relation the export needs resolved. A bare id means the query's depth did not reach it — a defect of the export,
 * said loudly rather than written as a hole in the file.
 * @param value - the relation
 * @param where - what it is, for the error
 * @returns the record
 */
export function resolved<T extends object>(value: T | DocId, where: string): T {
  if (typeof value !== 'object') throw new Error(`[CMS] ${where}: not resolved (${String(value)})`)
  return value
}

/**
 * One end of a place's existence.
 * @param fields - the group
 * @param where - what it is, for the error
 * @returns the moment, or `null` when not given
 */
function existence(
  fields: MomentFields | null | undefined,
  where: string
): HistoricalMoment | null {
  const moment = toHistoricalMoment(fields)
  if (moment !== null && isMomentRefusal(moment)) {
    throw new Error(`[CMS] ${where}: ${describeDateRefusalFr(moment)}`)
  }
  return moment
}

/**
 * One place.
 * @param place - the record
 * @returns it, as the atlas reads it
 */
export function toPlace(place: DocPlace): ContentPlace {
  const where = `place ${String(place.id)}`
  if (place.location === null || place.location === undefined) {
    throw new Error(`[CMS] ${where}: no position`)
  }
  const [lon, lat] = place.location
  const reversed = orderRefusal(place.existsFrom, place.existsTo)
  if (reversed !== null) throw new Error(`[CMS] ${where}: ${describeDateRefusalFr(reversed)}`)
  return {
    id: String(place.id),
    name: namesOf(place, where),
    lon,
    lat,
    wikidata: present(place.wikidata),
    existsFrom: existence(place.existsFrom, `${where}, beginning`),
    existsTo: existence(place.existsTo, `${where}, end`),
  }
}

/**
 * A source, written in.
 * @param value - the relation, resolved or not
 * @param where - what it is, for the error
 * @returns it, as the atlas reads it
 */
export function toSource(value: DocSource | DocId, where: string): ContentSource {
  const source = resolved<DocSource>(value, where)
  return {
    id: String(source.id),
    title: source.title,
    author: present(source.author),
    // A web address alone leaves the base: a path of the disk or a note is ours (CMS-711)
    url: onlineAddress(present(source.meta?.url)),
  }
}

/**
 * The id of a relation, resolved or not.
 * @param value - the record, or its id
 * @returns the id, as text
 */
function idOf(value: DocSource | DocId): string {
  return String(typeof value === 'object' ? value.id : value)
}

/**
 * A source as the register of sources holds it (CMS-676). Its kind and its licence are written as the base holds
 * them: the content's schema refuses one the format does not know, and names it.
 * @param source - the source, read out of the base
 * @returns it, with what its own page says of it
 */
export function toRegisteredSource(source: DocSource): RegisteredSource {
  return {
    ...toSource(source, `source ${String(source.id)}`),
    citation: present(source.citation),
    publisher: present(source.publisher),
    editionYear: source.editionYear ?? null,
    kind: present(source.kind) as RegisteredSource['kind'],
    licence: present(source.licence) as RegisteredSource['licence'],
    copyOf: (source.copyOf ?? []).map(idOf),
  }
}
