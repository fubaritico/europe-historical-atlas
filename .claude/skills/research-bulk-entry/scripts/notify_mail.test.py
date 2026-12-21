"""Tests of notify_mail.py — a fake SMTP and temporary files only, nothing is sent: python3 -I <this file>."""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import notify_mail  # noqa: E402

ENV = {'NOTIFY_MAIL_FROM': 'a@example.org', 'NOTIFY_MAIL_TO': 'b@example.org', 'NOTIFY_MAIL_PASSWORD': 'x'}


class FakeSMTP:
    """Records what would have been sent."""
    sent = []
    logins = []

    def __init__(self, host, port, context=None, timeout=None):
        self.host, self.port = host, port

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def login(self, user, password):
        FakeSMTP.logins.append((self.host, self.port, user))

    def send_message(self, message):
        FakeSMTP.sent.append(message)


class Send(unittest.TestCase):
    def setUp(self):
        FakeSMTP.sent, FakeSMTP.logins = [], []

    def test_a_mail_goes_to_the_recipient_with_the_subject_and_body(self):
        notify_mail.send('Recherche arrêtée', 'oracle hors service', env=dict(ENV), smtp_ssl=FakeSMTP)
        message = FakeSMTP.sent[0]
        self.assertEqual((message['To'], message['Subject']), ('b@example.org', 'Recherche arrêtée'))
        self.assertIn('oracle hors service', message.get_content())

    def test_it_logs_in_as_the_sender_on_the_default_server(self):
        notify_mail.send('s', 'b', env=dict(ENV), smtp_ssl=FakeSMTP)
        self.assertEqual(FakeSMTP.logins, [('smtp.mail.yahoo.com', 465, 'a@example.org')])

    def test_a_missing_setting_raises_naming_it_and_sends_nothing(self):
        env = dict(ENV)
        del env['NOTIFY_MAIL_PASSWORD']
        with self.assertRaises(KeyError) as caught:
            notify_mail.send('s', 'b', env=env, smtp_ssl=FakeSMTP)
        self.assertEqual(caught.exception.args[0], 'NOTIFY_MAIL_PASSWORD')
        self.assertEqual(FakeSMTP.sent, [])


class LoadEnv(unittest.TestCase):
    def test_comments_quotes_and_blank_lines(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, '.env.local')
            open(path, 'w').write('# note\n\nNOTIFY_MAIL_TO="b@example.org"\nOTHER=1\n')
            import pathlib
            self.assertEqual(notify_mail.load_env(pathlib.Path(path)), {'NOTIFY_MAIL_TO': 'b@example.org', 'OTHER': '1'})

    def test_an_absent_file_is_an_empty_dict(self):
        import pathlib
        self.assertEqual(notify_mail.load_env(pathlib.Path('/nonexistent/.env.local')), {})


if __name__ == '__main__':
    unittest.main()
