# Measuring a cold-water sandwich

[Paper](../README.md) · [Offline reader](../index.html) · [Synthetic input](../examples/single.csv) · [Trial log](trial-log.csv) · [Fillable sheet, page 7](../output/pdf/cold-water-sandwich.pdf#page=7) · [中文摘要](zh-CN.md)

The goal is to learn what reaches the fixture, then compare one change at a time. A record from a single tap cannot identify a particular component fault. This is an observation protocol for normal operation.

## Safety and stopping

Keep the stream away from people throughout testing. Use a fixed safe outlet aimed at a drain and a fast water-rated thermometer or logger suitable for the environment. Keep electrical equipment and cords outside wet areas. Do not use a person’s skin as a probe. Do not adjust gas, ignition, safety settings, recirculation hardware or pressurized plumbing. Follow the appliance’s normal operating instructions.

Stop the experiment if the appliance reports a fault, water is unexpectedly hot or erratic, or the situation cannot be monitored safely. Persistent fluctuations, warnings and crossover or valve concerns call for qualified service. Never chase a dip by adding more hot water. A return to full heat can overshoot. There is no “safe to enter” timer in this project. [HSE scalding guidance](https://www.hse.gov.uk/healthservices/scalding-burning.htm) · [Measured startup overshoot, p. 37](https://www.mncee.org/sites/default/files/report-files/Simple-Retrofit-High-Eficiency-Natural-Gas-Water-Heater-Field-Test-Final-Report.pdf#page=37)

## Before collecting data

- Choose one outlet and its ordinary comfortable control position. Record whether the fixture mixes manually or thermostatically. Note any return topology you already know. Leave uncertain details unknown.
- Use the **mixed stream** for both temperature and flow. A heater display may report a different branch. A pre-existing meter or a timed volume collection can estimate flow. Only collect if a stable open vessel can be used safely at a drain, with an air gap and no overflow, trip or lifting risk. Never submerge the outlet. For a collection of $V$ litres in $t$ seconds, $Q=60V/t$.
- Establish a reference from independent stable flowing water. A useful starting convention is the median of a steady 20 s interval. Record the observed range. If it is comparable to the 2 °C test criterion, characterize the baseline fluctuation first.
- Record instrument accuracy, response time if known, placement and sample interval. Aim for at least 1 Hz and preferably 4 Hz or faster with a fast sensor. Sampling rapidly cannot compensate for a slow probe. Ambient air can cool a probe during shutoff and mimic a cold start. Record how the probe was held. Do not delete inconvenient samples.
- Record the normal setting, recent hot water use, other draws, ordinary preheat mode, known supply temperature, ambient conditions and initial state if available. Use elapsed time only. Optional visible display changes such as a pump icon or flame indicator are imperfect timing clues. Do not open the appliance.

## Keep the cases separate

| Record | What to observe | Useful comparison |
| --- | --- | --- |
| C · continuous | Ordinary uninterrupted delivery, including an interval as long as the proposed pause | Can steady delivery be assumed? |
| R · restart | The same outlet and mix after a measured, typical closed-tap pause | Does the pulse track pause length or flow? |
| P · preheated first draw | A normal first use after the appliance’s supported preheat cycle, with elapsed time from cycle end | Is the dip present even without a recent user shutoff? |
| N · near fixture | If practical, a separate run at a nearer outlet with comparable flow and mix | Is there an additional transport delay to the far outlet? |

Use ordinary necessary draws when possible. Avoid wasteful or risky testing. For each event, start at first flow and include the full warm lead, cold dip and tail. Record beyond the latest previously observed recovery and allow for a possible second dip. The reader’s final five-second in-band check is only a minimum file-quality screen. A finite record can miss a later event. Mark truncated runs explicitly.

For a small exploratory comparison, aim for at least three repeats per condition on different matched occasions. Alternate the order of conditions where practical. Allow comparable starting conditions to return naturally. A warmed line immediately after a test changes the next trial. Keep near and far draws separate. Avoid concurrent outlets and cancel the comparison if the heater is cycling or another draw intervenes. These repeats are for seeing variation, not for estimating population rates.

### A first-draw intervention to test

If the manufacturer explicitly supports an ordinary draw during preheating, ask its service team whether it can compare opening after the usual cycle with a normal transition to demand while the loop is already warm and the supported cycle is still active. Match the fixture flow, mix and preceding thermal state. Compare the entire trace, including early cold water, the deepest dip, any later echo, overshoot and unused litres. A smaller middle dip at the cost of a colder start is a trade-off. A pump indication alone cannot establish continuity of useful heat.

If the transition is unsupported or unclear, omit that comparison. Never extend circulation manually, suppress a shutdown, force an ignition or modify a safety setting. The 0.75 s counterfactual in the study is a hypothesis about effective heating, not a timing instruction.

## File format

Use one positive-flow draw per CSV. Do not insert a zero-flow gap. The pause is a separate input. The first column is seconds from opening, the second is the measured fixture temperature, and the third is optional **total fixture flow**.

```csv
time_s,temp_C,flow_L_min
0,40.1,8.1
0.5,40.0,8.0
1,39.9,8.0
```

This snippet illustrates format only. [A complete synthetic draw](../examples/single.csv) includes recovery. The file can also have just `time_s,temp_C` and a separately measured fallback flow. Use decimal points, monotonically increasing seconds starting at zero, at least three samples, no missing cells, at most 100,000 samples and at most one hour. The browser and command line accept files up to 5 MiB. Headerless numeric rows, semicolons, tabs and simple numeric quotes are accepted. For portability use the header above and commas.

1. Open the extracted `index.html` and choose **Read a trace**. Load the file or paste data.
2. Enter the observed steady outlet temperature. If the flow column is absent, enter the measured constant fixture flow. If flow varied but was not measured, treat calculated volumes as provisional.
3. Clear **This was a restart after a pause** for a first draw. For a restart enter the actual preceding pause and the flow you would have maintained continuously. Do not infer these from the cold interval.
4. Inspect the graph and event table, including maximum temperature and multiple dips. Export JSON for a local record. It contains summary information. The original CSV stays separate.

The same analysis runs locally from the repository root.

```sh
node src/analyze.js examples/single.csv --steady 40 --pause 10 --keep-flow 8
node src/analyze.js examples/variable-flow.csv --steady 40
node src/analyze.js examples/cold-start.csv --steady 40 --flow 8
```

### How the reader scores a trace

It linearly interpolates temperature and flow, splits each sample interval at the comparison crossings and integrates their product exactly within those pieces. If the excesses at the ends of one cold piece are $e_0,e_1$ and the corresponding flows in L/min are $Q_0,Q_1$, that piece contributes

$$
E=\frac{c\,\Delta t}{360}(2Q_0e_0+Q_0e_1+Q_1e_0+2Q_1e_1).
$$

Cold and hot excursions are counted separately. Gaps longer than 2.5 s or less than 5 s of observed final in-band time make the record incomplete. Multiple dips, a cold start, an initial hot excursion, any recorded high-side excursion, gaps longer than 1 s or nonstandard comparison limits suppress automatic storage replay. The same quality gate applies to the restart comparison. The bounded-error comparison is withheld if a shifted cutoff produces an incomplete, ambiguous or high-side case.

Replay uses step midpoints at 0.05 s, preserves the interpolated flow at the fixture, clips above-steady readings to zero deficit and holds the last observed flow during hypothetical recovery. It uses the documented default store even if you edited the separate Buffers tab. This is an ideal downstream experiment. It cannot predict how installing anything changes a real system. [Reader source](../src/measure.js)

## What to compare

| Observation | A useful next check | What remains uncertain |
| --- | --- | --- |
| Continuous water is stable and a short restart creates a single dip | Compare restart volumes with the brief maintained-flow volume | Whether the previous pulse repeats at a different pause |
| A dip also follows preheating | Record cycle end, draw start and subsequent temperature changes | Natural handoff, branch coverage and return behavior |
| Onset shortens roughly inversely with flow | Compare onset volume and dip volume separately across matched runs | Heating response, mixing and return flow can all change |
| A newly warm stream cools again | Extend observation on another normal draw and ask service about the return path | Repeated device cycling and local mixing can look similar |
| A single fixture behaves differently | Compare another outlet separately and document the mixer type | Pressure imbalance, branch structure and local fittings |
| The stream starts cold or overshoots | Keep outside the stream and seek appropriate service for abnormal temperatures | The simple sandwich calculation does not apply |

Record medians **and ranges**, including failures. For each restart condition compare the highest plausible maintained-flow cost against the lowest plausible $V_c$, and the lowest maintained cost against the highest plausible $V_b$. If the preferred option changes across trials, give the range instead of declaring a winner. A shorter recovery with greater water use is a genuine trade-off. [Mathematics](METHODS.md#water-during-an-interruption)

## Proposed laboratory falsification

This section defines questions for a qualified water-systems laboratory. It gives no installation instructions. The following measurements have **not** been performed.

1. **Replicate the source trace.** Synchronize calibrated fast temperature and flow measurements at the appliance boundary, return and delivery point. Measure both hot and cold excursions, timestamp uncertainty, pressure behavior and energy. Compare normal transition modes approved by the manufacturer. A logged burner icon alone is insufficient.
2. **Separate transfer from generation.** Challenge the warm-start model with more than one fixture distance, partial preheat, varying draw and loss. Compare predicted and measured peak, onset, last crossing and number of episodes. Record how well the assumed one-way replay holds.
3. **Bench-test the storage hypothesis.** In an appropriate isolated laboratory test system, compare an untreated trace, equal-volume fully mixed control, separated store and hybrid under matched initial inventories. Include ramps, short and long draws, repeated pulses, uncertain response and the failure case in test 1104. Retain a blinded set of profiles that were never used for tuning.
4. **Check what the model omits.** Quantify pressure loss, warm reserve after inactivity, water age, thermal leakage, overshoot, restart after incomplete recharge, fault behavior, hygiene and code compliance independently. Seek qualified safety review before any real use. [CDC potable-water module](https://www.cdc.gov/control-legionella/php/toolkit/potable-water-systems-module.html)
5. **Specify failure before running the test.** Publish the comparison band, test distribution, flow matching tolerance, minimum instrumentation quality and stopping rules in advance. Report paired raw differences and all exclusions. A lower cold peak with worse hot spikes or unsafe delivery is a failed practical outcome.

If you want to contribute, start with an anonymized summary and the [contribution guide](../CONTRIBUTING.md).
