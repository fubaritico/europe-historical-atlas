import { describe, expect, it } from 'vitest'

import { rankTitle, writesRankTitles } from './rankTitle'

describe('writesRankTitles', () => {
  it('writes titles on the maps read name by name, 200, 500 and 800, and on no other', () => {
    expect([200, 500, 800].every(writesRankTitles)).toBe(true)
    expect([1000, 1100, 1200, 1300, 1400, 1500].some(writesRankTitles)).toBe(false)
  })
})

describe('rankTitle', () => {
  describe('happy path', () => {
    it.each([
      ['Lyonnaise', 'province', 'Province de'],
      ['Égypte', 'province', 'Province d’'],
      ['Norique', 'province', 'Province du'],
      ['Alpes cottiennes', 'province', 'Province des'],
      ['Marcomans', 'tribe', 'Tribu des'],
      ['Alains', 'confederation', 'Confédération des'],
      ['Slaves', 'people', 'Peuple des'],
      ['Alamanie', 'kingdom', 'Royaume d’'],
      ['Perside', 'kingdom', 'Royaume de'],
    ])('writes over « %s », a %s, « %s »', (name, rank, title) => {
      expect(rankTitle(name, rank, 'fr')).toBe(title)
    })

    it.each([
      ['Gallia Lugdunensis', 'province', 'Province of'],
      ['Marcomanni', 'tribe', 'Tribe of the'],
      ['Alans', 'confederation', 'Confederation of the'],
      ['Slavs', 'people', 'People of the'],
      ['Alamannia', 'kingdom', 'Kingdom of'],
    ])('writes over « %s », a %s, « %s »', (name, rank, title) => {
      expect(rankTitle(name, rank, 'en')).toBe(title)
    })
  })

  describe('variants', () => {
    it('follows the rank of the map: the Gepids, a tribe in 200, a kingdom in 500', () => {
      expect(rankTitle('Gépides', 'tribe', 'fr')).toBe('Tribu des')
      expect(rankTitle('Gépides', 'kingdom', 'fr')).toBe('Royaume des')
      expect(rankTitle('Gepids', 'kingdom', 'en')).toBe('Kingdom of the')
    })

    it('says « tribu » for the tribes’ three looks', () => {
      for (const rank of ['tribe', 'tribe_outlined', 'tribe_4'])
        expect(rankTitle('Vénèdes', rank, 'fr')).toBe('Tribu des')
    })

    it('reads a people named by a Latin plural, by its own language, by its land', () => {
      expect(rankTitle('Vidivarii', 'people', 'fr')).toBe('Peuple des')
      expect(rankTitle('Gautes', 'tribe', 'fr')).toBe('Tribu des')
      expect(rankTitle('Zikhes', 'tribe', 'fr')).toBe('Tribu des')
      expect(rankTitle('Danois', 'kingdom', 'fr')).toBe('Royaume des')
      expect(rankTitle('Vasconie', 'tribe', 'fr')).toBe('Tribu de')
      expect(rankTitle('Hedjaz', 'people', 'fr')).toBe('Peuple du')
      expect(rankTitle('Vasconia', 'tribe', 'en')).toBe('Tribe of')
    })

    it.each([
      ['Pictes', 'kingdom', 'Royaume des'],
      ['Asturies', 'province', 'Province des'],
      ['Khorassan', 'province', 'Province du'],
      ['Pentapole', 'province', 'Province de la'],
      ['Yémen', 'province', 'Province du'],
      ['Yamama', 'province', 'Province de'],
    ])('reads the names of 800: « %s », a %s, takes « %s »', (name, rank, title) => {
      expect(rankTitle(name, rank, 'fr')).toBe(title)
    })

    it('tells in English a people named by its land from a land', () => {
      expect(rankTitle('Slavs of Bosnia', 'people', 'en')).toBe('People of the')
      expect(rankTitle('Picts', 'kingdom', 'en')).toBe('Kingdom of the')
      expect(rankTitle('Vestfold', 'tribe', 'en')).toBeNull()
    })

    it('elides before the mute h of a Greek name, not before the Arabic one', () => {
      expect(rankTitle('Hyrcanie', 'kingdom', 'fr')).toBe('Royaume d’')
      expect(rankTitle('Himyar', 'kingdom', 'fr')).toBe('Royaume de')
    })
  })

  // L3: N/A — nothing is refused: a name with no title to write is said as `null`
  // L4: N/A — no async work, nothing external

  describe('edge cases', () => {
    it.each([
      ['Royaume des Francs', 'kingdom', 'fr'],
      ['Royaume ostrogoth', 'kingdom', 'fr'],
      ['Regio VII Etruria', 'province', 'fr'],
      ['Peuples baltes', 'people', 'fr'],
      ['Royaume du Hodna', 'tribe', 'fr'],
      ['Kingdom of the Franks', 'kingdom', 'en'],
      ['Visigothic Kingdom', 'kingdom', 'en'],
      ['Kings of Persis', 'kingdom', 'en'],
      ['Baltic Peoples', 'people', 'en'],
      // A kingdom by its rank on the maps of 1400 and 1500.
      ['États pontificaux', 'kingdom', 'fr'],
      ['Papal States', 'kingdom', 'en'],
      ['thème de Sicile', 'province', 'fr'],
      ['Theme of Sicily', 'province', 'en'],
      ['exarchat de Ravenne', 'province', 'fr'],
      ['Aegean Islands', 'province', 'en'],
      ['Sclavinies de Macédoine', 'tribe', 'fr'],
      ['khaganat avar', 'tribe', 'fr'],
      ['Avar Khaganate', 'tribe', 'en'],
      ['principauté de Croatie', 'tribe', 'fr'],
      ['Principality of Croatia', 'tribe', 'en'],
    ] as const)('adds nothing to « %s », which says what it is', (name, rank, language) => {
      expect(rankTitle(name, rank, language)).toBeNull()
    })

    it('adds nothing for a rank it writes no title for, nor for none', () => {
      expect(rankTitle('Comitat de Zagreb', 'county', 'fr')).toBeNull()
      expect(rankTitle('Empire romain', 'empire', 'fr')).toBeNull()
      expect(rankTitle('Samogitie', 'lordship', 'fr')).toBeNull()
      expect(rankTitle('Lyonnaise', null, 'fr')).toBeNull()
      expect(rankTitle('Lyonnaise', 'constructor', 'fr')).toBeNull()
    })

    it('leaves a people’s name it cannot place rather than write a fault', () => {
      expect(rankTitle('Perm de la Vytchegda', 'tribe', 'fr')).toBeNull()
      expect(rankTitle('Iougra', 'confederation', 'fr')).toBeNull()
    })
  })
})
