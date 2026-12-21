#!/usr/bin/env python3
"""Send the dev a mail when a research stops (the dev, 2026-12-10: "if I am not told, it is of no interest to me").

  python3 -I notify_mail.py "<subject>" "<body>"     sends one mail; exit 0 = sent, 1 = not sent (the reason on stderr)

The three settings live in the repository's `.env.local` (ignored by git — the repository is public, so no address and no
password in any tracked file):
  NOTIFY_MAIL_FROM        the sender (the dev's own mailbox)
  NOTIFY_MAIL_TO          the recipient (the same mailbox is fine)
  NOTIFY_MAIL_PASSWORD    an APP password created by the dev in his mail account's security page (never his login password)
Optional: NOTIFY_MAIL_HOST (default smtp.mail.yahoo.com), NOTIFY_MAIL_PORT (default 465, SSL).
A missing setting or a refused login is an error said loudly, never a silent skip.
"""
import email.message
import pathlib
import smtplib
import ssl
import sys

REPO = pathlib.Path(__file__).resolve().parents[4]
ENV_FILE = REPO / '.env.local'
REQUIRED = ('NOTIFY_MAIL_FROM', 'NOTIFY_MAIL_TO', 'NOTIFY_MAIL_PASSWORD')


def load_env(path: pathlib.Path) -> dict:
    """Read an env file.

    Args:
        path (pathlib.Path): a file of KEY=VALUE lines; '#' comments and blank lines are skipped, quotes removed.

    Returns:
        dict: the settings; empty when the file does not exist.
    """
    values = {}
    if not path.is_file():
        return values
    for raw in path.read_text(encoding='utf-8').splitlines():
        line = raw.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        key, _, value = line.partition('=')
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def build_message(env: dict, subject: str, body: str) -> email.message.EmailMessage:
    """Build the mail.

    Args:
        env (dict): settings with NOTIFY_MAIL_FROM, NOTIFY_MAIL_TO and NOTIFY_MAIL_PASSWORD.
        subject (str): the subject line.
        body (str): the text.

    Returns:
        email.message.EmailMessage: the message.

    Raises:
        KeyError: naming the first missing setting.
    """
    for key in REQUIRED:
        if not env.get(key):
            raise KeyError(key)
    message = email.message.EmailMessage()
    message['From'], message['To'], message['Subject'] = env['NOTIFY_MAIL_FROM'], env['NOTIFY_MAIL_TO'], subject
    message.set_content(body)
    return message


def send(subject: str, body: str, env: dict = None, smtp_ssl=smtplib.SMTP_SSL) -> None:
    """Send one mail by SMTP over SSL.

    Args:
        subject (str): the subject line.
        body (str): the text.
        env (dict | None): settings; None reads `.env.local`.
        smtp_ssl (Callable): the SMTP_SSL class, injected by tests (default smtplib.SMTP_SSL).

    Raises:
        KeyError: a setting is missing.
        smtplib.SMTPException: login refused or the server closed the connection.
        OSError: the server is unreachable.
    """
    env = load_env(ENV_FILE) if env is None else env
    message = build_message(env, subject, body)
    host, port = env.get('NOTIFY_MAIL_HOST', 'smtp.mail.yahoo.com'), int(env.get('NOTIFY_MAIL_PORT', '465'))
    with smtp_ssl(host, port, context=ssl.create_default_context(), timeout=30) as server:
        server.login(env['NOTIFY_MAIL_FROM'], env['NOTIFY_MAIL_PASSWORD'])
        server.send_message(message)


def try_send(subject: str, body: str) -> bool:
    """Send a mail and say the outcome on stderr either way.

    Args:
        subject (str): the subject line.
        body (str): the text.

    Returns:
        bool: True when sent. Never raises, so the caller's exit code stays its own.
    """
    try:
        send(subject, body)
    except KeyError as missing:
        print('MAIL NON ENVOYÉ — réglage absent de .env.local : %s' % missing, file=sys.stderr)
        return False
    except Exception as error:  # login refused, server unreachable: said, not swallowed
        print('MAIL NON ENVOYÉ — %s : %s' % (type(error).__name__, str(error)[:120]), file=sys.stderr)
        return False
    print('MAIL ENVOYÉ — %s' % subject, file=sys.stderr)
    return True


if __name__ == '__main__':
    if len(sys.argv) != 3:
        print('Usage: python3 -I notify_mail.py "<subject>" "<body>"', file=sys.stderr)
        sys.exit(2)
    sys.exit(0 if try_send(sys.argv[1], sys.argv[2]) else 1)
