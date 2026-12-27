# Sources and scope

[Paper](../README.md) · [Methods](METHODS.md) · [Measurement protocol](PROTOCOL.md)

These references support the context and the limits of the study. Model outputs in the paper are produced by the code in this repository. No manufacturer, laboratory or agency listed here has reviewed or endorsed these simulations.

## The phenomenon and prior approaches

- The U.S. Building America guide explains how a preheated supply and an interruption in heating can put cooler water between warm segments. It describes adding conventional heated storage. [Gas-Fired Tankless Water Heaters, section on recirculation](https://basc.pnnl.gov/resource-guides/gas-fired-tankless-water-heaters)
- A residential equipment manufacturer describes integrating a buffer, recirculation pump and controls. This establishes commercial precedent for combining functions. It provides no evidence for the sizes or results in the present study. [Navien tankless water heater FAQ](https://www.navieninc.com/residential/tankless-water-heaters/faqs)
- Appliance troubleshooting guidance documents hot-side flow reduction from cold mixing and pressure imbalance on some systems. We therefore treat temperature instability under uninterrupted draw as a separate diagnostic problem. [Bosch technical support](https://www.bosch-homecomfort.com/us/en/residential/service-support/technical-support/troubleshooting/troubleshoot-gas-tankless-water-heaters/)
- A multi-branch return can require balancing and directional flow protection. The numerical experiment uses a single ideal return and omits malfunctions and cross-connections. [Caleffi, multiple-branch recirculation systems](https://www.caleffi.com/en-us/blog/3-multiple-branch-recirculation-systems)

## Models and control

- Burch and colleagues studied one gas tankless heater using a lumped model. Their Table 5 least-squares estimates give a scale for capacitance and heat loss. Neither the full parameter grid nor the heat-gap law is a calibration to that unit. [Preliminary Modeling, Testing, and Analysis of a Gas Tankless Water Heater, NREL/CP-550-42917](https://www.nrel.gov/docs/fy08osti/42917.pdf) · [Publication record](https://research-hub.nlr.gov/en/publications/preliminary-modeling-testing-and-analysis-of-a-gas-tankless-water-2/)
- Published tankless control work considers user comfort under transient operating conditions. The control rule in this repository acts on modeled water storage only. It does not implement a burner controller. [Embedded Model Predictive Control of Tankless Gas Water Heaters to Enhance Users’ Comfort](https://www.mdpi.com/2075-1702/11/10/951)
- Residence-time distributions and the mean residence time of a constant-flow system provide the framework for the fixed-delay calculation. The sliding-window inequality and its construction are derived explicitly in [Methods](METHODS.md#fixed-delays). We do not claim priority for the result. [Fogler, Distributions of Residence Times for Chemical Reactors](https://www.umich.edu/~elements/5e/16chap/Fogler_Web_Ch16.pdf)

## What the external numbers establish

Bohac, Schoenbauer and colleagues tabulated average outlet delays for two flow groups. The [context script](../study/context.js) uses just the two numerical time-to-95%-of-setpoint columns for the nine tankless rows. The storage row uses a different reference and is excluded. We preserve table order. One model label appears twice and a buffered model is included. Treat the nine entries as rows, with neither independent household samples nor statistical weights. [Actual Savings and Performance of Natural Gas Tankless Water Heaters, 2010, Table 29 and footnotes, p. 69](https://www.mncee.org/sites/default/files/report-files/Actual-Savings-and-Performance-of-Natural-Gas-Tankless-Water-Heaters.pdf#page=69)

The report describes the low and high groups as roughly 1 and 2.5 US gallons per minute. For group-flow ratio $r$, the volume proxy ratio is $r\,t_{high}/t_{low}$. We use $r=2.5$ as an illustration and repeat the calculation at 2 and 3. Averages of products need not equal products of averages. The actual integrated volume, distribution delay to a shower, behavior of an individual restart and frequency of cold sandwiches cannot be recovered from this table.

| Assumed flow ratio | Rows with a larger proxy volume at higher flow |
| ---: | ---: |
| 2.0 | 6 / 9 |
| 2.5 | 7 / 9 |
| 3.0 | 9 / 9 |

See the [row-level calculation](../results/external.csv) and [sensitivity summary](../results/external.json). The report is not bundled in the repository. No measurements were used to tune or validate the storage search.

A separate field report found startup excursions up to 20 °F above the setting on one design during some draws. That is about 11.1 K of **temperature difference**. This is why the reader reports high-side excursions and refuses automatic replay when one exceeds the comparison band. [Schoenbauer et al., Simple Retrofit High-Efficiency Natural Gas Water Heater Field Test, p. 37](https://www.mncee.org/sites/default/files/report-files/Simple-Retrofit-High-Eficiency-Natural-Gas-Water-Heater-Field-Test-Final-Report.pdf#page=37)

A PG&E laboratory report notes response-time limitations in its supplementary tankless tests. Our probe sensitivity experiment is illustrative and uses assumed time constants. [Laboratory Testing of Residential Gas Water Heaters, 2008, additional testing and facility improvements](https://www.2hsc.com/phoenix_solar/pdf/PGEWaterHeaterReport.pdf#page=26)

## Safety

Scalding can cause severe harm, particularly for vulnerable bathers. UK HSE guidance is written for care settings. Its limits must not be transferred into a universal household recipe. [HSE scalding and burning](https://www.hse.gov.uk/healthservices/scalding-burning.htm)

Water age, stagnation and temperature management require professional assessment in potable storage and return systems. U.S. CDC guidance provides public-health background. This study does not prescribe a storage temperature, heater setpoint or disinfection regime. [CDC potable-water systems module](https://www.cdc.gov/control-legionella/php/toolkit/potable-water-systems-module.html)

## Format

The original inspiration was a two-part open numerical investigation of an everyday problem. We borrowed the publishing approach and wrote the water models, figures and animations for this question. [Poseidon’s Kiss](https://github.com/noclipepe/poseidons-kiss)
