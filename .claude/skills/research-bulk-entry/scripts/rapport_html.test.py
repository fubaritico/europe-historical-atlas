"""Tests of rapport_html.py's pure parts — literals only: python3 -I <this file>."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rapport_html as R  # noqa: E402

READ = [{'lord': 'Bispo do Porto', 'holdsOf': 'João I'}, {'lord': 'João I', 'holdsOf': 'Portugal'}]
ARAGON = [{'name': 'Galceran — Urgell', 'qid': None}, {'name': 'Martin — Aragon', 'qid': 'Q199442'}]
PORTUGAL = [{'name': 'João I — Portugal', 'qid': 'Q45670'}]
REC = {'name': 'Porto', 'action': 'rattacher', 'holder': 'Bispo do Porto', 'fragile': False, 'divergence': None,
       'chain': READ, 'topTerritoryQid': 'Q45670', 'cmsChain': ARAGON, 'planQid': 'Q45670', 'nearBorder': False,
       'lines': [{'subject': 'holder', 'work': 'Pinho Leal, Portugal antigo', 'where': 'vol. 7', 'kind': 'scholarly',
                  'quote': 'o senhorio da cidade'}]}


class States(unittest.TestCase):
    def test_the_kingdoms_of_one_crown_are_one_state(self):
        self.assertEqual(R.state_of('Q179293'), R.state_of('Q217196'))

    def test_the_crown_of_aragon_is_aragon(self):
        self.assertEqual(R.state_of('Q204920'), 'Aragon')

    def test_the_kingdom_of_france_is_france_not_aragon(self):
        self.assertEqual(R.state_of('Q70972'), 'France')

    def test_a_qid_outside_every_group_is_its_own_state(self):
        self.assertEqual(R.state_of('Q999'), 'Q999')

    def test_the_read_chain_climbs_from_holder_to_sovereign_once_each(self):
        self.assertEqual(R.read_steps(READ), ['Bispo do Porto', 'João I', 'Portugal'])

    def test_nothing_read_is_never_an_agreement(self):
        self.assertEqual(R.verdict('', 'Castille'), ('unknown', 'rien lu'))


class Situation(unittest.TestCase):
    def test_books_and_map_agree_against_the_base_the_base_is_corrected_without_asking(self):
        self.assertEqual(R.situation(REC)[0], 'auto')

    def test_near_the_border_the_same_case_is_the_devs_choice(self):
        kind, _, options = R.situation(dict(REC, nearBorder=True))
        self.assertEqual(kind, 'choix')
        self.assertEqual(options, ('1. Les livres', '2. La base', '3. La carte dessinée', 'Chercher encore'))

    def test_books_and_base_against_the_map_ask_to_move_the_line(self):
        kind, action, options = R.situation(dict(REC, cmsChain=PORTUGAL, planQid='Q217196'))
        self.assertEqual(kind, 'choix')
        self.assertIn('la carte dessinée l\'autre', action)
        self.assertIn('3. La carte dessinée', options)

    def test_books_against_base_and_map_both(self):
        self.assertIn('la base et la carte autre chose', R.situation(dict(REC, planQid='Q217196'))[1])

    def test_nothing_read_keeps_the_base_and_asks_nothing(self):
        # the dev, 2026-12-21: a holder is a bonus — none read, the base is kept, no choice asked
        kind, action, options = R.situation(dict(REC, holder=None, topTerritoryQid=None, chain=None))
        self.assertEqual((kind, options), ('garde', ()))
        self.assertIn('la base est gardée', action)

    def test_a_city_not_yet_founded_goes_to_the_bin(self):
        self.assertEqual(R.situation(dict(REC, existed='not-yet'))[0], 'corbeille')

    def test_all_three_agreeing_is_right(self):
        self.assertEqual(R.situation(dict(REC, cmsChain=PORTUGAL))[0], 'juste')


class Card(unittest.TestCase):
    def test_the_three_sources_are_three_columns(self):
        html = R.city_card(REC)
        for head in ('1. Les livres', '2. La base (CMS)', '3. La carte dessinée', 'Bispo do Porto', 'Galceran — Urgell'):
            self.assertIn(head, html)

    def test_the_sovereign_cell_is_coloured_by_its_state(self):
        self.assertIn('td class="sov" style="background:%s"' % R.state_colour('Portugal'), R.city_card(REC))

    def test_a_choice_gives_one_button_an_option_below_the_table(self):
        html = R.city_card(dict(REC, cmsChain=PORTUGAL, planQid='Q217196'))
        self.assertEqual(html.count('type="radio"'), 4)
        self.assertLess(html.index('</table>'), html.index('Choix du dev nécessaire'))

    def test_a_decided_city_offers_no_button(self):
        self.assertNotIn('type="radio"', R.city_card(REC))

    def test_nothing_read_says_why(self):
        rec = dict(REC, holder=None, topTerritoryQid=None, chain=None, divergence='No passage on disk names this place')
        html = R.city_card(rec)
        self.assertIn('Pourquoi rien lu', html)
        self.assertIn('rien lu', html)

    def test_a_quote_cannot_inject_markup(self):
        rec = dict(REC, lines=[dict(REC['lines'][0], quote='<script>alert(1)</script>')])
        html = R.city_card(rec)
        self.assertNotIn('<script>', html)
        self.assertIn('&lt;script&gt;', html)

    def test_a_city_name_cannot_break_the_button(self):
        html = R.city_card(dict(REC, name='A"><b>x', cmsChain=PORTUGAL, planQid='Q217196'))
        self.assertNotIn('"><b>x', html)


class MiniMap(unittest.TestCase):
    SHAPES = [('Portugal', [[(-9.0, 42.0), (-7.0, 42.0), (-7.0, 37.0), (-9.0, 37.0)]]),
              ('Castille', [[(-7.0, 44.0), (-2.0, 44.0), (-2.0, 37.0), (-7.0, 37.0)]])]

    def test_the_frame_is_the_bounds_of_the_drawn_map(self):
        self.assertEqual(R.map_frame(self.SHAPES)[:4], (-9.0, 37.0, -2.0, 44.0))

    def test_the_north_west_corner_is_the_origin(self):
        self.assertEqual(R.to_xy(-9.0, 44.0, R.map_frame(self.SHAPES)), (0.0, 0.0))

    def test_a_city_further_east_lies_further_right(self):
        frame = R.map_frame(self.SHAPES)
        self.assertLess(R.to_xy(-8.6, 41.1, frame)[0], R.to_xy(-1.0, 41.1, frame)[0])

    def test_the_city_is_dotted_on_the_map(self):
        html = R.mini_map(dict(REC, lon=-8.6, lat=41.1), R.map_frame(self.SHAPES))
        self.assertIn('href="#carte"', html)
        self.assertIn('<circle', html)

    def test_no_position_draws_no_map(self):
        self.assertEqual(R.mini_map(REC, R.map_frame(self.SHAPES)), '')

    def test_each_state_is_filled_with_its_colour(self):
        self.assertIn('fill="%s"' % R.state_colour('Portugal'), R.map_symbol(self.SHAPES, R.map_frame(self.SHAPES)))

    def test_no_pointer_no_map(self):
        import pathlib
        self.assertIsNone(R.load_drawn_map(pathlib.Path('/nonexistent/carte-dessinee.json')))


class Page(unittest.TestCase):
    def test_the_counts_on_top_name_the_devs_choices(self):
        recs = [REC, dict(REC, name='B', nearBorder=True), dict(REC, name='C', existed='not-yet')]
        page = R.build_page(1400, 'iberie', recs, [], [], [])
        self.assertIn('<b>1</b><span>Choix du dev nécessaire</span>', page)
        self.assertIn('<b>1</b><span>Corrigées selon les livres</span>', page)

    def test_the_devs_choices_come_first(self):
        recs = [dict(REC, name='Zamora'), dict(REC, name='Porto', nearBorder=True)]
        page = R.section_cities(recs)
        self.assertLess(page.index('data-city="Porto"'), page.index('data-city="Zamora"'))

    def test_the_count_cards_are_buttons_and_the_remark_has_a_name(self):
        # review A11Y-001/002: reached by the keyboard, named for a screen reader
        page = R.build_page(1400, 'iberie', [dict(REC, holder=None, topTerritoryQid=None, chain=None, planQid='Q217196')], [], [], [])
        self.assertIn('<button type="button" class="card choix" data-kind="choix">', page)
        self.assertNotIn('<div class="card ', page)
        self.assertIn('aria-label="Une remarque"', R.city_card(dict(REC, planQid='Q217196')))

    def test_the_bar_copies_and_downloads_the_choices(self):
        page = R.build_page(1400, 'iberie', [REC], [], [], [])
        self.assertIn('id="copy"', page)
        self.assertIn('id="dl"', page)

    def test_a_report_with_remarks_is_announced_at_the_top(self):
        audits = [{'report': 'an-a.json', 'status': 'REJECT', 'checkedCount': 3, 'errors': [{'place': 'X', 'check': 'quote_mismatch', 'detail': 'd'}]}]
        page = R.build_page(1400, 'iberie', [REC], [], audits, [])
        self.assertIn("1 rapport(s) avec des remarques de l'audit", page)
        self.assertIn('quote_mismatch', page)

    def test_a_book_named_as_work_keeps_its_title(self):
        html = R.section_books([{'work': 'Bellot, Anales de Orihuela', 'where': 'library', 'places': 'Orihuela'}])
        self.assertIn('Bellot, Anales de Orihuela', html)
        self.assertIn('pour : Orihuela', html)



NOTED = dict(REC, action='corriger', topTerritoryQid=None, chain=None, holder='Théodoric (Ostrogoths)',
            blocages=[{'source': 'juge', 'check': 'calendar_conflict', 'label': 'deux affirmations ne tiennent pas ensemble à cette date',
                       'detail': 'Valence burgonde selon T2.w0, gothe selon D1.c0'},
                      {'source': 'juge', 'check': 'calendar_conflict', 'label': 'deux affirmations ne tiennent pas ensemble à cette date',
                       'detail': 'Die burgonde selon T4.w0, gothe selon T5.w0'}],
            ouvertes=[{'id': 'Q141', 'type': 'lien', 'label': 'lien au-dessus'}],
            lu=[{'question': 'pouvoir dont la ville relève', 'sujet': 'Ostrogoths', 'partiel': True, 'citation': 'seitdem gehörten Carpentras <b>',
                 'oeuvre': 'Hartmann', 'ou': 'l. 9747', 'date': '523', 'raison': 'aucune date pour 500'}])


class InternalNotes(unittest.TestCase):
    """What the audit and the judge say of a town, its questions without an answer, what was read: internal notes
    under its card, never a hold (the dev, 2026-12-21)."""

    def test_a_town_with_notes_is_never_held_nor_a_choice_for_them(self):
        kind, action, _ = R.situation(NOTED)
        self.assertNotEqual(kind, 'choix')
        self.assertNotIn('Retenue', action)

    def test_the_card_gives_the_notes_once_and_what_was_read_escaped(self):
        html = R.city_card(NOTED)
        self.assertIn('Notes internes', html)
        self.assertEqual(html.count('deux affirmations ne tiennent pas ensemble'), 1)
        self.assertIn('le juge, 2 fois', html)
        self.assertIn('Questions sans réponse :</b> lien au-dessus', html)
        self.assertIn('date lue : 523', html)
        self.assertIn('&lt;b&gt;', html)
        self.assertNotIn('Pourquoi rien lu', html, 'the books named a holder')

    def test_a_town_with_no_note_shows_no_such_block(self):
        self.assertNotIn('Notes internes', R.city_card(REC))


class BaseAsText(unittest.TestCase):
    def test_a_base_holding_a_holder_as_text_fills_its_column(self):
        rec = dict(REC, cmsChain=[], baseHolderName='royaume des Burgondes', baseHolderQid='Q13590051')
        self.assertEqual(R.states(rec)[1], 'Q13590051')
        self.assertIn('royaume des Burgondes', R.chain_table(rec))


class Gauge(unittest.TestCase):
    COSTS = {'G2': {'tours': 10, 'roles': {
        'lecteur': {'appels': 79, 'echecs': 0, 'secondes': 4560.0, 'jetons_entree': 30, 'jetons_cache': 1101606, 'jetons_sortie': 535963},
        'juge': {'appels': 29, 'echecs': 2, 'secondes': 240.0, 'jetons_entree': 10, 'jetons_cache': 376974, 'jetons_sortie': 24555}}}}

    def test_the_gauge_sums_the_roles_and_the_lots(self):
        html = R.section_gauge(self.COSTS)
        self.assertIn('108 appels au modèle, 80 minutes de modèle, sur 1 lot(s)', html)
        self.assertIn('1 101 636', html)
        self.assertIn('/usage', html)

    def test_no_measure_no_gauge(self):
        self.assertEqual(R.section_gauge({}), '')
        self.assertEqual(R.section_gauge({'L1': {'tours': 0, 'roles': {}}}), '')

    def test_the_page_names_the_states_and_needs_no_drawn_map(self):
        rec = dict(REC, planQid='Q13590051', planState='royaume des Burgondes', cmsChain=[])
        html = R.build_page(500, 'correction', [rec], [{'territory_qid': 'Q45670', 'territory_name': 'Portugal (cadre)'}], [], [], None, self.COSTS)
        self.assertIn('royaume des Burgondes</td>', html)
        self.assertIn('Ce que la recherche a consommé', html)
        self.assertNotIn('<symbol id="carte"', html)


if __name__ == '__main__':
    unittest.main()
