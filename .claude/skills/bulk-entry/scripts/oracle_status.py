#!/usr/bin/env python3
"""Is the oracle (the index of the filed books) answering? The research stops when it is not (the dev, 2026-12-10:
"stop everything until it is repaired or plugged back in, and notify me").

  python3 -I oracle_status.py            prints one line, exit 0 = answering, 1 = out of service
  python3 -I oracle_status.py --notify   the same, and when it is out of service: a macOS notification AND a mail

The oracle answers when Qdrant is ready (port 6333), its `passages` collection is green and not empty, and the model that
computes the vectors answers (Ollama, port 11435). Reads only. The mail needs three settings in `.env.local` (see
notify_mail.py); without them the failure to mail is said on stderr, never skipped. The session also sends a push to
the phone through its own tool when this exits 1.
"""
import json
import os
import subprocess
import sys
import urllib.request

QDRANT = 'http://127.0.0.1:6333'
OLLAMA = 'http://127.0.0.1:11435'
REMEDY = 'lancer « node outils/oracle/src/cli.ts start » (Node 24) ; si le disque Acer est absent, le brancher'


def get(url: str, timeout: int = 8):
    """GET a URL.

    Args:
        url (str): the URL.
        timeout (int): seconds before giving up (default 8).

    Returns:
        tuple: (HTTP status, parsed JSON or None); status 0 when nothing answers.
    """
    try:
        with urllib.request.urlopen(url, timeout=timeout) as response:
            body = response.read().decode('utf-8', 'replace')
            try:
                return response.status, json.loads(body)
            except ValueError:
                return response.status, None
    except urllib.error.HTTPError as error:
        return error.code, None
    except Exception:  # unreachable: reported as status 0 by the caller, never swallowed
        return 0, None


def oracle_state(fetch=get):
    """Say whether the oracle is answering: Qdrant ready, the `passages` collection green and not empty, the vector model answering.

    Args:
        fetch (Callable[[str], tuple]): maps a URL to (status, json); injected so the check runs without a server (default `get`).

    Returns:
        tuple: (answering: bool, detail: str); detail is the passage count or the first thing that fails.
    """
    status, _ = fetch(QDRANT + '/readyz')
    if status != 200:
        return False, 'Qdrant ne répond pas (port 6333, HTTP %s)' % status
    status, body = fetch(QDRANT + '/collections/passages')
    result = (body or {}).get('result') or {}
    if status != 200 or result.get('status') != 'green':
        return False, 'la collection « passages » n\'est pas prête (HTTP %s, état %s)' % (status, result.get('status'))
    points = result.get('points_count') or 0
    if points <= 0:
        return False, 'la collection « passages » est vide'
    status, _ = fetch(OLLAMA + '/api/tags')
    if status != 200:
        return False, 'le modèle des vecteurs ne répond pas (Ollama, port 11435, HTTP %s)' % status
    return True, '%d passages' % points


def notify(title: str, message: str) -> None:
    """Tell the dev: a macOS notification and a mail.

    Args:
        title (str): the notification's title and the mail's subject.
        message (str): the notification's text and the mail's body.

    Each failure is printed on stderr, never hidden.
    """
    script = 'display notification %s with title %s' % (json.dumps(message), json.dumps(title))
    run = subprocess.run(['osascript', '-e', script], capture_output=True, text=True)
    if run.returncode != 0:
        print('NOTIFICATION IMPOSSIBLE : %s' % run.stderr.strip()[:120], file=sys.stderr)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import notify_mail
    notify_mail.try_send(title, message)


def main() -> None:
    """Print the oracle's state; with --notify, also notify when it is out of service. Exit 0 when answering, 1 when not."""
    ok, detail = oracle_state()
    if ok:
        print("oracle : répond, %s" % detail)
        sys.exit(0)
    message = 'ORACLE HORS SERVICE — %s. %s.' % (detail, REMEDY)
    print(message)
    if '--notify' in sys.argv:
        notify('Recherche arrêtée', 'Oracle hors service : %s' % detail)
    sys.exit(1)


if __name__ == '__main__':
    main()
