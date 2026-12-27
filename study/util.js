'use strict';
// Study helpers. Random cases are synthetic.
const S = require('../src/physics.js');
const fs = require('node:fs');
const path = require('node:path');
const folder = path.resolve(process.env.STUDY_ROOT || path.join(__dirname, '..'), 'results');
fs.mkdirSync(folder,{recursive:true});
const save = (name, body) => fs.writeFileSync(path.join(folder, name), body);
const fmt = x => typeof x === 'number' ? +x.toFixed(6) : x;
function json(name, data) {
  save(name,JSON.stringify(data, (key,x) => /residual/i.test(key) && typeof x==='number' ?
    +x.toPrecision(3) : fmt(x), 2)+'\n');
}
function csv(name, rows, exact=false) {
  const keys = Object.keys(rows[0]);
  const str = x => /["\r\n,]/.test(String(x)) ? '"' + String(x).replaceAll('"','""') + '"' : x;
  const value=(key,x)=>exact ? x : /residual/i.test(key)&&typeof x==='number' ? +x.toPrecision(3) : fmt(x);
  save(name, [keys.join(','), ...rows.map(row => keys.map(k => str(value(k,row[k] ?? ''))).join(','))].join('\n') + '\n');
}
function rng(seed) {
  let state = seed >>> 0;
  return function () {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
function cases(seed, n) {
  const rand = rng(seed);
  const uni = (lo, hi) => lo + (hi - lo) * rand();
  const grid = (lo, hi) => Math.round(10 * uni(lo, hi)) / 10;
  return Array.from({ length:n }, (_, i) => ({
    id:i + 1, group: i % 2 ? 'long' : 'short',
    flow:uni(5,11), duration:i % 2 ? grid(15,36) : grid(3,12), drop:uni(4,15),
    edge:rand() < 0.25 ? 0 : uni(0.05,0.35), shape:'linear',
    initial:uni(0,1), delay:grid(0.1,0.6), maxShare:uni(0.90,0.98), usable:uni(0.75,0.95),
    underRead:uni(0,0.5), entrainment:uni(0,0.15)
  }));
}
const base = {kind:'direct', size:0, target:1.5};
const mixed = size => ({kind:'mixed', size, target:1.5});
const select = (size, target) => ({kind:'selective', size, target});
const label = x => x.kind === 'direct' ? 'direct' : x.kind === 'mixed' ? 'mixed-' + x.size :
  x.kind==='passive' ? 'passive-'+x.size+'-'+x.channels :
  x.kind + '-' + x.size + '-' + x.target + (x.kind === 'hybrid' ? '-' + x.trim : '');
const sorted = a => a.slice().sort((x,y) => x - y);
const quantile = (a,p) => {
  const b = sorted(a), k=(b.length - 1) * p, j=Math.floor(k);
  return b[j] + (b[Math.ceil(k)] - b[j]) * (k - j);
};
const average = a => a.reduce((x,y) => x + y, 0) / a.length;
const value = (a,k) => a.map(x => x[k]);
function summarize(rows) {
  if (!rows.length || rows.some(({peak, timeOutside, exceed, residualKJ})=>
    ![peak,timeOutside,exceed,residualKJ].every(Number.isFinite) || Math.abs(residualKJ)>1e-6)) {
    throw Error('Nonfinite result, missing runs, or energy residual above 1e-6 kJ');
  }
  const outside = value(rows, 'timeOutside'), peaks = value(rows, 'peak');
  return { n:rows.length, pass:outside.filter(t => t < 1 - 1e-8).length,
    strict:peaks.filter(x => x <= 2 + 1e-8).length,
    peak50:quantile(peaks,0.5), peak95:quantile(peaks,0.95),
    sec50:quantile(outside,0.5), sec95:quantile(outside,0.95),
    meanExcess:average(value(rows,'exceed')), maxResidual:Math.max(...rows.map(x=>Math.abs(x.residualKJ))) };
}
function evalSet(samples, variants, dt = 0.1) {
  const sets = variants.map(() => []);
  for (const p of samples) {
    // A fully mixed store's return to within 2 K has a known exponential tail.
    // Simulate the input once, then calculate that tail analytically.
    const raw = S.scenario({ ...p, dt, tail:Math.max(0.1,p.delay) });
    for (let j = 0; j < variants.length; j++) {
      const o = variants[j], result = S.run(raw, { ...p, ...o, extend:o.kind==='hybrid' || o.kind==='selective' });
      if (o.kind === 'mixed') {
        const V = o.size * p.usable, delta = p.initial + result.storedKJ / (S.CP * V);
        if (delta > 2) {
          const tau = V * 60 / p.flow, extra = tau * Math.log(delta / 2);
          result.timeOutside += extra;
          result.exceed += tau * (delta - 2) - 2 * extra;
        }
      }
      // The endpoint used for energy closure can differ between designs.
      // Store residual energy (if any) is never counted as energy saved.
      sets[j].push({id:p.id, group:p.group, variant:label(o), peak:result.peak,
        timeOutside:result.timeOutside, exceed:result.exceed, used:result.used,
        storedKJ:result.storedKJ, residualKJ:result.residualKJ});
    }
  }
  return sets;
}
function compare(ref, trial) {
  if (ref.length !== trial.length || ref.some((r,i) => r.id !== trial[i].id)) throw new Error('Pairs invalid');
  const dif = trial.map((t,i) => t.exceed - ref[i].exceed);
  const rand = rng(92127), boot=[];
  const a = [ref.filter(x=>x.group==='short').length,ref.filter(x=>x.group==='long').length];
  const groups = ['short','long'].map(g=>dif.filter((_,i)=>ref[i].group===g));
  for (let b=0;b<2000;b++) {
    let sum=0;
    for (let k=0;k<2;k++) for(let j=0;j<a[k];j++) sum+=groups[k][Math.floor(rand()*a[k])];
    boot.push(sum / ref.length);
  }
  return { vs:ref[0].variant, meanDelta:average(dif), low:quantile(boot,0.025), high:quantile(boot,0.975),
    better:dif.filter(x=>x < -1e-6).length, worse:dif.filter(x=>x > 1e-6).length,
    worsePeak:trial.filter((t,i)=>t.peak>ref[i].peak+1e-6).length,
    onlyTrial:trial.filter((t,i)=>t.peak<=2+1e-8 && ref[i].peak>2+1e-8).length,
    onlyReference:trial.filter((t,i)=>t.peak>2+1e-8 && ref[i].peak<=2+1e-8).length,
    longer:trial.filter((t,i)=>t.timeOutside > ref[i].timeOutside + 1e-6).length };
}
module.exports={rng,cases,evalSet,mixed,base,select,compare,quantile,average,summarize,label,save,fmt,csv,json};
