# Data index

[Paper](../README.md) · [Methods](METHODS.md) · [Reproduction](REPRODUCE.md)

Unless explicitly labeled external, these files contain simulations or invented examples. There is no population sample, field validation or personally identifying information. Most numeric CSV and JSON results are rounded to six decimal places. Energy residuals use three significant digits. The pulse input CSVs preserve the full floating-point inputs. Use raw binary flags for threshold decisions near rounding boundaries. Empty cells indicate quantities that do not apply.

## Household results

| File | Rows | Contents |
| --- | ---: | --- |
| [draws.csv](../results/draws.csv) | 648 | Warm-start source without active return |
| [return.csv](../results/return.csv) | 864 | Additional return at one net draw, two rates and two control assumptions |
| [handoff.csv](../results/handoff.csv) | 648 | Same family IDs with the effective gap set to 0.75 s |
| [pauses.csv](../results/pauses.csv) | 5 | Comparison counts and median volume differences by hypothetical pause |
| [sensitivity.csv](../results/sensitivity.csv) | 2,940 | Nominal and perturbed decisions on the 588 dipping cases |
| [timers.csv](../results/timers.csv) | 30 | Premature warm-run counts by duration, return rate and compensation |
| [probe.csv](../results/probe.csv) | 14,112 | 588 dips × 6 instrument conditions × 4 phases |
| [external.csv](../results/external.csv) | 9 | Published group-mean startup times and calculated proxies, [provenance](SOURCES.md#what-the-external-numbers-establish) |

[household.json](../results/household.json) contains the fixed parameters, paired comparisons, convergence and extended-horizon results. [observation.json](../results/observation.json) contains timing, instrument and uncertainty summaries. [external.json](../results/external.json) records the original report URL and flow-ratio checks.

- Join by `family` and `flow` across baseline and handoff. The loop table additionally needs `returnFlow` and `compensate`. Family is a combination of input settings, never a home or a device ID.
- `cold` is cold inlet °C, `capacity` kJ/K, `gain` kW/K, `delay` the effective heat gap in seconds and `pipe` each line volume in litres. Flows are L/min. `compensate` is the fraction of return heat loss included in the power command.
- `onset`, `width` and `last` are first crossing, total seconds below the band and last crossing. `transit` and `roundTrip` are rounded travel times in seconds. `episodes` counts separate dips. `peak` and `endError` are deficits in K. `excess` is K·s. `feasible` indicates sufficient steady power. `coldL` and `throughL` are $V_c$ and $V_b$.
- `keep` and `stop` require strict agreement across both habits. `depends` includes a single tied endpoint. `tie` means both are equal. `lowL` and `highL` are signed restart-minus-continuous differences under the specified errors. `first` counts a warm run before any later dip and `afterCold` requires a previous dip too.
- `tau`, `interval` and `phase` in the probe data are seconds. `error` is true minus observed peak in K. `miss` indicates an actual dip missed by one sampling phase.

## Buffer results

| File | Rows | Contents |
| --- | ---: | --- |
| [screen-inputs.csv](../results/screen-inputs.csv) | 432 | Inputs for configuration selection |
| [screen.csv](../results/screen.csv) | 656 | Training summaries, one per configuration |
| [test-inputs.csv](../results/test-inputs.csv) | 2,048 | Separate full-precision test inputs |
| [test.csv](../results/test.csv) | 16,384 | Eight fixed comparison models on each test ID |
| [paired.csv](../results/paired.csv) | 7 | Selected hybrid minus each reference, with stratified bootstrap intervals |
| [stress.csv](../results/stress.csv) | 72 | Perturbations and time-step checks, one row per applicable variant and stress |
| [source-challenge.csv](../results/source-challenge.csv) | 3,888 | Six dynamic comparators × 648 Part I baseline draws |
| [return-challenge.csv](../results/return-challenge.csv) | 864 | Direct, 6 L mixed and selected hybrid comparisons on each circulating draw |
| [example.csv](../results/example.csv) | 5,460 | First-minute animation example extended through 273 s, midpoint seconds and drops in K |
| [limits.csv](../results/limits.csv) | 61 | Ideal limits and fixed-delay sensitivity over 5–11 L/min |
| [limit-check.csv](../results/limit-check.csv) | 90 | Attainment checks for three ideal limits |

[buffers.json](../results/buffers.json) records the selection plan, picks, unrounded-input test summaries, sensitivity checks and a failure case. [limits.json](../results/limits.json) gives the example bounds and the two delay distributions.

- Join `id` within the training or test split. The IDs restart at one in each split. In `stress.csv`, `id` names a perturbation instead. The two source challenges join to their Part I conditions.
- `flow` is L/min. `duration` and `delay` are seconds. Here `delay` is storage sensor lag. `drop`, `initial`, `underRead` and `target` are in K. `edge` is each ramp as a fraction of total duration. `maxShare`, `usable` and `entrainment` are dimensionless fractions.
- A variant label follows `hybrid-size-target-trim`, `selective-size-target`, `mixed-size` or `passive-size-pathCount`. `size` and `trim` are nominal litres. `direct` bypasses storage.
- `strict` reports peak ≤ 2 K. `pass` reports total time over 2 K less than 1 s. Per-test flags are 0 or 1. In summaries these are counts. `peak50`, `peak95`, `sec50` and `sec95` are percentiles. `timeOutside` is seconds and `exceed` is the positive excess integral in K·s.
- `used` is the largest volume displaced from the warm region in litres. `storedKJ` is the change in stored thermal deficit at the solver endpoint. `residualKJ` is the signed conservation error. `maxResidual` is the largest absolute error in a set. Different solver endpoints are described in [Methods](METHODS.md#mixed-section-and-numerical-accounting).
- `better` and `worse` count smaller and larger excess integrals for the hybrid. `worsePeak` and `longer` count larger peaks and durations. `onlyTrial` and `onlyReference` are discordant strict passes. `meanDelta`, `low` and `high` are in K·s. `flips` counts changed strict decisions under a perturbation.
- In the ideal sweep, `peakAt8` and `peakAt10` hold the design point fixed while changing test flow. `outsideAt8` is the total time in seconds over the criterion with the 8 L/min design.

## Reader fixtures

[Reader summaries](../results/reader.json) cover seven [example files](../examples). Their names describe their intended edge cases. The single-dip example has linear ramps and the same **threshold crossings** as the square-pulse animation. Its integrated shortfall is different. All are invented. Use [the blank trial log](trial-log.csv) for your own local observations. Keep personal records out of the repository.
