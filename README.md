# Cold Water Sandwich

**Why does a warm shower turn cold halfway through a restart?**

A two-part numerical study of short pauses, recirculation and thermal storage.

[中文摘要](docs/zh-CN.md) · [Illustrated PDF](output/pdf/cold-water-sandwich.pdf) · [Offline calculator](index.html) · [Measure a draw](docs/PROTOCOL.md) · [Equations](docs/METHODS.md) · [Results](docs/DATA.md) · [Reproduce](docs/REPRODUCE.md)

| Part I · The shower | Part II · The buffer |
| --- | --- |
| [![An 18 second cool pulse travels down a warm line and reaches the shower 15 seconds later.](media/warm-start.webp)](figures/warm-start.svg) | [![The same pulse makes the mixed store fall about 4 degrees and the hybrid about 1.8 degrees.](media/buffers.webp)](figures/buffers.svg) |
| [When does a short pause waste less water?](#part-i-the-shower) | [How much heat must a buffer borrow?](#part-ii-the-buffer) |

Both animations replay the first minute of the same invented draw. Select an image for a still. The horizontal pipe represents travel time. [Full recovery curve](figures/recovery.svg) · [Frame source](scripts/frames.js)

**To try it now**, download this repository, extract it and open `index.html` in a browser. The page works offline, including CSV analysis. GitHub’s file viewer shows the HTML source.

## The short answer

- **For a brief, attended pause**, compare the litres that would flow during the pause with the litres you actually let go unused on restart. If uninterrupted delivery is stable and the first amount is smaller, moving the stream away while keeping the usual flow can avoid the restart and use less water. Shut off for longer breaks.
- **For the first draw after preheating**, the pause comparison does not apply. Keep the spray away from people. Log the whole draw, including the second recovery. Ask service to check preheat coverage and the transition from circulation to demand. Waiting with the tap shut may leave the cooler water in place.
- **For a product designer**, preventing a gap in useful heat is the first experiment. If the gap remains, storing warm water separately and mixing the last fraction can soften both the leading edge and the main dip. Its benefit depends on the reserve being warm and the response being fast.

**Evidence status** — These are calculations, simulations and a secondary check against published startup averages. No household traces, appliance-specific settings or physical prototype tests are included. The 2 °C drop used here is a study threshold. It cannot establish safe bathing conditions.

## Where the second cold spell comes from

A *cold-water sandwich* is a sequence of warm, cooler and warm water during one continuous draw. Recirculation can leave the supply line warm. If useful heat is interrupted as demand resumes, a cooler segment may enter behind the first warm water. The far fixture sees it later. The U.S. Department of Energy’s Building America guide describes this mechanism and conventional storage remedies. [Building America Solution Center](https://basc.pnnl.gov/resource-guides/gas-fired-tankless-water-heaters)

Three different clocks matter. **The pause** happens before the tap reopens. **The warm lead** ends when the first cold water arrives. **The dip duration** ends when delivery recovers. These times need not match. A temperature trace at one outlet rarely identifies the faulty part.

A stream that starts cold, a hot spike, a local mixing fault and repeated cycling during steady use require separate investigation. Pressure imbalance or excessive cold admixture can disrupt hot-side flow on some appliances. [Bosch troubleshooting guide](https://www.bosch-homecomfort.com/us/en/residential/service-support/technical-support/troubleshooting/troubleshoot-gas-tankless-water-heaters/)

## Part I. The shower

### Count water outside useful washing

Suppose a fixture delivers 8 L/min. After a 10 s pause it runs warm for 15 s, then cold for 18 s. The comparison holds useful washing volume constant.

| What happens during a break | Water outside useful washing |
| --- | ---: |
| Keep the usual, stable flow for 10 s | 1.33 L |
| Stop and restart, use all the warm lead and avoid just the dip | 2.40 L |
| Stop and restart, stay clear through the final cold crossing | 4.40 L |

The same restart gives two break-even pauses, **18 s and 33 s**. A 25 s break falls between them. The answer then depends on how much early warm water is usable. These are accounting scenarios. Do not expose yourself to a changing stream to save water.

For a steady uninterrupted fixture flow `Q` in L/min and pause `p` in seconds, compare `Q × p / 60` with the two restart volumes. With a changing flow, integrate the measured fixture flow over the relevant intervals. Use a restart trace measured at a similar pause length. The appliance display may report only the heated branch.

![How the water comparison changes across five pause lengths and two avoidance habits.](figures/pauses.svg)

We generated 648 warm-start draws. Of the 588 with a dip, **465** favored continued flow for a hypothetical 10 s break under both habits, **15** favored shutoff and **108** depended on the habit or tied at one endpoint. Applying ±0.5 °C cutoff uncertainty, ±5% independent flow errors and ±1 s pause error left **390**, **1** and **197** respectively. The chart reuses each restart trace at each pause length. It does not predict how a longer pause cools a particular heater. [Counts](results/pauses.csv) · [Error analysis](results/sensitivity.csv)

If uninterrupted flow itself fluctuates, stop using the comparison. Avoid throttling to a trickle, chasing a dip with a hotter setting or leaving water running unattended. These calculations cover water only. Fuel use, standby loss and costs require separate measurements.

### Can you flush it faster?

![Three modeled discharges showing earlier recovery and a deeper dip at higher flow.](figures/flow.svg)

We compared 5 and 10 L/min with the heating gap and the other inputs held fixed. Across 216 matched conditions, 180 had dips at both flows, 30 developed a dip only at the higher flow and six had none.

In those **180 paired dips**, the higher flow recovered sooner in **170**, yet it used more water through the final crossing in **all 180**. In the example above, waiting fell from 48.1 to 34.6 s while water rose from 4.01 to 5.77 L.

**A counterexample matters.** If higher flow also shortens the heating gap from 10 to 2 s, the conclusion reverses in this grid. Of 54 such exploratory comparisons, 48 retained a dip and used less water at the higher flow. Six lost the dip. Measure both times and volumes before changing a habit. [Paired results](results/household.json) · [Individual draws](results/draws.csv)

A published field report offers a narrower check. In eight of nine tankless rows, the average time to reach 95% of setpoint was shorter in the higher-flow group. With the report’s approximate flow ratio of 2.5, multiplying time by representative flow gives a *larger volume proxy* in seven rows. These are heater startup averages, with one model label repeated. They cannot validate shower-level sandwich performance. [Bohac et al., Table 29, p. 69](https://www.mncee.org/sites/default/files/report-files/Actual-Savings-and-Performance-of-Natural-Gas-Tankless-Water-Heaters.pdf#page=69) · [Calculation](results/external.csv)

### What if the pipes have already been preheated?

![An ideal warm return lowers the first peak but can bring a delayed second dip back to the fixture.](figures/loop.svg)

**Five warm seconds can be misleading.** In 508 of 588 modeled dips without active return, five warm seconds passed before the first dip. A first-order probe with a 5 s time constant sampled once per second missed the dip in 69 of those traces at one or more tested sampling phases. [Timer comparisons](results/timers.csv) · [Instrument sensitivity](results/observation.json)

We held the fixture draw at 7.5 L/min and added 6 L/min of return circulation. Peak drops shrank in all 216 comparisons. With fixed post-gap heat input, 48 produced multiple cold episodes. In 46 of those, another cold episode followed at least five warm seconds after the first. With modeled power compensation for the returning water, the extra episodes disappeared. The model assumes a single dedicated loop and constant positive flows. It does not simulate check-valve faults, crossovers or pump startup. [Return data](results/return.csv)

**A separate experiment** reduced the imposed heat gap to 0.75 s, with the same warm initial conditions. This removed 468 of 588 baseline dips and left 120. The gap is an input to the model. No consumer setting is assumed to deliver it. A manufacturer could test the handoff while retaining every ignition and safety interlock. [Handoff data](results/handoff.csv)

If drawing water during preheat is explicitly supported, a service team can compare a normal direct transition while the loop is warm with opening after cycle completion. Compare the complete draw, including any new cold start or hot spike. [Proposed first-draw test](docs/PROTOCOL.md#a-first-draw-intervention-to-test)

### A practical test in three draws

1. **Continuous reference.** Check the ordinary mixed outlet away from people. Record steady temperature and total fixture flow. Stop if there are hot spikes or unexplained swings.
2. **Restart.** Record from first flow after a typical pause through full recovery. Keep the same mix. Look for multiple dips. Repeat under comparable conditions.
3. **First draw.** Record a normal, manufacturer-supported preheat cycle followed by first use. Keep this record separate. Compare near and distant outlets in separate runs if needed.

Use the [measurement protocol](docs/PROTOCOL.md) to distinguish transport, heating delay and local mixing. Try [one synthetic trace](examples/single.csv) first. The reader flags incomplete records, cold starts, hot excursions and multiple dips.

## Part II. The buffer

### Where can the missing heat go?

Take the same example with an abrupt 10 °C dip. In 18 s the fixture passes 2.40 L. The deficit is 100.46 kJ relative to steady delivery. To limit the drop to 2 °C, at least **80.37 kJ** must come from somewhere else or be deferred. Spreading that deferred deficit into a steady stream at the same flow costs at least **72 more seconds** if the drop must stay within 2 °C and no extra energy arrives.

| Ideal mechanism for this square pulse | Minimum effective volume | What it assumes |
| --- | ---: | --- |
| Selective exchange | 1.92 L | Perfect separation and immediate response |
| Fixed distribution of delays | 4.80 L | Lossless splits and exact transit volumes |
| Fully mixed chamber | 10.76 L | Perfect instantaneous mixing throughout the store |

These are different mathematical limits under different constraints. A warm start is assumed. None is a tank sizing recommendation. [Derivations and constructive proof](docs/METHODS.md#three-volume-limits) · [90 numerical checks](results/limit-check.csv)

![Five delayed copies just touch at the design flow. A small increase causes overlap.](figures/delay.svg)

The passive solution divides the dip into five copies of equal weight. At 8 L/min they just touch. At 8.1 L/min they overlap for a combined 0.89 s and the peak doubles to 4 °C. Designing the ideal split for up to 10 L/min requires 6 L. Dead legs, stagnation, hydraulic imbalance and heat loss are absent from the mathematics.

### A small mixed chamber after a separate reserve

A fully mixed store reacts immediately but dilutes the whole reserve. A selective store trades colder incoming water for separately stored warm water, then recharges when warm flow resumes. Its delay can let the first cold edge through. The **hybrid** places a smaller, fully mixed chamber after the exchange to soften that edge.

We screened **656 configurations on 432 synthetic pulses**. Within each mechanism we chose the smallest tested volume reaching at least 90% coverage of a strict 2 °C peak-drop criterion. We then evaluated the fixed candidates on **2,048 new pulses**. Short and long pulses received equal weight. No test pulse was used to choose a candidate.

![Peak-drop coverage by mechanism at 6 litres, split into 1,024 short and 1,024 long pulses.](figures/comparison.svg)

| Model | Nominal volume | Maximum drop ≤ 2 °C | 95th percentile drop | Mean excess over 2 °C |
| --- | ---: | ---: | ---: | ---: |
| Direct | 0 L | 0 / 2,048 | 14.43 °C | 103.65 K·s |
| Mixed | 6 L | 706 / 2,048 | 6.64 °C | 30.23 K·s |
| Fixed delays, 48 paths | 6 L | 1,159 / 2,048 | 4.84 °C | 31.49 K·s |
| Selective | 6 L | 635 / 2,048 | 13.22 °C | 1.31 K·s |
| **Hybrid** | **6 L** | **1,864 / 2,048** | **2.35 °C** | **0.75 K·s** |
| Fixed delays, 64 paths | 16 L | 1,868 / 2,048 | 2.23 °C | 2.64 K·s |
| Mixed | 32 L | 1,909 / 2,048 | 2.10 °C | 0.57 K·s |

The 6 L hybrid allocates 5.2 nominal litres to exchange and 0.8 L to final mixing, with a 1.8 °C target. Effective volume, initial temperature, sensor lag, bias and mixing vary across tests. The 32 L mixed store did better on both headline metrics with more volume. No selective-only design reached the screening target. [Grid](results/screen.csv) · [Held-out rows](results/test.csv) · [All candidates retained for testing](results/buffers.json)

**The metric changes the answer.** The hybrid passed 91.0% under the 2 °C criterion but none at 1 °C without retuning. Against the 6 L mixed store it had a *larger* peak drop on 609 pulses, including small dips that both handled adequately. Mean excess fell by 29.49 K·s, with a paired bootstrap interval of 27.80 to 31.15 K·s reduction for this synthetic sampling scheme. [Paired comparisons](results/paired.csv)

![Direct, mixed and hybrid temperature histories through three minutes.](figures/recovery.svg)

### Try to break it

| Change from the 2,048-pulse test | Hybrid cases meeting the 2 °C criterion |
| --- | ---: |
| Single pulse, original assumptions | 1,864 |
| Response delayed to 1.2 s | 1,109 |
| Only half of nominal volume available | 1,379 |
| Two dips separated by 10 s of warm flow | 784 |
| Two dips separated by 120 s of warm flow | 1,706 |
| Initial store already 4 °C below steady | 0 |

The two-dip interval is **flowing recovery time**, distinct from a closed-tap pause. The last row fails immediately because the initially cool mixed compartment contributes to the peak. [All stress tests](results/stress.csv)

![The worst hybrid excess occurs on pulse 1104. The reserve empties before the source recovers.](figures/failure.svg)

The largest hybrid excess occurred on **test 1104**. The pulse lasted 34.3 s at 9.96 L/min. The reserve emptied after 29.05 s and the peak drop reached 11.33 °C. The equal-volume mixed store peaked at 9.75 °C. Use the row ID to trace the failure back to the [exact inputs](results/test-inputs.csv).

**Changing the input shape also matters.** When the same fixed hybrid was replayed downstream of the Part I source with representative device parameters, 519 of 588 original dipping draws met the threshold. The equal-volume mixed store managed 272. Among 48 multi-dip cases with a 6 L/min uncompensated return, the counts were 43 and nine. These are one-way replays. A real store can change flow, pressure and heater behavior. [Source challenge](results/source-challenge.csv) · [Return challenge](results/return-challenge.csv)

## What this work leaves open

The models conserve energy and water within the stated boundaries. They do not resolve combustion, flame proving, pressure loss, active mixing valves, three-dimensional stratification, pipe heat loss or the water age inside a real vessel. The storage tests model drops only. Real delivery can overshoot on recovery. One field study observed fluctuations up to 20 °F above setpoint in the opening seconds of some draws on one design. [Schoenbauer et al., p. 37](https://www.mncee.org/sites/default/files/report-files/Simple-Retrofit-High-Eficiency-Natural-Gas-Water-Heater-Field-Test-Final-Report.pdf#page=37)

Commercial products already integrate storage, recirculation and control. The contribution here is a reproducible comparison, an ideal delay bound and explicit failure cases. No claim of product novelty or certification is made. [Navien’s description of integrated buffering](https://www.navieninc.com/residential/tankless-water-heaters/faqs)

**No DIY gas, electrical, safety-control or pressure-plumbing modifications.** Avoid human exposure during testing. Real storage and recirculation require qualified design addressing temperature protection, water quality, stagnation, pressure and local requirements. The charts use an example delivery temperature, never a water-storage prescription. [HSE scalding guidance](https://www.hse.gov.uk/healthservices/scalding-burning.htm) · [CDC potable-water guidance](https://www.cdc.gov/control-legionella/php/toolkit/potable-water-systems-module.html)

## Reproduce it

The core uses Node.js 20 or newer and its standard library. No package installation, account, API key or network connection is needed.

```sh
npm test
npm run example
npm run verify
```

`npm run verify` regenerates the numerical outputs, example records, static figures and offline page in a temporary directory and compares them byte for byte. `npm run reproduce` rewrites those files in place. An optional Python standard-library implementation recomputes 648 source peaks and 8,192 storage peaks from the exported inputs. [Reproduction notes](docs/REPRODUCE.md) · [Python check](audit/review.py)

**Want to help?** The most useful next evidence is a set of repeated, anonymous temperature and flow measurements under matched conditions, including unsuccessful interventions. Read the [protocol](docs/PROTOCOL.md) and [contribution guide](CONTRIBUTING.md) before sharing anything.

## Credits and license

The two-part format, paired animations and emphasis on reproducible counterexamples were inspired by [Poseidon’s Kiss](https://github.com/noclipepe/poseidons-kiss). The models, code, diagrams and animations here were developed for this question. See [sources and scope](docs/SOURCES.md), [citation metadata](CITATION.cff) and the [MIT license](LICENSE). Third-party publications remain with their respective rights holders.
