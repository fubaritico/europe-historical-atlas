import { describe, expect, it } from 'vitest'

import { slugOf, uniqueAddresses } from './addressOf'

describe('slugOf', () => {
  describe('happy path', () => {
    it('writes a name in lower case, without accents, its words joined by hyphens', () => {
      expect(slugOf('Royaume de France')).toBe('royaume-de-france')
      expect(slugOf('Šišić 1925')).toBe('sisic-1925')
    })
  })

  describe('variants', () => {
    it('reads an apostrophe, a dash and a parenthesis as a break between words', () => {
      expect(slugOf("royaume d'Angleterre")).toBe('royaume-d-angleterre')
      expect(slugOf('Saint-Empire (Germanie)')).toBe('saint-empire-germanie')
    })
  })

  describe('edge cases', () => {
    it('gives nothing for a name without a Latin letter nor a digit', () => {
      expect(slugOf('Повесть')).toBe('')
      expect(slugOf(' — ')).toBe('')
    })
  })
})

describe('uniqueAddresses', () => {
  describe('happy path', () => {
    it('gives a name alone to have its slug that slug', () => {
      const addresses = uniqueAddresses([
        { key: '3', name: 'royaume de France' },
        { key: '7', name: 'comté de Toulouse' },
      ])
      expect([...addresses]).toEqual([
        ['3', 'royaume-de-france'],
        ['7', 'comte-de-toulouse'],
      ])
    })
  })

  describe('variants', () => {
    it('follows the slug with the key for every name that shares it', () => {
      const addresses = uniqueAddresses([
        { key: '3', name: 'Comté de Bar' },
        { key: '9', name: 'comte de bar' },
        { key: '12', name: 'duché de Bar' },
      ])
      expect([...addresses.values()]).toEqual([
        'comte-de-bar--3',
        'comte-de-bar--9',
        'duche-de-bar',
      ])
    })
  })

  describe('managed errors', () => {
    // Review ARCH-001: « Bohemia » twice and « Bohemia 1 » once — a suffix of one hyphen gave two pages one address.
    it('never gives a shared name’s address to another name’s slug', () => {
      const addresses = uniqueAddresses([
        { key: '1', name: 'Bohemia' },
        { key: '2', name: 'Bohemia' },
        { key: '3', name: 'Bohemia 1' },
      ])
      expect([...addresses.values()]).toEqual(['bohemia--1', 'bohemia--2', 'bohemia-1'])
    })

    it('refuses two keys alike but for their punctuation under one name, naming them', () => {
      const alike = [
        { key: 'a.b', name: 'Atlas' },
        { key: 'a-b', name: 'Atlas' },
      ]
      expect(() => uniqueAddresses(alike)).toThrow(
        '« a.b » and « a-b » get one address, atlas--a-b'
      )
    })

    it('addresses by its key alone a name that gives no slug', () => {
      expect(uniqueAddresses([{ key: '41', name: 'Повесть' }]).get('41')).toBe('x--41')
    })
  })

  describe('unmanaged errors', () => {
    it('keeps two nameless items apart by their keys', () => {
      const addresses = uniqueAddresses([
        { key: '41', name: '…' },
        { key: '42', name: '' },
      ])
      expect([...addresses.values()]).toEqual(['x--41', 'x--42'])
    })
  })

  describe('edge cases', () => {
    it('gives no address for nothing', () => {
      expect(uniqueAddresses([]).size).toBe(0)
    })
  })
})
