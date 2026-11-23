<!--LLM_GENERATED_START-->
# Code style

The conventions this repository actually follows, as observed in its source tree — not
aspirations, and not generic best practice for the language. Every entry must be
something a reader can verify by opening the file named beside it.

## Enforced by tooling
Nothing. There is no formatter, linter or `.editorconfig`, so every rule below is a
convention, not a gate.

## Formatting
- 4 spaces in `index.html`, `css/style.css` and `js/app.js`; 2 spaces in
  `algorithms/all.json`.
- JS strings use single quotes; HTML attributes inside those strings use double quotes
  (`js/app.js`).
- Browser JS is ES5: `var`, `function` expressions, string concatenation. See the
  "es5 for old browser compatibility" commits in `git log`.

## Naming
- Element IDs are kebab-case, and the navbar inputs are `option-<name>`
  (`option-F2L`, `option-show-favorites`, `option-icons` in `index.html`). `app.js`
  builds these IDs from settings values (`"#option-" + key`,
  `"#option-show-" + listType`), so an ID and its setting must match exactly.
- App-specific CSS classes that carry state or meaning start with `f-`: `f-icons` on
  `body`, `f-skip` and `f-text` on a tile, `f-<moves>` on a formula span
  (`css/style.css`).
- A formula class is `f-` plus the moves with spaces removed and `’` written as `i`:
  `R U R’ U’` is `f-RURiUi`, `L’ U’ L U` is `f-LiUiLU` (`css/style.css`,
  `algorithms/all.json`).
- Settings keys are camelCase (`listType`, `favorites`); algorithm set keys are the
  upper-case set names (`F2L`, `OLL`, `PLL`) in both `SpeedCubing.settings.show` and
  `all.json`.
- Algorithm fields in `all.json` are single letters: `i`, `s`, `f`.

## File and folder organisation
- One file per kind: all app JS in `js/app.js`, all screen CSS in `css/style.css`, print
  overrides in `css/print.css`, all data in `algorithms/all.json`.
- Images go in `images/<set in lower case>/` (`images/f2l/`, `images/oll/`,
  `images/pll/`) and are referenced from `all.json` as `./images/<set>/<file>.png`.
- Third-party libraries are loaded from CDNs with `integrity` hashes in `index.html`,
  not from the repo.

## Patterns to follow
- State lives in `SpeedCubing.settings`. Change it only through `SpeedCubing.save(...)`,
  which merges the change and writes `localStorage`; then call `SpeedCubing.showAlgo()`
  if the list must change. The `$('#option-F2L').change` handler in `js/app.js` is the
  example to copy.
- HTML is built as an array of string pieces joined with `join('')`, one array per
  element, indented like the markup it produces (`showAlgo` in `js/app.js`).
- An algorithm entry in `all.json` is `{ "i", "s", "f" }` plus an optional numeric
  `"scramble"`. A known sub-sequence inside `f` is wrapped as
  `<span class=\"formula f-<moves>\">…</span>`, with groups of moves in parentheses.
- Print changes go in `css/print.css` as overrides of the same selectors, not as
  `@media print` blocks in `style.css`.
- A class is switched off by prefixing it instead of deleting it: `-bg-secondary` on
  `body` in `index.html`, `x-ho-hide` in `all.json`.

## Comments and documentation
- Few comments. Open work is marked `// TODO ...` (`js/app.js`), and the feature list
  with done / not done items is in `README.md`.
- Disabled code is left commented out, including `console.debug` lines (`js/app.js`).

<!--LLM_GENERATED_END-->

<!-- CODE-STYLE.md template v1.2.0 (rws-init skill).
     This line is provenance, not a to-do — leave it in place once the file is real,
     unlike the brackets above.
     The LLM_GENERATED markers above are how a later run tells generated content from
     anything a person adds. Keep human-written text outside them. -->
