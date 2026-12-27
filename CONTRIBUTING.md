# Contributing

Thank you for checking the work. A well-documented failure is especially useful.

## Ways to contribute

- Reproduce a published example and report any mismatch. Include the project version, test ID, units and a minimal public input.
- Find a counterexample to a model assumption. Explain the conditions, expected effect and a way to measure it.
- Review the derivation, translation or accessibility of the reader.
- Describe repeated, ordinary observations using the [measurement protocol](docs/PROTOCOL.md). Report negative results and hot excursions too.

Do not perform unsafe tests, alter appliances or bypass protective devices. For faults, abnormal temperatures or installation questions, consult qualified local service. This project cannot give device-specific clearance.

## Observations and consent

Start with **summary statistics only**. Use elapsed seconds and anonymous run IDs. Obtain permission from anyone whose data could be included. Omit names, addresses, exact locations, dates of use, serial numbers, accounts, file paths, photos and videos. Do not upload household manuals, service logs, private recordings or raw readings by default.

Keep local data outside the repository or in the ignored `local/` directory. The `examples/` and `results/` directories are deliberately versioned. An export can still disclose household conditions. Inspect the full diff and any metadata before making it public.

Mark simulated, published and newly observed numbers separately. Prefer matched repeated observations over claims about all heaters. An issue report does not automatically become research data. Any future raw dataset would need explicit permission, documented provenance, an appropriate data license and a separate privacy review.

## Code and model changes

1. Run `npm test` and `npm run verify` before editing. See [reproduction notes](docs/REPRODUCE.md).
2. Edit source modules or the `site/` templates. The generated HTML, SVG and numerical tables are checked in for readers.
3. Add a focused regression test. For model changes check dimensional consistency, water balance, thermal inventory, convergence and failure cases.
4. Run `npm run reproduce`, review changes, then run `npm run verify`. Update the paper and Chinese summary when conclusions change.
5. Describe the motivation, assumptions, before-and-after results and limitations. By submitting original contributions you agree to the project’s [MIT license](LICENSE). Do not include material you cannot license.

Changes to the objective or sampling after inspecting the held-out results are exploratory. Retain the original benchmark and use fresh, documented seeds before calling a new evaluation held-out. The existing held-out set is public and should not become an invisible tuning set.
