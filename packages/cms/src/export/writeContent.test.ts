import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import { CONTENT_FORMAT_VERSION } from '@europe-historical-atlas/core/data/contentFormat'

import { folderWriter, writeContent } from './writeContent'

import type { ContentFileName } from './writeContent'
import type {
  ContentCity,
  ContentEvent,
  ContentFile,
  ContentTerritory,
} from '@europe-historical-atlas/core/data/contentFormat'

/**
 * A city sheet at a year, shown in the atlas or not, standing on one source; the rest is never read here.
 * @param id - its id
 * @param showInAtlas - whether its sheet is ticked
 * @param year - its date
 * @returns the sheet
 */
function city(id: string, showInAtlas: boolean, year = 1100): ContentCity {
  return {
    id,
    showInAtlas,
    date: { kind: 'instant', at: { year } },
    testimonies: [{ subject: 'population', population: 1, source: { id: '7', title: 'Buringh' } }],
  } as unknown as ContentCity
}

/** Two events, three cities — one shown, one of another year — and two territories. */
const CONTENT: ContentFile = {
  version: CONTENT_FORMAT_VERSION,
  events: [{ id: 'e1' } as ContentEvent, { id: 'e2' } as ContentEvent],
  cities: [city('a', false), city('b', true), city('c', false, 1200)],
  territories: [
    { id: 't1' } as unknown as ContentTerritory,
    { id: 't2' } as unknown as ContentTerritory,
  ],
}

/**
 * A writer that keeps what it is handed, in order.
 * @returns the writer and the files it was handed
 */
function keeping() {
  const files: [ContentFileName, string][] = []
  const write = vi.fn((name: ContentFileName, text: string) => {
    files.push([name, text])
    return Promise.resolve()
  })
  return { write, files }
}

describe('writeContent', () => {
  describe('happy path', () => {
    it('writes the atlas’s file first, no single file of everything, and counts what was written', async () => {
      const { write, files } = keeping()
      const written = await writeContent(CONTENT, write)
      expect(files[0]?.[0]).toBe('atlas.json')
      expect(files.map(([name]) => name)).not.toContain('cartographer.json')
      expect(written).toEqual({ events: 2, atlasCities: 1, cities: 3, territories: 2 })
    })

    // CMS-676: the same export cut a file a year, each source written once.
    it('writes the register, the sources once each, and a file a year', async () => {
      const { write, files } = keeping()
      await writeContent(CONTENT, write)
      const read = new Map(files.map(([name, text]) => [name, JSON.parse(text)]))
      expect([...read.keys()].slice(1)).toEqual([
        'register.json',
        'sources.json',
        'spans.json',
        'links.json',
        'years/1100.json',
        'years/1200.json',
      ])
      expect(read.get('register.json')).toMatchObject({ years: [1100, 1200] })
      expect(read.get('sources.json')).toMatchObject({ sources: [{ id: '7', title: 'Buringh' }] })
      expect(read.get('years/1100.json')).toMatchObject({
        year: 1100,
        cities: [
          { id: 'a', testimonies: [{ source: '7' }] },
          { id: 'b', testimonies: [{ source: '7' }] },
        ],
      })
      expect(read.get('years/1200.json')).toMatchObject({ cities: [{ id: 'c' }] })
    })
  })

  describe('variants', () => {
    // CMS-676: the links with their sources, in a file of their own — a link holds over years, so no year's file.
    it('writes the hierarchical links and the titles they name in links.json', async () => {
      const { write, files } = keeping()
      const hierarchy = {
        titles: [
          { id: '20', name: 'duc', wikidata: null },
          { id: '10', name: 'comte', wikidata: null },
        ],
        links: [
          {
            id: '1',
            vassal: '10',
            suzerain: '20',
            nature: 'effective' as const,
            date: { kind: 'instant', at: { year: 1100 } } as never,
            lines: [{ source: '7', where: null, quotation: 'comes', asWritten: null }],
          },
        ],
      }
      await writeContent({ ...CONTENT, hierarchy }, write)
      const links = files.find(([name]) => name === 'links.json')?.[1] ?? ''
      expect(JSON.parse(links)).toMatchObject({
        titles: [{ id: '10' }, { id: '20' }],
        links: [{ id: '1', lines: [{ source: '7' }] }],
      })
    })

    it('writes links.json empty for content that carries no link', async () => {
      const { write, files } = keeping()
      await writeContent(CONTENT, write)
      const links = files.find(([name]) => name === 'links.json')?.[1] ?? ''
      expect(JSON.parse(links)).toMatchObject({ titles: [], links: [] })
    })

    it('counts no territory when the base has none', async () => {
      const { write } = keeping()
      const { territories: _left, ...noTerritory } = CONTENT
      expect((await writeContent(noTerritory, write)).territories).toBe(0)
    })

    it('writes both files in a folder it makes', async () => {
      const root = await mkdtemp(path.join(tmpdir(), 'cms-export-'))
      const dir = path.join(root, 'content')
      await writeContent(CONTENT, folderWriter(dir))
      expect(JSON.parse(await readFile(path.join(dir, 'atlas.json'), 'utf8'))).toMatchObject({
        cities: [{ id: 'b' }],
      })
      // A year's file goes in its own folder, made too, and leaves no hidden file behind.
      expect(await readdir(path.join(dir, 'years'))).toEqual(['1100.json', '1200.json'])
      await rm(root, { recursive: true })
    })
  })

  describe('managed errors', () => {
    it('removes its hidden file and lets the failure through when the file cannot take its place', async () => {
      const root = await mkdtemp(path.join(tmpdir(), 'cms-export-'))
      // A folder where atlas.json goes: the hidden file is written, then cannot be renamed over it.
      await mkdir(path.join(root, 'atlas.json', 'in-the-way'), { recursive: true })
      await expect(writeContent(CONTENT, folderWriter(root))).rejects.toThrow()
      expect(await readdir(root)).toEqual(['atlas.json'])
      await rm(root, { recursive: true })
    })

    it('leaves the old file whole when the folder refuses the write', async () => {
      const root = await mkdtemp(path.join(tmpdir(), 'cms-export-'))
      await writeFile(path.join(root, 'atlas.json'), 'the old export')
      await chmod(root, 0o555)
      await expect(writeContent(CONTENT, folderWriter(root))).rejects.toThrow()
      expect(await readFile(path.join(root, 'atlas.json'), 'utf8')).toBe('the old export')
      expect(await readdir(root)).toEqual(['atlas.json'])
      await chmod(root, 0o755)
      await rm(root, { recursive: true })
    })

    // Review SEC-002 of 2026-12-09: a name is joined to the folder, so one that climbs out of it is refused.
    it('refuses a name that would leave the folder, before writing anything', async () => {
      const root = await mkdtemp(path.join(tmpdir(), 'cms-export-'))
      const write = folderWriter(path.join(root, 'content'))
      await expect(write('years/../../outside.json', '{}')).rejects.toThrow('outside its folder')
      expect(await readdir(root)).toEqual([])
      await rm(root, { recursive: true })
    })
  })

  describe('unmanaged errors', () => {
    it('lets a failed write through, the second file not attempted', async () => {
      const write = vi.fn(() => Promise.reject(new Error('disk full')))
      await expect(writeContent(CONTENT, write)).rejects.toThrow('disk full')
      expect(write).toHaveBeenCalledTimes(1)
    })
  })

  describe('edge cases', () => {
    it('writes and counts an empty base', async () => {
      const { write } = keeping()
      const empty: ContentFile = { version: CONTENT_FORMAT_VERSION, events: [], cities: [] }
      expect(await writeContent(empty, write)).toEqual({
        events: 0,
        atlasCities: 0,
        cities: 0,
        territories: 0,
      })
    })
  })
})
