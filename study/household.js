'use strict';
// Fixed *net* extraction, with a fully warm, initially stationary supply.
// Return flow is extra circulation. A warm return enters at the source only.
const S=require('../src/physics');
const Source=require('../src/source');
const {csv,json,quantile}=require('./util');

const fixed={steady:40,ambient:20,loss:.013,maxKW:25,seconds:300,dt:.05};
const draws=[5,7.5,10];
function families(){
  const all=[];
  for(const cold of [8,16,24])
  for(const capacity of [4,9.5,14])
  for(const gain of [0,.6])
  for(const delay of [2,5,10,16])
  for(const pipe of [.5,2,5]) all.push({family:all.length+1,cold,capacity,gain,delay,pipe});
  return all;
}
function draw(p,flow,returnFlow=0,compensate=1,dt=fixed.dt){
  const params={...p,flow,returnFlow,compensate};
  const r=Source.observe({...fixed,...params,dt});
  if(!r.feasible || !Number.isFinite(r.peak) || Math.abs(r.residualKJ)>1e-6 || Math.abs(r.endError)>2)
    throw Error('Check energy, recovery and steady state for '+JSON.stringify(params));
  const coldL=S.liters(flow,r.width), throughL=S.liters(flow,r.last||0);
  return {...params,...r,coldL,throughL};
}
const count=(pairs,f)=>pairs.filter(([a,b])=>f(a,b)).length;
const median=xs=>quantile(xs,.5);
function pairs(xs) {
  const both=xs.filter(([a,b])=>a.episodes && b.episodes);
  function signs(data,key) {
    const lower=count(data,(a,b)=>b[key]<a[key]-1e-7), higher=count(data,(a,b)=>b[key]>a[key]+1e-7);
    return {lower,tied:data.length-lower-higher,higher};
  }
  return {n:xs.length,both:both.length,disappear:count(xs,(a,b)=>a.episodes && !b.episodes),
    appear:count(xs,(a,b)=>!a.episodes && b.episodes),none:count(xs,(a,b)=>!a.episodes && !b.episodes),
    peak:signs(xs,'peak'),seconds:signs(xs,'width'),excess:signs(xs,'excess'),
    onsetBoth:signs(both,'onset'),lastBoth:signs(both,'last'),throughBoth:signs(both,'throughL'),
    coldBoth:signs(both,'coldL'),fasterMore:count(both,(a,b)=>b.last<a.last-1e-7 && b.throughL>a.throughL+1e-7),
    earlierDeeper:count(both,(a,b)=>b.onset<a.onset-1e-7 && b.peak>a.peak+1e-7),
    multiple:count(xs,(_,b)=>b.episodes>1)};
}
function pauseTable(raw) {
  const rows=raw.filter(r=>r.episodes>0);
  return [5,10,20,40,60].map(pause=>{
    const choices=rows.map(r=>S.comparePause({pause,keepFlow:r.flow,coldLiters:r.coldL,untilLiters:r.throughL}));
    const count=k=>choices.filter(d=>d.choice===k).length;
    return {pause,n:rows.length,keep:count('keep'),stop:count('stop'),depends:count('depends'),tie:count('tie'),
      medianDeltaLowL:median(choices.map(c=>c.deltaLow)),medianDeltaHighL:median(choices.map(c=>c.deltaHigh))};
  });
}
function convergence(raw) {
  const stat=[.1,.025].map(dt=>{
    const diff=raw.map(x=>{
      const {cold,pipe,delay,capacity,gain,family,flow}=x;
      const y=draw({cold,pipe,delay,capacity,gain,family},flow,0,1,dt);
      return {width:Math.abs(x.width-y.width),peak:Math.abs(x.peak-y.peak),
        coldL:Math.abs(x.coldL-y.coldL),flip:+(x.episodes!==y.episodes)};
    });
    const most=key=>Math.max(...diff.map(x=>x[key]));
    return {dt,episodesChanged:diff.reduce((s,d)=>s+d.flip,0),maxDeltaPeak:most('peak'),
      maxDeltaWidth:most('width'),maxDeltaLiters:most('coldL')};
  });
  return stat;
}
function horizonCheck(loop){
  let latest=0,changed=0;
  for(const r of loop){
    // Select input columns explicitly. In particular the simulated transit
    // time is an output and must never replace a heat-gap input.
    const {flow,returnFlow,compensate,cold,pipe,delay,capacity,gain}=r;
    const b=Source.observe({...fixed,flow,returnFlow,compensate,cold,pipe,delay,capacity,gain,seconds:1200});
    if(b.episodes!==r.episodes||Math.abs(b.width-r.width)>1e-7)changed++;
    latest=Math.max(latest,b.last||0);
  }
  return {n:loop.length,seconds:1200,latest,changed};
}
function household(){
  const grid=families(),base=grid.map(p=>draws.map(q=>draw(p,q))),raw=base.flat();
  const byFlow=draws.map((flow,j)=>{
    const a=base.map(r=>r[j]),event=a.filter(r=>r.episodes);
    return {flow,n:a.length,dips:event.length,medianPeak:median(a.map(x=>x.peak)),
      medianSeconds:median(a.map(x=>x.width)),medianColdL:median(a.map(x=>x.coldL)),
      medianThroughL:median(a.map(x=>x.throughL))};
  });
  const faster=pairs(base.map(a=>[a[0],a[2]]));
  // Post-hoc falsification example. If higher flow also shortens the gap,
  // the water comparison can reverse, even inside the original grid.
  const reversal=pairs(grid.filter(p=>p.delay===10).map(p=>{
    const fast=grid.find(f=>f.delay===2&&['cold','capacity','gain','pipe'].every(k=>p[k]===f[k]));
    return [base[p.family-1][0],base[fast.family-1][2]];
  }));
  const loop=[],returns=[];
  for(const q of [3,6])for(const u of [0,1]){
    const trial=grid.map((p,i)=>[base[i][1],draw(p,7.5,q,u)]);
    loop.push(...trial.map(pair=>pair[1]));
    returns.push({returnFlow:q,compensate:u,...pairs(trial)});
  }
  // An imposed shorter net heat gap. This is a counterfactual input,
  // not a prediction about the response of any operating mode.
  const quick=grid.flatMap(p=>draws.map(q=>draw({...p,delay:.75},q)));
  const handoff=pairs(raw.map((a,i)=>[a,quick[i]]));
  const pause=pauseTable(raw);
  const demo=grid.find(p=>p.cold===16&&p.pipe===2&&p.delay===5&&p.capacity===9.5&&p.gain===0);
  const example=base[demo.family-1];
  const residualKJ=Math.max(...[...raw,...loop,...quick].map(a=>Math.abs(a.residualKJ)));
  const report={fixed,draws,families:grid.length,n:raw.length,dips:raw.filter(r=>r.episodes).length,
    byFlow,faster,reversal,returns,handoff,pause,convergence:convergence(raw),horizon:horizonCheck(loop),example,residualKJ};
  csv('draws.csv',raw);
  csv('return.csv',loop);
  csv('handoff.csv',quick);
  csv('pauses.csv',pause);
  json('household.json',report);
  console.log('Warm start, single fixture',raw.length,'baseline runs,',report.dips,'dips.');
  console.table(byFlow);
  return report;
}
if(require.main===module)household();
module.exports={fixed,draws,families,draw,household,pairs,pauseTable};
