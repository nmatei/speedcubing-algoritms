# Improvement log

Written by the `rws-improve` skill. Not context for every session — read it when running
that skill, not before.

## Local process notes
- A feature that adds settings keys or UI parts makes "Domain context" and "Layout" in
  `AGENTS.md` stale. Check those two sections first after any feature session.

## Parked observations
Seen once, not yet enough to justify a rule. Promoted when they recur, dropped when they
don't.

| First seen | Times | Observation | What it would change |
|---|---|---|---|
| 2026-11-23 | 1 | The repo has no tests; this session's browser check was a throwaway script in the scratchpad | A small checked-in check script, if the same checks get rewritten again |

## Change log
What was actually changed, so it can be judged later and reverted if it did nothing.

| Date | Observation | File changed | Why |
|---|---|---|---|
| 2026-11-23 | Known, times, sort, timer and report were added; `AGENTS.md` described none of them | `AGENTS.md` (intro, Layout, Domain context) | The next session knows the new settings keys without reading `js/app.js` |
| 2026-11-23 | A tile with a `.formula` span was taller and broke the float rows on phones | `AGENTS.md` (Gotchas) | Additions to a tile keep its height |
| 2026-11-23 | The navbar wrapped to two rows at 992px with the new button groups | `AGENTS.md` (Gotchas) | The breakpoint is changed in HTML and CSS together |
| 2026-11-23 | The change was verified with headless Chrome, with no browser window and no new dependency | `AGENTS.md` (Commands) | An agent can check layout and interaction itself |
| 2026-11-23 | The owner found the "All" filter button confusing (all sets, or known and not known?); it was replaced by on/off filters | `AGENTS.md` (Domain context) | Nobody adds an "All" button back or looks for `#option-show-all` |
