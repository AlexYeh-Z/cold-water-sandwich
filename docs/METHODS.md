# Methods and falsifiable predictions

[Paper](../README.md) · [Inputs and outputs](DATA.md) · [Measurement protocol](PROTOCOL.md) · [Evidence](SOURCES.md)

This is a numerical exploration. Part I fixes the source dynamics and asks what reaches a fixture. Part II fixes the arriving temperature and asks what a downstream storage model could do. The two calculations are joined by one-way replay, so the store cannot change the heater’s operation.

## Definitions

Times are seconds, fixture flow $Q$ is in L/min, $q=Q/60$ is in L/s, and water has constant volumetric heat capacity $c=4.186$ kJ/(L·K). We ignore density changes. $T_s$ is the steady **measured delivery temperature** for a trace, or 40 °C for synthetic source examples. Define

$$
d(t)=T_s-T(t),\quad L=2\ \mathrm{K},\quad e(t)=\max(0,d(t)-L).
$$

A cold episode is a connected interval with $d>L$. For measured data we merge intervals touching at a single threshold point. The reader tracks $d<-L$ separately. All mathematical buffer inputs are nonnegative deficits. Nothing in these equations limits the actual hot temperature.

| Symbol | Quantity |
| --- | --- |
| $p$ | Closed-tap time before a restart |
| $a$ | First downward crossing of $T_s-L$ after flow starts |
| $b$ | Final upward crossing in the observed record |
| $w_c$ | Sum of cold interval lengths, potentially less than $b-a$ |
| $D$ | Peak temperature drop |
| $J=\int e(t)\,dt$ | Excess in K·s, insensitive to flow |
| $E=c\int q(t)e(t)\,dt$ | Thermal shortfall below the comparison line in kJ |
| $V_c=\int_{d>L}q(t)\,dt$ | Volume during cold episodes |
| $V_b=\int_0^b q(t)\,dt$ | Volume through the last cold crossing, zero if there is no dip |

A peak measures a different failure from duration or integral. A sharp edge can fail the peak criterion with a small $J$. A very long shallow drop can have a small peak and large $J$. None measures human discomfort directly. Absolute temperature, rate of change and hot overshoot matter in practice.

## Water during an interruption

Let $Q_p$ be a stable flow that the fixture would maintain while the user steps clear for a brief pause. The continuous case uses $V_p=Q_p p/60$ during the interruption. The restart case charges either $V_c$ or $V_b$ to water outside useful washing. The two signed differences are

$$
\Delta_c=V_c-V_p,\qquad \Delta_b=V_b-V_p.
$$

If both are positive the continuous option uses less in both scenarios. If both are negative the shutoff uses less. Mixed signs or a single tied endpoint require more information. Two zeros are a tie. For a single square dip and equal flows the two break-even times reduce to $w_c$ and $a+w_c$.

This accounting assumes equal useful washing volume, stable continuous delivery and full avoidance of the relevant water. It gives no credit for reuse and does not include any extra warming delay after the final crossing. A person who runs the shower longer for other reasons, collects the water, or cannot use the warm lead will get different savings. The pause sweep is a **conditional comparison** using fixed restart traces. It does not impose a causal relationship between pause length and cold duration.

For the sensitivity sweep, shrink the cold interval using $L+0.5$ K for $V_c^-$ and expand it using $L-0.5$ K for $V_b^+$. The lower and upper endpoints of the combined water comparison are

$$
0.95V_c^- - 1.05Q_p(p+1)/60,\qquad
1.05V_b^+ - 0.95Q_p\max(p-1,0)/60.
$$

This allows independent flow scale errors of ±5% and a pause error of ±1 s. It is a deterministic stress test. The same meter may have correlated errors. Cutoff shifts, calibration drift, sensor dynamics, repeatability and sampling gaps are distinct uncertainties. Only the first is included here. Verify that all relevant cold water has been observed before applying this comparison. [Implementation](../src/physics.js) · [Sensitivity sweep](../study/observe.js)

### Two-flow diagnostic

For an event measured at $Q_A,t_A$, two simple predictions for run B are $t_A$ and $t_A Q_A/Q_B$. Use onset and duration in **separate** tests. Each measured time has half-width 1 s and each flow has relative half-width 3% in the tool. To predict the range under constant volume, multiply the time endpoints by the nominal flow ratio and the factors $0.97/1.03$ and $1.03/0.97$ respectively. Intersect each predicted interval with the measured B interval. Both, one or neither may fit.

A fixed-volume fit only suggests transport under unchanged plumbing and mixing. With recirculation, the supply carries the fixture draw **plus** the return flow. With cold admixture, only part of the mixed draw traverses the hot pipe. Actuation, changing loads and sensor response can shift the apparent crossings. No fit determines pipe volume or ignition time on its own.

## Warm-start source

The model follows one water-side heat capacity, a lossless supply line and optionally a dedicated return line. A single-node energy balance is a useful reduced-order approximation for this question. A 2008 NREL study reported fitted values of 9.5 kJ/K and 13 W/K for one tested unit. We use these only to set a scale. [Burch et al., Eq. 1 and Table 5](https://www.nrel.gov/docs/fy08osti/42917.pdf)

With node temperature $T$, cold inlet $T_c$, return $T_r$, ambient $T_a$, return rate $r$ in L/s, capacitance $C$, loss coefficient $U$ and net water-side heat $P$,

$$
C\,\dot T=P+cq(T_c-T)+cr(T_r-T)+U(T_a-T).
$$

All water and the node start at $T_s$. The tap draws $q$ continuously from time zero. The supply carries $q+r$ and the return carries $r$. The modeled supply terminates at the fixture branch. Supply and return volumes are $V_s,V_r$. Without pipe losses,

$$
\tau_s=\frac{V_s}{q+r},\qquad \tau_{loop}=\tau_s+\frac{V_r}{r}\quad(r>0).
$$

The fixture sees the earlier source outlet delayed by $\tau_s$. The returning water sees the same outlet delayed by $\tau_{loop}$. Before those delays expire, the corresponding temperature is $T_s$. The model omits any terminal branch beyond the return takeoff.

### Effective heat gap and recovery

Define $P_0=cq(T_s-T_c)+U(T_s-T_a)$. Before a prescribed effective heat gap $g$ ends, $P=0$. After it ends,

$$
P=\operatorname{clip}_{[0,P_{\max}]}\!\left(P_0+G(T_s-T)+\eta\,cr(T_s-T_r)\right).
$$

$G$ models additional feedback. With $\eta=1$ the controller compensates the colder return to the extent allowed by the cap. With $\eta=0$ it ignores that temperature. The gap stands for missing useful heat. It does not separate flow detection, ignition, internal switching and actual thermal response.

At each step, choose power from the start state and the delayed interval-mean return. The midpoint decides which side of the heat gap applies. With $K=c(q+r)+U$, $T_*=(P+cqT_c+crT_r+UT_a)/K$, and $\alpha=1-\exp(-K\,dt/C)$,

$$
T_{i+1}=T_i+\alpha(T_*-T_i),\qquad
\bar T_i=T_*+(T_i-T_*)\frac{\alpha C}{K\,dt}.
$$

Each pipe time is rounded separately to the nearest step, with at least one step around a positive return loop. The source peak and crossings use interval means. A node-plus-transit balance checks the time integral of net power relative to steady, minus delivered and stored energy changes. Pipe inventory includes water still travelling at the end of the record. [Source solver](../src/source.js)

### Factorial design

| Input | Values |
| --- | --- |
| Inlet temperature | 8, 16, 24 °C |
| Effective capacitance | 4, 9.5, 14 kJ/K |
| Additional gain | 0, 0.6 kW/K |
| Gap | 2, 5, 10, 16 s |
| Each line volume | 0.5, 2, 5 L |
| Net fixture draw | 5, 7.5, 10 L/min |
| Fixed | $T_s=40$ °C, $T_a=20$ °C, $U=0.013$ kW/K, $P_{\max}=25$ kW, $dt=0.05$ s, 300 s horizon |

The first five factors give 216 families. The baseline has 648 runs without return. All have sufficient modeled steady power. The additional loop experiment uses only the middle draw with two return rates (3 and 6 L/min) and two compensation choices (0 and 1), giving 864 more runs. A separate 648-run counterfactual sets the heat gap to 0.75 s. Original family IDs remain paired even where this creates identical inputs. Counts weight grid points equally.

A post-hoc reversal example pairs 5 L/min and a 10 s gap with 10 L/min and a 2 s gap, holding the other four family inputs fixed. The model makes no prediction about whether an actual heater changes its gap this way. [Design and contrasts](../study/household.js)

At time steps 0.1 and 0.025 s, baseline episode counts did not change. Maximum deviations from 0.05 s were 0.059 and 0.030 K in peak and 0.10 and 0.05 s in total cold time. Extending all 864 loop traces from 300 to 1,200 s changed no episode counts or widths. The latest last crossing in that grid was 192.75 s.

### Two ways to miss an event

A retrospective timer check searches for a warm run of a specified length **before a later dip**. It runs once from opening and again requiring that some cold water has already passed. There is no readiness output.

The probe model begins at steady temperature and applies the first-order response $z_{i+1}=d_i+(z_i-d_i)\exp(-dt/\tau)$, where $\tau$ is the time constant. Zero lag uses the current input. We sample the ends of the filtered intervals at nominal quarter-period offsets, rounded to the simulation grid. Four offsets of one trace do not constitute four independent draws. This test omits noise and sensor placement bias. [Results](../results/observation.json)

## Three volume limits

Let one rectangular deficit have depth $D>L$, duration $w$, and incoming volume $V=qw$. Assume constant flow, no losses or added heat, water initially at steady temperature and no water hotter than steady. A pulse already within the band needs no treatment. Each volume below is an **effective** volume.

**Energy.** The pulse contributes $cVD$ kJ of deficit. At most $cVL$ may leave during the pulse. A device must supply or hold $cV(D-L)$ kJ. If this debt is later discharged into steady flow at deficit at most $L$ with no other energy input, the minimum clearing time is $w(D-L)/L$. If the draw ends early, the energy can remain in storage.

### Selective exchange

Every litre of warm water exchanged for incoming cool water can remove at most $cD$ kJ of deficit from this pulse. Thus

$$
B_{\mathrm{exchange}}\ge V(1-L/D).
$$

Exchange a constant fraction $1-L/D$ during the pulse and keep the incoming water separate. With perfect information and instant actuation this attains the bound. Recharging at a fraction $L/D$ attains the clearing time above. A warmer reserve, heat input or a material with different heat capacity changes the bound.

### Completely mixed storage

For effective volume $B$, mixed deficit $y$ and inlet $d$, the balance is $B\dot y=q(d-y)$. Starting at zero deficit, the peak at the end of the pulse is $D(1-\exp(-V/B))$. The smallest volume obeying the criterion is

$$
B_{\mathrm{mix}}=-\frac{V}{\ln(1-L/D)}.
$$

The solution assumes an ideally mixed compartment with all flow passing through it. A real vessel may be closer to displacement, or have short-circuit paths.

### Fixed delays

Here the outlet is a fixed, nonnegative, unit-weight combination of delayed inlet signals. Let $X\ge0$ be transit delay expressed in **litres of total throughflow**. The mean $\mathbb E X$ is the participating volume in a lossless, constant-flow, fully accessible system. For parallel plug paths, each flow fraction $p_i$ and shift $x_i$ contributes $p_ix_i$ litres. This is the residence-time distribution description. [Fogler, chapter 16](https://www.umich.edu/~elements/5e/16chap/Fogler_Web_Ch16.pdf)

Set $f=L/D$ and $n=\lceil D/L\rceil-1$. At any time, the drop divided by $D$ is the probability mass in a sliding half-open interval of width $V$. Therefore every such interval must have mass at most $f$. Cover $[0,kV)$ with $k$ adjacent intervals. For positive integers $k$,

$$
\Pr(X\ge kV)\ge \max(0,1-kf).
$$

Since $X\ge V\lfloor X/V\rfloor$, summing these tail probabilities yields

$$
\mathbb E X\ \ge\ V\sum_{k=1}^{n}(1-kf)
=V\left(n-f\,n(n+1)/2\right).
$$

The bound is attained by fractions $f$ at $0,V,\ldots,(n-1)V$ and remaining mass $1-nf$ at $nV$. The half-open endpoint convention prevents double counting when copies just touch. The proof covers a fixed causal positive delay response. Adaptive exchange, nonlinear switching, outside heat and masses that change with flow fall outside it.

The same construction for the largest specified $V$ covers all smaller pulse volumes at the same or smaller depth if volume shifts and weights stay fixed. Necessity follows from the largest pulse itself. This robustness vanishes if hydraulic splits change. For 10 °C over 18 s at 8 L/min and $L=2$, the five equal shifts are 0, 2.4, 4.8, 7.2 and 9.6 L. At 8.1 L/min each copy starts 17.778 s apart, so four overlaps sum to 0.889 s. [Constructive checks](../study/limits.js) · [Exact pulse solver](../src/delay.js)

The screen uses equal-weight evenly spaced paths, a narrower family than the proof. Given nominal volume $B$, usable fraction $u$ and $m$ paths, the time spacing is $2Bu/[q(m-1)]$. Initial deficit persists along each path until the leading edge of the new flow arrives. An event sweep integrates the piecewise-linear sum between sorted slope changes and jumps. It merges coincident knots within $10^{-9}$ s and follows every path to its end.

## Dynamic storage implementation

All dynamic comparators see identical interval-mean inputs. For synthetic pulses these are midpoint samples of the analytic shape. A finite pulse has either vertical edges or two linear ramps, each of width `edge × duration`. A cosine stress test replaces a linear ramp value $z$ with $(1-\cos(\pi z))/2$. Between repeated pulses the inlet is steady and water **keeps flowing**. The main screen starts at the first pulse, with no artificial warm lead. The illustrative plot instead begins 15 s before the pulse.

### Exchange and recharge

The selective store has total effective volume $B$. The warm region has volume $H$ and mean deficit $h$. The other region has volume $B-H$ and mean deficit $k$. Both regions are internally mixed. Initially $H=B$ and $h$ equals the assigned initial deficit. Let $x$ be actual incoming deficit, $v=q\,dt$ the current draw volume, $m$ the maximum exchange fraction and $g$ the target drop. This $g$ is a local controller target, separate from the source heat gap.

The sensed deficit $s$ is the nonnegative part of a delayed input minus an under-reading bias. Lag rounds to the nearest time step. Missing earlier readings are zero. These are idealized state estimates.

- When $s>g$, $h<s$ and warm water remains, exchange $a=\min(H,mv,v(s-g)/(s-h))$. The outlet is $x+(a/v)(h-x)$. Move $a$ litres of the actual inlet to the cool region, updating its mean by volume. The warm region shrinks by $a$.
- When the sensed deficit returns to zero, cool water remains and $k>s$, recharge with $a=\min(B-H,mv,v(g-s)/(k-s))$. The outlet is $x+(a/v)(k-x)$. Move $a$ litres of actual inlet to the warm region. Delayed readings can cause an incorrect transfer.
- Otherwise the outlet equals $x$. Explicitly disabling exchange passes the inlet through.

After a transfer, exchange a small equal volume between regions. With entrainment parameter $\epsilon$, set $a_e=\min(\epsilon a,H(B-H)/B)$ using post-transfer volumes. Add $a_e(k-h)$ litre-kelvins to the warm region and subtract it from the other. The cap prevents inversion by entrainment alone. No net water is added.

This description assumes a controllable moving separation, exact internal knowledge, instantaneous fractional blending after lag, and no parasitic heat transfer. It specifies a thermodynamic experiment. It supplies neither a valve layout nor appliance controls.

### Mixed section and numerical accounting

A hybrid with nominal volume $B_n$ and nominal final chamber $W_n$ uses selective volume $u(B_n-W_n)$ followed by mixed volume $W=uW_n$. A pure mixed store has $W=uB_n$. For a constant step inlet $x$, start state $y_0$ and end state $y_1$,

$$
y_1=x+(y_0-x)\exp(-v/W),\quad
\bar y=x-(y_1-y_0)W/v.
$$

Use the larger endpoint for the peak and the exact interval mean for energy. For a 2 K crossing within a mixed step, split the interval at $t_*=-W\ln((L-x)/(y_0-x))/q$ and integrate the above-threshold part analytically. Pure selective and direct intervals have constant outlet. Illustrative curves use interval means, so a plotted peak can differ slightly from a tabulated endpoint.

After the last input, dynamic trials continue with steady flow through delayed actions and recovery as needed. The pure mixed screen adds the remaining above-threshold tail analytically. For last deficit $z>L$, its duration is $W\ln(z/L)/q$ and excess is $W(z-L)/q$ minus $L$ times this duration. A remaining subthreshold tail is allowed to stay in inventory. A fixed plot horizon should never be used to infer complete recharge.

The energy closure residual is $c(\sum x_i v_i-\sum \bar y_i v_i-\Delta I)$ with inventory $I=Wy+Hh+(B-H)k$. Some forms stop at different physical times, so `storedKJ` is for checking closure at a solver endpoint. It is not a measure of savings or a fair cross-model endpoint comparison. Verified summary rows require absolute residual below $10^{-6}$ kJ. [Implementation](../src/physics.js) · [Screen helpers](../study/util.js)

## Search and held-out evaluation

The sampler uses a 32-bit xorshift generator with shifts 13, 17 and 5. Training seed 374921 gives 432 pulses. Test seed 807139 gives 2,048. Odd IDs are short, even IDs are long. Ranges are deliberate challenges, with no fitted household prevalence.

| Quantity | Synthetic input distribution |
| --- | --- |
| Flow | Uniform 5–11 L/min |
| Width | Uniform 3–12 s or 15–36 s, rounded to 0.1 s |
| Peak input drop | Uniform 4–15 K |
| Each ramp | 25% of pulses have no ramp, otherwise uniform 5–35% of total width |
| Initial deficit | Uniform 0–1 K |
| Delay | Uniform 0.1–0.6 s, rounded to 0.1 s |
| Maximum exchange fraction | Uniform 0.90–0.98 |
| Usable fraction | Uniform 0.75–0.95 |
| Sensor under-reading | Uniform 0–0.5 K |
| Entrainment | Uniform 0–0.15 of each transfer |

Inputs are independently sampled conditional on the duration group. Reusing the same draw and state across models makes comparisons paired. Only relevant parameters enter each comparator. Both dynamic and passive models see the same initial deficit and usable fraction.

| Family | Candidates |
| --- | --- |
| Hybrid | 8 sizes × 8 final volumes × 6 targets = 384 |
| Mixed | 14 sizes |
| Fixed delays | 14 sizes × 15 path counts = 210 |
| Selective | 8 sizes × 6 targets = 48 |

- Core sizes in litres are 3, 4, 5, 6, 7, 8, 10 and 12. The larger grid adds 16, 20, 24, 32, 40 and 48.
- Nominal final volumes are 0.15, 0.25, 0.4, 0.6, 0.8, 1, 1.5 and 2 L. Targets are 0.8 to 1.8 K in 0.2 K steps.
- Path counts are 2 through 10 and 12, 16, 24, 32, 48, 64.

Training uses 0.1 s steps. The primary criterion is peak drop at most 2 K, with $10^{-8}$ K floating-point tolerance. The other binary score is **less than** one second beyond 2 K with a $10^{-8}$ s tie tolerance. Screening ranks only the primary criterion. Within each family, choose the smallest nominal volume covering at least 90% of training pulses. Within size, prefer higher coverage and then smaller mean $J$. Remaining ties prefer smaller trim, target and number of paths. If no size qualifies, report the highest-coverage fallback explicitly. Compare selective and fixed-delay alternatives selected again at the hybrid’s volume using only the training set. This procedure is specified in code and was not externally preregistered.

The test uses 0.05 s steps. Rates in the paper are raw counts divided by the synthetic denominator. Quantiles interpolate between adjacent sorted observations at index $(n-1)p$. A paired bootstrap with 2,000 resamples and seed 92127 resamples differences within the short and long groups, preserving their counts. Report the 2.5th and 97.5th percentiles. It measures sampling variation under this synthetic generator only. It excludes model error, training-search uncertainty, device variation outside the sampler and prevalence in real homes. [Search and stress code](../study/buffers.js)

### Checks beyond the screen

- **Time step.** At 0.1 and 0.025 s the selected hybrid’s strict classifications were unchanged. Maximum peak differences from 0.05 s were 0.0575 and 0.0056 K respectively. The finer run tests discretization, not physical model validity.
- **Curve shape.** Cosine ramps changed 11 classifications, with one net additional pass. Exact passive sweeps support linear ramps and steps only, so they are absent from cosine and time-step tests.
- **Criterion.** The 1 and 3 K columns reclassify existing peak outputs. No retuning is done.
- **Failure conditions.** One factor at a time changes to 1.2 s lag, 4 K initial deficit, 50% usable volume, two dips with 10 or 120 s steady flow, 20 K steps, or a 50 s duration. With two dips the maximum over the whole pair counts once per ID. The largest individual hybrid $J$ is selected programmatically for the failure figure. This is a post-hoc illustration.
- **Different input generator.** Every baseline source trace feeds each selected dynamic model at the same net fixture flow. Return trials feed direct, equal-volume mixed and hybrid comparators. Representative initial deficit is 0.5 K, usable fraction 0.85, lag 0.3 s, maximum exchange 0.95, under-reading 0.25 K and entrainment 0.075. This artificial store is downstream of the return takeoff. Passive linear pulse sweeps are omitted here. No pressure, flow or temperature feedback to the source is included.
- **Second implementation.** The Python check recomputes source peaks from the two intervals on either side of heating resumption. It sums delayed profiles directly at individual knots and uses extensive litre-kelvin state variables to derive hybrid delivery by energy conservation. It shares assumptions with the main code and is an internal implementation check. [Review script](../audit/review.py)

A result useful for product design still needs instrumental validation. The [protocol](PROTOCOL.md) specifies measurements that could falsify the most important assumptions.
