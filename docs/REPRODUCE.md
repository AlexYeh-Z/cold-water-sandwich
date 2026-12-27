# Reproduction and review

[Paper](../README.md) · [Methods](METHODS.md) · [File index](DATA.md)

## Start with the published files

Open the extracted `index.html` in a modern browser. It embeds the model code and seven synthetic examples. No web server or account is required. A source viewer on a hosting site may show raw HTML. Download the file before opening it.

For the computational study use Node.js 20 or newer with npm. The core has **no third-party dependencies**. Run these commands at the project root.

```sh
npm test
npm run example
npm run verify
```

- `npm test` runs numerical invariants, regression tests and distribution checks against the included files.
- `npm run example` reads one invented CSV. Its cold interval begins at 15 s and ends at 33 s. At 8 L/min the cold interval contains 2.4 L and 4.4 L pass by the end of that interval.
- `npm run verify` runs a clean generation in a new temporary directory and compares every generated CSV, JSON, SVG and the offline HTML with the bundled copies. It removes only its own scratch directory. The expected count is 42. Keep personal data outside the three generated directories.

To **rewrite** all numerical outputs and the page in the working tree, use `npm run reproduce`. It runs the studies, redraws figures, assembles the page and runs the tests. To redraw figures and HTML from the existing results alone, use `npm run build`. If npm is unavailable, `node scripts/generate.js` runs the same generation.

Exact file comparison is intentionally strict. The reference environment used Node 26.15.0 and npm 11.21.3 on macOS. Library math and line ending differences can affect final printed digits on other platforms. Investigate any differences before accepting them. Preserve the original downloaded results for comparison.

## Check the numbers another way

The second implementation uses Python 3.9 or newer and only the standard library.

```sh
python3 audit/review.py
```

It recomputes all 648 no-return source peaks from a closed-form local solution, checks the flow-pair counts, and independently evaluates four sets of 2,048 peaks from `test-inputs.csv`. It compares the calculated peaks to the exported values with absolute tolerance 0.000001 K and checks the strict pass flags.

| Comparator | Expected strict passes |
| --- | ---: |
| 6 L mixed | 706 |
| 6 L, 48 fixed paths | 1,159 |
| 6 L hybrid | 1,864 |
| 32 L mixed | 1,909 |

The Python review is deliberately narrower than a full reproduction. It does not validate numerical assumptions against an appliance. The two implementations share authorship and benchmark definitions.

## Follow an example to its source

1. Find ID 1104 in [the held-out inputs](../results/test-inputs.csv).
2. Find the same ID in [the paired results](../results/test.csv). Compare the rows for `mixed-6` and `hybrid-6-1.8-0.8`.
3. Inspect the failure curve and the remaining reserve in [the failure summary](../results/buffers.json). The picture is drawn from the worst hybrid excess found programmatically.
4. Trace the update in [the core solver](../src/physics.js). Its last argument requests interval-mean outputs and reserve history.

A single idealized calculation also runs directly from Node.

```js
const S = require('./src/physics.js')
const D = require('./src/delay.js')
const p = {flow:8, duration:18, start:15, drop:10, dt:0.05, tail:240}
console.log(S.bounds(p), D.lowerBound(p))
const line = S.scenario(p)
for (const kind of ['direct', 'mixed', 'hybrid']) {
  const r = S.run(line, {...S.demoDevice, kind, extend:true})
  console.log(kind, r.peak, r.timeOutside, r.exceed, r.residualKJ)
}
```

## Optional presentation tools

The interactive reader, core simulation, audit and static SVG generation work without these packages. The following steps require separate tools only if you want to regenerate rendered media or exercise the browser end to end. Use a current Node version supported by each optional package. The tested versions are listed here for reproducibility.

| Operation | Command | Optional tool |
| --- | --- | --- |
| Redraw both silent animations | `npm run movies` | sharp 0.35.5 |
| Exercise the offline user interface | `npm run test:browser` | Playwright 1.62.1 and a compatible Chromium browser |
| Render the illustrated paper and trial sheet | `npm run brief` | Same Playwright setup, fonts covering Simplified Chinese, Python 3.10+ and pypdf 6.21.4 |

To install just the optional tools locally, a network-connected machine can use the following commands. No dependency installation is needed for the ordinary study.

```sh
npm install --no-save --no-package-lock sharp@0.35.5 playwright@1.62.1
npx playwright install chromium
python3 -m pip install pypdf==6.21.4
```

Alternatively set `BROWSER_BIN` to a compatible existing Chromium executable. The scripts detect a conventional Microsoft Edge installation on macOS. Set `SNAPSHOT_DIR` to an external directory for optional screenshots. The tests use local examples and disable networking.

Each animation uses 121 lossless WebP frames with playback pauses. The rendering script loads text fonts from the host. The PDF uses local print fonts and embeds the charts. Set `PYTHON` to a Python executable with pypdf installed for the PDF step. A [postprocessor](../scripts/finalize_brief.py) restores ordinary Chinese Unicode characters in the text layer and adds the blank, fillable numeric cells on page 7. Printing stops if the layout overflows. Browser versions, font metrics and PDF metadata can differ. These three optional rendered artifacts are excluded from byte comparison. Rebuild them separately after changing their sources. The static SVG figures are included in the core verification.

## Code map

| Entry | Responsibility |
| --- | --- |
| [physics.js](../src/physics.js) | Water comparisons, square-pulse bounds and dynamic storage |
| [source.js](../src/source.js) | Warm node and dedicated return |
| [delay.js](../src/delay.js) | Fixed residence delays and sharp lower bound |
| [measure.js](../src/measure.js) | Parsing, exact segment integration, quality gates and replay |
| [household.js](../study/household.js) and [observe.js](../study/observe.js) | Source grids, timing errors and probe experiments |
| [buffers.js](../study/buffers.js) and [util.js](../study/util.js) | Candidate selection, evaluation and uncertainty |
| [limits.js](../study/limits.js) | Analytical checks and passive sensitivity |
| [generate.js](../scripts/generate.js) | Reproduction order |
| [build.js](../scripts/build.js) | Offline document assembly |
| [figures.js](../scripts/figures.js) and [frames.js](../scripts/frames.js) | Original vector graphics and animation frames |
