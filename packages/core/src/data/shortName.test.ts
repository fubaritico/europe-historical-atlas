import { describe, expect, it } from 'vitest'

import { fullNameOf, isNameShown, shortNameOf, untitledName } from './shortName'

describe('untitledName', () => {
  describe('happy path', () => {
    it('takes the title off a formal name', () => {
      expect(untitledName('Kingdom of France')).toBe('France')
    })
  })

  describe('variants', () => {
    it.each([
      ['Principality of Rostov-Suzdal', 'Rostov-Suzdal'],
      ['Kingdom of the Almoravids', 'Almoravids'],
      ['Grand Duchy of Lithuania', 'Lithuania'],
      ['Zirid Emirate of Ifriqiya', 'Ifriqiya'],
      ['Banu Jami Lordship of Gabès', 'Gabès'],
      ['Palatine County of Chester', 'Chester'],
      ['Principality of the Kievan Rus', 'Kievan Rus'],
      ['Kingdom of England', 'England'],
      ['Republic of Novgorod', 'Novgorod'],
      // ATLAS-448: the base's names, French, in small letters or with a capital
      ['royaume de Hongrie', 'Hongrie'],
      ['Royaume de France', 'France'],
      ["royaume d'Angleterre", 'Angleterre'],
      ['comté du Maine', 'Maine'],
      ['principauté des Abodrites', 'Abodrites'],
      ['duché de Basse Lotharingie', 'Basse Lotharingie'],
      ['seigneurie épiscopale de Passau', 'Passau'],
      ['émirat zengide de Djézireh ibn Omar', 'Djézireh ibn Omar'],
      ['Grand-duché de Lituanie', 'Lituanie'],
      ['comté de la Marche', 'Marche'],
      ['comté palatin du Rhin', 'Rhin'],
      ['principauté épiscopale de Trente', 'Trente'],
      ["principauté épiscopale d'Augsbourg", 'Augsbourg'],
      ["seigneurie de l'Église de Compostelle", 'Église de Compostelle'],
      ['Terres de la Couronne', 'Couronne'],
      ['république de Venise', 'Venise'],
      ['sultanat seldjoukide de Kerman', 'Kerman'],
    ])('writes %s as %s', (formal, short) => {
      expect(untitledName(formal)).toBe(short)
    })

    it.each([
      'State of the Church',
      'Khazar Lordship in Decay',
      'Byzantine Empire',
      'Holy Roman Empire',
      'Cumans',
      'Saint-Empire romain germanique',
      'États pontificaux',
      'Ilkhanat',
      "Marche de l'Est saxonne (Basse-Lusace)",
    ])('leaves %s, with no title before an « of », whole', (formal) => {
      expect(untitledName(formal)).toBe(formal)
    })
  })

  // L3, L4: N/A — a string in, a string out.

  describe('edge cases', () => {
    // 1100 has « county of Anjou », in lower case: a title is read with its capital only.
    it('leaves a title written without its capital whole', () => {
      expect(untitledName('county of Anjou')).toBe('county of Anjou')
    })
  })
})

// CARTO-307: the short name the author entered, else the formal name without its title.
describe('shortNameOf', () => {
  describe('happy path', () => {
    it('writes the short name entered, as is', () => {
      expect(shortNameOf({ name: 'Kingdom of England', shortName: 'England' })).toBe('England')
    })
  })

  describe('variants', () => {
    it('writes the formal name without its title where none was entered', () => {
      expect(shortNameOf({ name: 'Kingdom of France' })).toBe('France')
    })

    it('keeps a short name entered that the title rule would not give', () => {
      expect(shortNameOf({ name: 'Obotrite Tribes Confederation', shortName: 'Obotrites' })).toBe(
        'Obotrites'
      )
    })

    // CARTO-836: « électorat de Cologne » was written whole, the box ticked.
    it.each([
      ['Électorat de Cologne', 'Cologne'],
      ['Marche de Lusace', 'Lusace'],
      ["Sandjak d'Ohrid", 'Ohrid'],
      ['Ville impériale de Nuremberg', 'Nuremberg'],
      ['Electorate of Cologne', 'Cologne'],
      ['Prince-Bishopric of Münster', 'Münster'],
      ['Prince-évêché de Varmie', 'Varmie'],
      ['Duché de Bar', 'Bar'],
    ])('writes %s as %s where the short name is forced', (name, short) => {
      expect(shortNameOf({ name, forceShortName: true })).toBe(short)
    })

    it.each(['Pays de Galles', "Marche de l'Est saxonne (Basse-Lusace)", 'Ilkhanat'])(
      'leaves %s, a name and no title over one, whole though forced',
      (name) => {
        expect(shortNameOf({ name, forceShortName: true })).toBe(name)
      }
    )

    it('leaves those titles where the short name is not forced', () => {
      expect(shortNameOf({ name: "Sandjak d'Ohrid" })).toBe("Sandjak d'Ohrid")
    })

    it('writes the short name entered before any title rule, forced or not', () => {
      expect(
        shortNameOf({ name: 'Duché de Bar', shortName: 'Barrois', forceShortName: true })
      ).toBe('Barrois')
    })
  })

  // L3, L4: N/A — the format refuses an empty short name, so one entered is never blank.

  describe('edge cases', () => {
    it('writes a name with no title whole where none was entered', () => {
      expect(shortNameOf({ name: 'Cumans' })).toBe('Cumans')
    })
  })
})

// The dev, 2026-10-29: « je veux pouvoir, dans certains cas, forcer le nom court ».
describe('fullNameOf', () => {
  describe('happy path', () => {
    it('offers the formal name where it fits', () => {
      expect(fullNameOf({ name: 'Kingdom of France' })).toBe('Kingdom of France')
    })
  })

  describe('variants', () => {
    it('offers no full name when the short one is forced', () => {
      expect(
        fullNameOf({ name: 'Obotrites Tribes Confederation', forceShortName: true })
      ).toBeNull()
    })
  })

  // L3, L4, L5: N/A — a field read.
})

// CARTO-599: the box « Afficher le nom », absent from every year saved before it.
describe('isNameShown', () => {
  describe('happy path', () => {
    it('writes the name of a territory whose registry says nothing', () => {
      expect(isNameShown({})).toBe(true)
    })
  })

  describe('variants', () => {
    it('hides the name only when the author unticked the box', () => {
      expect([isNameShown({ showName: false }), isNameShown({ showName: true })]).toEqual([
        false,
        true,
      ])
    })
  })

  // L3, L4, L5: N/A — a field read.
})
