# Review protocol (shared by every dimension)

> Each rule below was drawn from a defect this review once missed or misjudged; the anchors are those cases.

## 1. Review the blast radius, not the diff

**Two of the worst defects this review met were both outside the diff.** One function tore down two layers it
never rebuilt; a dispatch table routed half its keys to a no-op. Neither line had been touched.

Before reporting, do this and say you did it in `blast_radius`:

- List every function that **reads or writes the state** this diff touches (a handle, a module-level
  `let`, a params object, a shared grid).
- Read those functions, even though they are not in the diff.
- Ask: if this diff's assumption is wrong, **who else breaks?**

## 2. Severity has anchors, and you may not inflate

| Level | Means | Anchor from this project |
|---|---|---|
| `critical` | broken or unsafe for every user, now | a border drawn in the same colour as the country it bounds, on the default year |
| `high` | wrong runtime behaviour in a reachable case, or a resource leak | moving one slider silently deleted the rivers layer and left a disposed handle in place |
| `medium` | correct today, will erode | the same lookup copied three times; pure logic trapped where no test can reach it |
| `low` | readability, naming, documentation | an exported function missing `@param` |

**A documentation or naming gap can never be `high`.** It cannot change what the program does. Once,
a missing JSDoc tag and a layer-destroying lifecycle bug were both filed `high`; that made the
whole report unreadable and the score meaningless.

## 3. State the finding. The remedy is optional, and carries its trap

`problem` is required. `suggestion` is **optional and should be omitted unless you have thought it
through** — a wrong remedy is worse than none, because it gets applied.

**Once, two findings were right and both remedies were wrong.** One proposed dropping border
edges to bound memory, which would have reintroduced the exact bug that code existed to abolish. One
proposed picking a non-colliding hue, when no single hue can work.

Whenever you give a `suggestion`, you must also give `what_breaks_if_fixed_naively`. If you cannot name
the trap, you have not thought the remedy through — omit it.

## 4. Show your working

`evidence` is required. Quote the line, name the two places that disagree, or show the arithmetic. **Any
computed figure — a contrast ratio, a byte count, a complexity bound — must be re-derivable from what you
wrote.** A number nobody can check is a number nobody should trust.

## 5. "Nothing found" is a real answer, and must be credible

Returning `[]` is expected and welcome. **A reviewer who always finds something will eventually invent
something.** When you return few or no findings, say what you checked and found sound, using the `clean`
shape in `references/schema.json`.

Never pad a report with a nit to look thorough.

## 6. Grade your own certainty

`confidence` is required: `confirmed` (read it, cannot be otherwise), `likely` (one assumption),
`speculative` (worth a look). **Say `speculative` rather than inflating severity** — a flagged hunch is
useful, a hunch dressed as a fact is not.
