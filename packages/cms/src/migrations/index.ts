import * as migration_20261115_152716_initial from './20261115_152716_initial';
import * as migration_20261115_160000_people from './20261115_160000_people';
import * as migration_20261115_160620_holder_as_written from './20261115_160620_holder_as_written';
import * as migration_20261115_171652_titles_and_links from './20261115_171652_titles_and_links';
import * as migration_20261115_182214_holder_title from './20261115_182214_holder_title';
import * as migration_20261115_215340_unique_wikidata from './20261115_215340_unique_wikidata';
import * as migration_20261115_233056_parents from './20261115_233056_parents';
import * as migration_20261116_015640_sovereign from './20261116_015640_sovereign';
import * as migration_20261118_201310_mcp_key_delete from './20261118_201310_mcp_key_delete';
import * as migration_20261121_220424_period_names from './20261121_220424_period_names';
import * as migration_20261122_004948_territory_other_names from './20261122_004948_territory_other_names';
import * as migration_20261123_164622_place_other_names from './20261123_164622_place_other_names';
import * as migration_20261123_173436_plain_french_names from './20261123_173436_plain_french_names';
import * as migration_20261123_175001_plain_french_register_names from './20261123_175001_plain_french_register_names';
import * as migration_20261124_111246_by_district from './20261124_111246_by_district';
import * as migration_20261124_155239_bin from './20261124_155239_bin';
import * as migration_20261124_165133_register_bin from './20261124_165133_register_bin';
import * as migration_20261128_010000_hierarchy_links from './20261128_010000_hierarchy_links';
import * as migration_20261128_150311_mcp_removed from './20261128_150311_mcp_removed';
import * as migration_20261204_164932_link_nature from './20261204_164932_link_nature';
import * as migration_20261211_163553_source_maps from './20261211_163553_source_maps';
import * as migration_20261213_150000_source_meta from './20261213_150000_source_meta';
import * as migration_20261213_160000_source_path from './20261213_160000_source_path';
import * as migration_20261222_020458_authority_elements from './20261222_020458_authority_elements';
import * as migration_20261222_022440_authority_elements_lines from './20261222_022440_authority_elements_lines';
import * as migration_20261222_154228_titles_removed from './20261222_154228_titles_removed';
import * as migration_20261223_162453_territory_sync_fields from './20261223_162453_territory_sync_fields';
import * as migration_20261225_134000_territory_cms_name from './20261225_134000_territory_cms_name';
import * as migration_20261230_020458_territory_short_names from './20261230_020458_territory_short_names';
import * as migration_20261230_022357_element_colour from './20261230_022357_element_colour';

export const migrations = [
  {
    up: migration_20261115_152716_initial.up,
    down: migration_20261115_152716_initial.down,
    name: '20261115_152716_initial',
  },
  {
    up: migration_20261115_160000_people.up,
    down: migration_20261115_160000_people.down,
    name: '20261115_160000_people',
  },
  {
    up: migration_20261115_160620_holder_as_written.up,
    down: migration_20261115_160620_holder_as_written.down,
    name: '20261115_160620_holder_as_written',
  },
  {
    up: migration_20261115_171652_titles_and_links.up,
    down: migration_20261115_171652_titles_and_links.down,
    name: '20261115_171652_titles_and_links',
  },
  {
    up: migration_20261115_182214_holder_title.up,
    down: migration_20261115_182214_holder_title.down,
    name: '20261115_182214_holder_title',
  },
  {
    up: migration_20261115_215340_unique_wikidata.up,
    down: migration_20261115_215340_unique_wikidata.down,
    name: '20261115_215340_unique_wikidata',
  },
  {
    up: migration_20261115_233056_parents.up,
    down: migration_20261115_233056_parents.down,
    name: '20261115_233056_parents',
  },
  {
    up: migration_20261116_015640_sovereign.up,
    down: migration_20261116_015640_sovereign.down,
    name: '20261116_015640_sovereign',
  },
  {
    up: migration_20261118_201310_mcp_key_delete.up,
    down: migration_20261118_201310_mcp_key_delete.down,
    name: '20261118_201310_mcp_key_delete',
  },
  {
    up: migration_20261121_220424_period_names.up,
    down: migration_20261121_220424_period_names.down,
    name: '20261121_220424_period_names',
  },
  {
    up: migration_20261122_004948_territory_other_names.up,
    down: migration_20261122_004948_territory_other_names.down,
    name: '20261122_004948_territory_other_names',
  },
  {
    up: migration_20261123_164622_place_other_names.up,
    down: migration_20261123_164622_place_other_names.down,
    name: '20261123_164622_place_other_names',
  },
  {
    up: migration_20261123_173436_plain_french_names.up,
    down: migration_20261123_173436_plain_french_names.down,
    name: '20261123_173436_plain_french_names',
  },
  {
    up: migration_20261123_175001_plain_french_register_names.up,
    down: migration_20261123_175001_plain_french_register_names.down,
    name: '20261123_175001_plain_french_register_names',
  },
  {
    up: migration_20261124_111246_by_district.up,
    down: migration_20261124_111246_by_district.down,
    name: '20261124_111246_by_district',
  },
  {
    up: migration_20261124_155239_bin.up,
    down: migration_20261124_155239_bin.down,
    name: '20261124_155239_bin',
  },
  {
    up: migration_20261124_165133_register_bin.up,
    down: migration_20261124_165133_register_bin.down,
    name: '20261124_165133_register_bin',
  },
  {
    up: migration_20261128_010000_hierarchy_links.up,
    down: migration_20261128_010000_hierarchy_links.down,
    name: '20261128_010000_hierarchy_links',
  },
  {
    up: migration_20261128_150311_mcp_removed.up,
    down: migration_20261128_150311_mcp_removed.down,
    name: '20261128_150311_mcp_removed',
  },
  {
    up: migration_20261204_164932_link_nature.up,
    down: migration_20261204_164932_link_nature.down,
    name: '20261204_164932_link_nature',
  },
  {
    up: migration_20261211_163553_source_maps.up,
    down: migration_20261211_163553_source_maps.down,
    name: '20261211_163553_source_maps',
  },
  {
    up: migration_20261213_150000_source_meta.up,
    down: migration_20261213_150000_source_meta.down,
    name: '20261213_150000_source_meta',
  },
  {
    up: migration_20261213_160000_source_path.up,
    down: migration_20261213_160000_source_path.down,
    name: '20261213_160000_source_path',
  },
  {
    up: migration_20261222_020458_authority_elements.up,
    down: migration_20261222_020458_authority_elements.down,
    name: '20261222_020458_authority_elements',
  },
  {
    up: migration_20261222_022440_authority_elements_lines.up,
    down: migration_20261222_022440_authority_elements_lines.down,
    name: '20261222_022440_authority_elements_lines',
  },
  {
    up: migration_20261222_154228_titles_removed.up,
    down: migration_20261222_154228_titles_removed.down,
    name: '20261222_154228_titles_removed',
  },
  {
    up: migration_20261223_162453_territory_sync_fields.up,
    down: migration_20261223_162453_territory_sync_fields.down,
    name: '20261223_162453_territory_sync_fields',
  },
  {
    up: migration_20261225_134000_territory_cms_name.up,
    down: migration_20261225_134000_territory_cms_name.down,
    name: '20261225_134000_territory_cms_name',
  },
  {
    up: migration_20261230_020458_territory_short_names.up,
    down: migration_20261230_020458_territory_short_names.down,
    name: '20261230_020458_territory_short_names',
  },
  {
    up: migration_20261230_022357_element_colour.up,
    down: migration_20261230_022357_element_colour.down,
    name: '20261230_022357_element_colour'
  },
];
