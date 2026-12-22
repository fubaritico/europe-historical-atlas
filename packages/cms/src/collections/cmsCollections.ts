import { AuthorityElements } from './AuthorityElements'
import { Confessions } from './Confessions'
import { Events } from './Events'
import { EventTypes } from './EventTypes'
import { HierarchyLinks } from './HierarchyLinks'
import { ImportanceReasons } from './ImportanceReasons'
import { People } from './People'
import { PeriodNames } from './PeriodNames'
import { PlacePeriods } from './PlacePeriods'
import { Places } from './Places'
import { SiegeEngines } from './SiegeEngines'
import { Sources } from './Sources'
import { Territories } from './Territories'
import { Titles } from './Titles'
import { Users } from './Users'

import type { CollectionConfig } from 'payload'

/**
 * The CMS's own collections, in the order the admin lists them — the one list the configuration builds, the schema map
 * draws (CMS-280) and the tests that read the whole schema walk. No plugin adds one since CMS-592.
 */
export const CMS_COLLECTIONS: readonly CollectionConfig[] = [
  Events,
  EventTypes,
  SiegeEngines,
  Places,
  PlacePeriods,
  PeriodNames,
  ImportanceReasons,
  Confessions,
  People,
  Territories,
  AuthorityElements,
  Titles,
  HierarchyLinks,
  Sources,
  Users,
]
