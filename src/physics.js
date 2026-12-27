/*
 * Water service at a single observation point. Temperatures are deficits
 * below an established steady value. No hardware or control interface.
 * Works in Node and in a standalone offline page.
 */
(function (root) {
  'use strict';
  const CP = 4.186; // kJ/(L K), water density approximated as 1 kg/L
  // Frozen numerical example. Checked against the training-only selection.
  const demoDevice = Object.freeze({size:6,trim:.8,target:1.8,initial:.5,delay:.3,
    usable:.85,maxShare:.95,underRead:.25,entrainment:.075});
  const EPS = 1e-9;
  function check(name, x, lo, hi) {
    if (!Number.isFinite(x) || x < lo || x > hi) {
      throw new RangeError(name + ' outside [' + lo + ', ' + hi + ']');
    }
    return x;
  }
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const liters = (flow, seconds) => flow * seconds / 60;

  // Volumes at the observation point, not necessarily the boiler flow.
  function account({ flow, start, duration, pause, keepFlow = flow }) {
    check('Draw', flow, 0.1, 60);
    check('Onset', start, 0, 3600);
    check('Duration', duration, 0, 3600);
    check('Pause', pause, 0, 3600);
    check('Uninterrupted flow', keepFlow, 0.1, 60);
    const first = liters(flow, start), cold = liters(flow, duration);
    return { first, cold, through: duration>0 ? first+cold : 0, end: start + duration,
      keep: liters(keepFlow, pause), breakEven: cold * 60 / keepFlow,
      difference: cold - liters(keepFlow, pause) };
  }

  // Endpoints are two specified avoidance policies, not absolute bounds on user behaviour.
  // This compares litres outside actual showering at equal useful shower volume.
  function comparePause({pause,keepFlow,coldLiters,untilLiters}) {
    check('Pause',pause,0,3600);
    check('Steady fixture flow',keepFlow,0.1,60);
    check('Cold water volume',coldLiters,0,7200.000001);
    check('Wait-through volume',untilLiters,Math.max(0,coldLiters-1e-7),7200.000001);
    const maintain=liters(keepFlow,pause);
    const deltaLow=coldLiters-maintain, deltaHigh=untilLiters-maintain;
    const choice=deltaLow>EPS ? 'keep' : deltaHigh < -EPS ? 'stop' :
      Math.abs(deltaLow)<EPS && Math.abs(deltaHigh)<EPS ? 'tie' : 'depends';
    return {maintain,deltaLow,deltaHigh,choice,shortBreak:60*coldLiters/keepFlow,
      longBreak:60*untilLiters/keepFlow};
  }

  // Endpoint perturbations. The two avoidance policies can also be compared
  // under independent errors in the two flow readings and in the pause.
  function uncertainty({pause,keepFlow,lowCold,highThrough,flowError=.05,timeError=1}) {
    check('Flow error',flowError,0,.5);
    check('Pause error',timeError,0,60);
    comparePause({pause,keepFlow,coldLiters:lowCold,untilLiters:highThrough});
    const low=lowCold*(1-flowError)-liters(keepFlow*(1+flowError),pause+timeError);
    const high=highThrough*(1+flowError)-liters(keepFlow*(1-flowError),Math.max(0,pause-timeError));
    return {low,high,choice:low>EPS?'keep':high< -EPS?'stop':'uncertain',flowError,timeError};
  }

  // Test duration scaling with *measured* flows at the same mix ratio.
  // Intervals are bounded errors, not confidence intervals.
  function scaling(q1, t1, q2, t2 = null, timeErr = 1, fracErr = 0.03) {
    check('Flow A', q1, 0.1, 60);
    check('Flow B', q2, 0.1, 60);
    check('Time A', t1, 0, 3600);
    check('Timing error', timeErr, 0, 100);
    check('Flow error', fracErr, 0, 0.5);
    const r = q1 / q2, f = (1 + fracErr) / (1 - fracErr);
    const time = [Math.max(0, t1 - timeErr), t1 + timeErr];
    const volume = [time[0] * r / f, time[1] * r * f];
    const overlap = (a, b) => a[0] <= b[1] + EPS && b[0] <= a[1] + EPS;
    const a = { time, volume, t: t1, v: t1 * r, distinguishable:
      !overlap([time[0] - timeErr, time[1] + timeErr], [volume[0] - timeErr, volume[1] + timeErr]),
      result: 'pending' };
    if (t2 === null || t2 === undefined) return a;
    check('Time B', t2, 0, 3600);
    const measured = [Math.max(0, t2 - timeErr), t2 + timeErr];
    const fitT = overlap(measured, time), fitV = overlap(measured, volume);
    a.result = fitT ? (fitV ? 'both' : 'time') : (fitV ? 'volume' : 'neither');
    a.measured = measured;
    return a;
  }

  // A constant-depth cold pulse. Perfect mixing and pure displacement have
  // different bounds. Neither predicts an actual commercial tank's behavior.
  function bounds({ flow, duration, drop, limit = 2 }) {
    check('Flow', flow, 0.1, 60);
    check('Duration', duration, 0, 3600);
    check('Drop', drop, 0, 90);
    check('Threshold', limit, 0.01, 60);
    const v = liters(flow, duration);
    const short = Math.max(0, drop - limit);
    return {
      energy: CP * v * drop, useful: CP * v * short,
      power: CP * flow / 60 * short,
      ideal: drop > limit ? v * short / drop : 0,
      mixed: drop > limit ? -v / Math.log1p(-limit / drop) : 0,
      recovery: duration * short / limit
    };
  }

  // Create a trace of pre-treatment deficits at constant flow. A trapezoid
  // has symmetric ramps of 'edge' times the total pulse duration on each side.
  // A gap is flowing, steady water between two dips. It is not a shutoff.
  function scenario({ flow, start = 0, duration, drop, edge = 0,
                      repeats = 1, gap = 0, tail = 0, dt = 0.1, shape = 'linear' }) {
    check('Flow', flow, 0.1, 60);
    check('Onset', start, 0, 600);
    check('Duration', duration, 0.01, 600);
    check('Drop', drop, 0, 90);
    check('Ramp fraction', edge, 0, 0.5);
    check('Count', repeats, 1, 20);
    check('Interval', gap, 0, 1800);
    check('Tail', tail, 0, 3600);
    check('Time step', dt, 0.001, 10);
    if (!Number.isInteger(repeats) || !['linear','cosine'].includes(shape)) throw new RangeError('Invalid pulse parameters');
    const end = start + duration * repeats + gap * (repeats - 1);
    const n = Math.ceil((end + tail) / dt - EPS);
    if (n > 2e6) throw new RangeError('Too many steps');
    const deficits = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * dt - start;
      if (u < -EPS || u >= end - start - EPS) continue;
      const j = Math.floor((u + EPS) / (duration + gap));
      const s = (u - j * (duration + gap)) / duration;
      if (s >= 1 - EPS) continue;
      let scale = edge ? clamp(Math.min(s, 1 - s) / edge, 0, 1) : 1;
      if (shape === 'cosine') scale = (1 - Math.cos(Math.PI * scale)) / 2;
      deficits[i] = drop * scale;
    }
    return { flow, dt, deficits, end };
  }

  // Payload and water are conserved in both storage models.
  // For 'selective', hot volume H and cool volume V-H are each mixed
  // internally. The layers exchange equal volumes with the delivery stream.
  function run(input, options = {}, trace = false) {
    const { flow, dt, deficits: d } = input;
    const { kind = 'direct', size = 0, limit = 2, target = Math.min(1.5, limit),
      delay = 0, initial = 0, maxShare = 1, usable = 1, trim = 0,
      underRead = 0, entrainment = 0 } = options;
    if (!['direct', 'mixed', 'selective', 'hybrid'].includes(kind)) throw new RangeError('Unknown design');
    check('Flow', flow, 0.1, 60);
    check('Time step', dt, 0.001, 10);
    check('Capacity', size, 0, 1000);
    check('Threshold', limit, 0.01, 60);
    check('Target drop', target, 0.001, limit);
    check('Latency', delay, 0, 60);
    check('Initial deficit', initial, 0, 90);
    check('Max exchange', maxShare, 0, 1);
    check('Useful fraction', usable, 0, 1);
    check('Mixing volume', trim, 0, size);
    check('Under-read', underRead, 0, 5);
    check('Entrainment', entrainment, 0, 1);
    const W = (kind === 'mixed' ? size : kind === 'hybrid' ? trim : 0) * usable;
    const V = (kind === 'selective' ? size : kind === 'hybrid' ? size - trim : 0) * usable;
    if (!d.length) throw new RangeError('Empty series');
    const lag = Math.round(delay / dt);
    const rates = input.rates;
    if (rates && rates.length !== d.length) throw new RangeError('Temperature and flow arrays differ in length');
    const unitVolume = liters(flow, dt);
    const fixedAlpha = W ? -Math.expm1(-unitVolume / W) : 0;
    const out = trace ? new Float64Array(d.length) : null;
    const level = trace ? new Float64Array(d.length) : null;
    let tank = initial, hot = V, hd = initial, cd = 0;
    let worst = 0, high = 0, exposure = 0, exceed = 0;
    let timeOutside = 0, current = 0, longest = 0, minHot = V;
    let totalIn = 0, totalOut = 0, last = null, first = null;
    // Follow even a sub-threshold recharge to capture delayed peaks.
    // Once recharge ends and the inlet is steady the mixing chamber
    // can only approach zero monotonically.
    const extend = options.extend && !trace;
    for (let i = 0; i < d.length || (extend && (i < d.length + lag ||
        (tank > limit + EPS && W > 0) || (V-hot > EPS && cd > 0 && maxShare > 0))); i++) {
      if (i >= d.length + 2000000) throw new RangeError('Recovery too long');
      const x = i < d.length ? d[i] : 0;
      const dv = rates && i < d.length ? liters(check('Sample flow',rates[i],0.1,60),dt) : unitVolume;
      const alpha = rates && W ? -Math.expm1(-dv / W) : fixedAlpha;
      if (!Number.isFinite(x) || x< -1e-8) throw new RangeError('A deficit must be finite and nonnegative');
      let y = x, peak = x;
      if (V > 0 && maxShare > 0) {
        const sensed = i < lag || i - lag >= d.length ? 0 : Math.max(0, d[i - lag] - underRead);
        const cool = V - hot;
        const oldHot = hot;
        if (sensed > target && hd < sensed && hot > EPS) {
          const transfer = Math.min(hot, dv * Math.min(maxShare, (sensed - target) / (sensed - hd)));
          cd = (cool * cd + transfer * x) / (cool + transfer);
          y = x + transfer / dv * (hd - x);
          hot -= transfer;
          minHot = Math.min(minHot, hot);
        } else if (sensed <= EPS && cool > EPS && cd > sensed) {
          // Recharge while qualified incoming water is available. A delayed
          // sensor can misclassify an incoming dip, also represented here.
          const transfer = Math.min(cool, dv * Math.min(maxShare, (target - sensed) / (cd - sensed)));
          hd = (hot * hd + transfer * x) / (hot + transfer);
          y = x + transfer / dv * (cd - x);
          hot += transfer;
        }
        // Exchange a small volume between layers after each transfer.
        // Cap exchange at complete equilibration and conserve enthalpy.
        if (entrainment && hot > EPS && V - hot > EPS) {
          const m = Math.min(entrainment * Math.abs(oldHot - hot), hot * (V-hot) / V);
          const heat = m * (cd - hd);
          hd += heat / hot;
          cd -= heat / (V - hot);
        }
        peak = y;
      }
      let left=0,right=dt,area;
      if (W > 0) {
        // Exact end state and exact interval-mean discharge for the
        // fully mixed compartment, placed after any selective storage.
        const inlet=y, start=tank;
        const change = alpha * (y - tank);
        y -= change * W / dv;
        peak = Math.max(tank, tank + change);
        tank += change;
        // The outlet is monotone during the step. Split an interval that
        // crosses the threshold instead of counting all or none of it.
        if (peak>limit+EPS && Math.min(start,tank)<limit) {
          const tau=W*dt/dv;
          const crossing=clamp(-tau*Math.log1p((limit-start)/(start-inlet)),0,dt);
          if (start<limit) {
            left=crossing;
            area=(inlet-limit)*(dt-left)-tau*(tank-limit);
          } else {
            right=crossing;
            area=(inlet-limit)*right+tau*(start-limit);
          }
        }
      }
      if (trace) { out[i] = y; level[i] = hot; }
      totalIn += x * dv;
      totalOut += y * dv;
      worst = Math.max(worst, peak);
      high = Math.max(high, -y);
      exposure += Math.max(y, 0) * dt;
      if (peak > limit + EPS) {
        exceed += Math.max(0,area ?? (y-limit)*dt);
        if(left>0)current=0;
        timeOutside += right-left; current += right-left;
        if (first === null) first = i * dt + left;
        last = i * dt + right;
        longest = Math.max(longest, current);
        if(right<dt)current=0;
      } else current = 0;
    }
    const stored = W * tank + hot * hd + (V - hot) * cd;
    return { peak: worst, rise: high, first, last, timeOutside, longest, exceed, exposure,
      used: V - minHot, remaining: hot, inKJ: CP * totalIn, outKJ: CP * totalOut,
      storedKJ: CP * (stored - (V + W) * initial),
      residualKJ: CP * (totalIn - totalOut - stored + (V + W) * initial), out, level };
  }

  const api = { CP, demoDevice, check, liters, account, comparePause, uncertainty, scaling, bounds, scenario, run };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Sandwich = api;
})(globalThis);
