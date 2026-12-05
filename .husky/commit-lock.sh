# One commit's checks at a time on this machine (REPO-260, the dev, 2026-12-05). Two sessions work in this repository,
# the coder's and the historian's: when both commit at once, two whole suites run over one another and tests that pass
# alone time out — load 115 on 2026-12-05, both commits refused twice.
#
# The lock is a folder: making a folder either succeeds or fails, never half, so two hooks cannot both take it. It holds
# the number of the process that took it. A hook that finds it waits, and says so once; a lock whose process is gone —
# a hook killed before it could clean up — is taken over. It is in git's own folder, so nothing shows in the tree.
#
# Sourced by `pre-commit`, which keeps the lock until it exits, pass or fail.

lock="$(git rev-parse --git-common-dir)/eha-commit-checks.lock"
said=0
unowned=0
until mkdir "$lock" 2>/dev/null; do
  # `|| true` throughout: husky runs this under `sh -e`, where a command that fails ends the hook.
  holder="$(cat "$lock/pid" 2>/dev/null || true)"
  if [ -n "$holder" ] && ! kill -0 "$holder" 2>/dev/null; then
    # Its process is gone: the lock is nobody's. Empty it and try again at once.
    rm -f "$lock/pid"
    rmdir "$lock" 2>/dev/null || true
    continue
  fi
  if [ -z "$holder" ]; then
    # Taken an instant ago and not signed yet — or left unsigned by a hook killed in that instant: after ten looks, the
    # second, and it is taken over.
    unowned=$((unowned + 1))
    if [ "$unowned" -ge 10 ]; then
      rmdir "$lock" 2>/dev/null || true
      unowned=0
      continue
    fi
  fi
  if [ "$said" -eq 0 ]; then
    echo "pre-commit: another commit's checks are running (process ${holder:-not said yet}) — waiting for them to end."
    said=1
  fi
  sleep 3
done
echo "$$" > "$lock/pid"
# Let go whatever ends the hook: its checks passing, one of them failing, or an interruption.
trap 'rm -f "$lock/pid"; rmdir "$lock" 2>/dev/null || true' EXIT
trap 'exit 130' INT TERM
