"""Measure where a Claude Code session spent its time and its tokens, from its transcript alone.

usage: python3 measure.py <session id | path to .jsonl> [more ...] [--out <file.md>] [--top 15]

Reads ~/.claude/projects/<project>/<id>.jsonl (and the subagents' transcripts beside it, under <id>/subagents/),
and writes one Markdown report: the session's span, its tokens (input, cache written, cache read, output), and the
steps ranked by cost — a step being a tool, or for Bash the script or command it ran (`cms:batch`, `build_communes.py`,
`curl`…), or the agent type for Agent. For each step: calls, wall time (tool call → its result), errors, and the tokens
of the turns that called it. The last section lists the commands that failed then were retried (a gesture redone).
Nothing is guessed: a value the transcript does not hold is left out, never estimated.
"""
import json
import os
import re
import sys
from collections import defaultdict
from datetime import datetime

PROJECT = os.path.expanduser('~/.claude/projects/-Users-stephanecottereau-Desktop-WebstormProjects-europe-map')


def ts(s):
    return datetime.fromisoformat(s.replace('Z', '+00:00'))


def step_of(name, inp):
    """Name the step a tool call belongs to."""
    if name == 'Bash':
        cmd = inp.get('command', '')
        m = re.search(r'([\w.-]+\.(?:py|mjs|js|sh|ts))\b', cmd)
        if m:
            return 'Bash ' + m.group(1)
        m = re.search(r'pnpm (?:-\S+ )*([\w:-]+)', cmd)
        if m:
            return 'Bash pnpm ' + m.group(1)
        words = [w for w in re.split(r'\s+', cmd.strip()) if w and '=' not in w.split('/')[0]]
        return 'Bash ' + (os.path.basename(words[0]) if words else '?')
    if name == 'Agent':
        return 'Agent ' + inp.get('subagent_type', 'general')
    if name == 'Skill':
        return 'Skill ' + inp.get('skill', '?')
    return name


def files_of(arg):
    path = arg if arg.endswith('.jsonl') else os.path.join(PROJECT, arg + '.jsonl')
    out = [path]
    sub = os.path.join(path[:-6], 'subagents')
    if os.path.isdir(sub):
        out += [os.path.join(sub, f) for f in sorted(os.listdir(sub)) if f.endswith('.jsonl')]
    return out


def main():
    args = sys.argv[1:]
    out = args[args.index('--out') + 1] if '--out' in args else None
    top = int(args[args.index('--top') + 1]) if '--top' in args else 15
    ids = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] not in ('--out', '--top'))]
    lines = []
    for sid in ids:
        calls, tok = {}, defaultdict(int)
        steps = defaultdict(lambda: {'n': 0, 's': 0.0, 'err': 0, 'tok': 0})
        first = last = None
        fails = []
        for path in files_of(sid):
            for raw in open(path):
                try:
                    d = json.loads(raw)
                except ValueError:
                    continue
                t = d.get('timestamp')
                if t:
                    first = min(first, ts(t)) if first else ts(t)
                    last = max(last, ts(t)) if last else ts(t)
                msg = d.get('message') or {}
                if d.get('type') == 'assistant':
                    u = msg.get('usage') or {}
                    turn = 0
                    for k in ('input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'):
                        tok[k] += u.get(k, 0)
                        turn += u.get(k, 0)
                    uses = [c for c in msg.get('content', []) if isinstance(c, dict) and c.get('type') == 'tool_use']
                    for c in uses:
                        st = step_of(c['name'], c.get('input', {}))
                        calls[c['id']] = (st, ts(t), c.get('input', {}))
                        steps[st]['n'] += 1
                        steps[st]['tok'] += turn // len(uses)
                elif d.get('type') == 'user' and isinstance(msg.get('content'), list):
                    for c in msg['content']:
                        if isinstance(c, dict) and c.get('type') == 'tool_result' and c.get('tool_use_id') in calls:
                            st, t0, inp = calls[c['tool_use_id']]
                            steps[st]['s'] += max(0.0, (ts(t) - t0).total_seconds())
                            if c.get('is_error'):
                                steps[st]['err'] += 1
                                fails.append((st, str(inp.get('command') or inp.get('file_path') or '')[:120]))
        if not first:
            lines.append(f'## {sid}\n\nno transcript found\n')
            continue
        total = sum(tok.values())
        lines.append(f'## Session {os.path.basename(sid)[:8]} — {first:%Y-%m-%d %H:%M} → {last:%H:%M} UTC '
                     f'({(last - first).total_seconds() / 60:.0f} min)\n')
        lines.append(f'Tokens: {total:,} — input {tok["input_tokens"]:,}, cache written '
                     f'{tok["cache_creation_input_tokens"]:,}, cache read {tok["cache_read_input_tokens"]:,}, '
                     f'output {tok["output_tokens"]:,}\n')
        lines.append('| step | calls | wall time | errors | tokens of its turns |\n| --- | ---: | ---: | ---: | ---: |')
        for st, v in sorted(steps.items(), key=lambda kv: -(kv[1]['tok']))[:top]:
            lines.append(f'| {st} | {v["n"]} | {v["s"] / 60:.1f} min | {v["err"]} | {v["tok"]:,} |')
        if fails:
            lines.append('\nFailed calls (a gesture redone costs its turn twice):\n')
            lines += [f'- {st}: `{c}`' for st, c in fails[:20]]
        lines.append('')
    text = '\n'.join(lines)
    if out:
        os.makedirs(os.path.dirname(out), exist_ok=True)
        open(out, 'w').write(text)
        print(f'[measure] written {out}', file=sys.stderr)
    print(text)


if __name__ == '__main__':
    main()
