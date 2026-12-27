'use strict';
const S=require('../src/physics');
const Source=require('../src/source');
const {fixed,families,draws}=require('./household');
const {csv,json,quantile}=require('./util');

// This model is deliberately unsafe as a readiness test. We only count
// how often a timer would precede a later cold episode in a finished trace.
function earlyTimer(d,dt,wait,afterCold=false,band=2) {
  let last=-1;
  for(let i=d.length-1;i>=0;i--)if(d[i]>band+1e-9){last=i;break}
  if(last<0)return false;
  let seen=false,run=0;
  for(let i=0;i<last;i++){
    if(d[i]>band+1e-9){seen=true;run=0;continue}
    if(!afterCold||seen) run++;
    if(run*dt>=wait-1e-8)return true;
  }
  return false;
}
// First-order response to the interval-mean source. Output is sampled
// at interval ends. The sensor begins fully adapted to warm flowing water.
function probe(d,dt,tau,interval,phase=0) {
  const alpha=tau>0?-Math.expm1(-dt/tau):1, stride=Math.round(interval/dt);
  if(stride<1||Math.abs(stride*dt-interval)>1e-7)throw Error('Incommensurate data intervals');
  let x=0,peak=0,width=0;
  for(let i=0;i<d.length;i++){
    x+=alpha*(d[i]-x);
    if((i+1)%stride!==phase)continue;
    peak=Math.max(peak,x);
    if(x>2+1e-9)width+=interval;
  }
  return {peak,width};
}
function observation(){
  const settings=[[0,1],[.2,.25],[1,1],[2,1],[5,1],[5,2]];
  const sensor=[],flags=[],robust=[];
  const waits=[3,5,10,20,30,60];
  for(const p of families()){
    const configs=draws.map(flow=>({flow,returnFlow:0,compensate:1}));
    for(const returnFlow of [3,6])for(const compensate of [0,1]) configs.push({flow:7.5,returnFlow,compensate});
    for(const c of configs){
      const s=Source.simulate({...fixed,...p,...c});
      const r=S.run(s);
      if(!r.timeOutside)continue;
      const id={family:p.family,...c};
      for(const wait of waits) flags.push({...id,wait,first:+earlyTimer(s.deficits,s.dt,wait),
        afterCold:+earlyTimer(s.deficits,s.dt,wait,true)});
      if(c.returnFlow)continue;
      const lo=S.run(s,{limit:2.5}),hi=S.run(s,{limit:1.5});
      for(const pause of [5,10,20,40,60]){
        const options={pause,keepFlow:c.flow,coldLiters:S.liters(c.flow,r.timeOutside),untilLiters:S.liters(c.flow,r.last)};
        const choice=S.comparePause(options).choice;
        const u=S.uncertainty({...options,lowCold:S.liters(c.flow,lo.timeOutside),highThrough:S.liters(c.flow,hi.last)});
        if((u.choice==='keep'||u.choice==='stop') && choice!==u.choice)throw Error('Incompatible sensitivity interval');
        robust.push({...id,pause,choice,perturbed:u.choice,lowL:u.low,highL:u.high});
      }
      for(const [tau,interval] of settings)for(const part of [0,.25,.5,.75]){
        const phase=Math.round(part*interval/s.dt);
        const m=probe(s.deficits,s.dt,tau,interval,phase);
        sensor.push({family:p.family,flow:c.flow,tau,interval,phase:phase*s.dt,truthPeak:r.peak,
          observedPeak:m.peak,error:r.peak-m.peak,truthWidth:r.timeOutside,observedWidth:m.width,miss:+(m.width===0)});
      }
    }
  }
  const timing=[];
  for(const [q,k] of [[0,1],[3,0],[3,1],[6,0],[6,1]]) for(const wait of waits){
    const a=flags.filter(r=>r.wait===wait&&r.returnFlow===q&&r.compensate===k);
    timing.push({returnFlow:q,compensate:k,wait,n:a.length,first:a.filter(r=>r.first).length,afterCold:a.filter(r=>r.afterCold).length});
  }
  const instruments=settings.map(([tau,interval])=>{
    const series=sensor.filter(r=>r.tau===tau&&r.interval===interval);
    const misses=series.filter(x=>x.miss);
    return {tau,interval,n:series.length,misses:misses.length,
      tracesWithAnyMiss:new Set(misses.map(x=>x.family+'-'+x.flow)).size,
      medianPeakError:quantile(series.map(s=>s.error),.5),p95PeakError:quantile(series.map(s=>s.error),.95),
      medianWidthError:quantile(series.map(s=>s.observedWidth-s.truthWidth),.5)};
  });
  const decisions=[5,10,20,40,60].map(pause=>{
    const set=robust.filter(x=>x.pause===pause);
    const count=k=>set.filter(s=>s.perturbed===k).length;
    return {pause,n:set.length,keep:count('keep'),stop:count('stop'),uncertain:count('uncertain')};
  });
  csv('probe.csv',sensor);
  csv('timers.csv',timing);
  csv('sensitivity.csv',robust);
  json('observation.json',{instruments,timing,decisions});
  return {instruments,timing,decisions};
}
if(require.main===module){
  const r=observation();
  console.table(r.instruments);console.table(r.decisions);console.table(r.timing.filter(t=>t.wait===5));
}
module.exports={probe,earlyTimer,observation};
