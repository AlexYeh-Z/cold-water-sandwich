'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('../src/physics');
const D=require('../src/delay');
const Source=require('../src/source');
const U=require('../study/util');
const {earlyTimer,probe}=require('../study/observe');
const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b} (tol ${tol})`);
const pulse={flow:8,duration:18,start:15,drop:10,dt:.05};

test('Water volume comparison keeps the two habits distinct',()=>{
  const a=S.account({...pulse,pause:10});
  close(a.first,2);close(a.cold,2.4);close(a.through,4.4);close(a.keep,4/3);
  const inputs={coldLiters:a.cold,untilLiters:a.through,keepFlow:8};
  for(const [pause,choice] of [[1,'keep'],[18,'depends'],[20,'depends'],[33,'depends'],[34,'stop']])
    assert.equal(S.comparePause({...inputs,pause}).choice,choice);
  assert.equal(S.comparePause({...inputs,pause:18,untilLiters:a.cold}).choice,'tie');
  assert.equal(S.account({...pulse,pause:10,duration:0}).through,0);
  assert.throws(()=>S.comparePause({...inputs,pause:1,untilLiters:1}));
});
test('Independent bounded reading errors widen the interval',()=>{
  const u=S.uncertainty({lowCold:2.4,highThrough:4.4,pause:18,keepFlow:8});
  assert.ok(u.low<0&&u.high>2);assert.equal(u.choice,'uncertain');
  assert.equal(S.uncertainty({lowCold:2.4,highThrough:4.4,pause:18,keepFlow:4}).choice,'keep');
});
test('Two-flow screen distinguishes both, either, neither or pending',()=>{
  for(const [t,want] of [[16,'volume'],[24,'time'],[49,'neither'],[null,'pending']])
    assert.equal(S.scaling(6,24,9,t).result,want);
  assert.equal(S.scaling(8,24,8,24).result,'both');
  assert.ok(!S.scaling(8,24,8.3).distinguishable);
  assert.ok(S.scaling(6,24,9).distinguishable);
  assert.throws(()=>S.scaling(0,20,10,12));
});
test('Rectangular pulse limits match volume and energy identities',()=>{
  const b=S.bounds(pulse);
  close(b.ideal,1.92);close(b.energy,100.464);close(b.useful,80.3712);
  close(b.power*pulse.duration,b.useful);close(b.mixed,10.75540828254);
  close(b.recovery,72);close(D.lowerBound(pulse),4.8);
  const ok=S.bounds({...pulse,drop:2});close(ok.ideal+ok.useful+ok.mixed+ok.recovery,0);
});
test('Direct pulse conserves the area and the event boundaries',()=>{
  const r=S.run(S.scenario(pulse));
  close(r.first,15);close(r.last,33);close(r.peak,10);close(r.exposure,180);
  close(r.exceed,144);close(r.longest,18);close(r.timeOutside,18);close(r.residualKJ,0);
  for(const shape of ['linear','cosine']){
    const trial=S.run(S.scenario({...pulse,edge:.25,repeats:2,gap:3,shape}));
    close(trial.inKJ,r.inKJ*1.5);close(trial.last-trial.first,trial.longest+21);
  }
});
test('Mixed storage has analytic peak, threshold crossings and integral at coarse steps',()=>{
  const size=3.5,flow=8,duration=18,drop=10,limit=2,tau=size*60/flow;
  const peak=drop*(1-Math.exp(-duration/tau));
  const rise=-tau*Math.log(1-limit/drop),fall=tau*Math.log(peak/limit);
  const expected=(drop-limit)*(duration-rise)-tau*(peak-limit)+tau*(peak-limit)-limit*fall;
  for(const dt of [1.5,.5,.1,.05]){
    const x=S.scenario({flow,drop,duration,dt});
    const r=S.run(x,{kind:'mixed',size,extend:true});
    close(r.peak,peak);close(r.first,rise);close(r.last,duration+fall);
    close(r.timeOutside,duration+fall-rise);close(r.exceed,expected);close(r.residualKJ,0);
  }
});
test('Selective ideal can attain the exchange bound and return its deficit',()=>{
  const b=S.bounds(pulse);
  const line=S.scenario({...pulse,tail:b.recovery});
  const r=S.run(line,{kind:'selective',size:b.ideal,target:2},true);
  close(r.used,b.ideal);close(r.peak,2);close(r.timeOutside,0);close(r.remaining,b.ideal);
  close(r.inKJ,r.outKJ);close(r.storedKJ,0);
  assert.ok(S.run(line,{kind:'selective',size:b.ideal-.01,target:2}).peak>2);
  // A short draw can finish with a substantial remaining thermal deficit.
  const early=S.run(S.scenario(pulse),{kind:'selective',size:b.ideal,target:2});
  close(early.storedKJ,b.useful);
});
test('Channel disabled, zero size and bad inputs are handled',()=>{
  const line=S.scenario(pulse);
  for(const opt of [{kind:'mixed',size:0},{kind:'selective',size:5,maxShare:0},{kind:'hybrid',size:5,trim:0,usable:0}]){
    const r=S.run(line,opt);close(r.exceed,144);close(r.residualKJ,0);
  }
  assert.throws(()=>S.run({...line,rates:[1]}));
  assert.throws(()=>S.run({...line,deficits:[0,NaN]}));
  assert.throws(()=>S.run({...line,deficits:[-1]}));
  assert.throws(()=>S.run(line,{kind:'unknown'}));
  assert.throws(()=>S.scenario({...pulse,repeats:1.5}));
  assert.throws(()=>S.scenario({...pulse,edge:.6}));
});
test('Storage closes the enthalpy balance under variable flow and two overlapping recoveries',()=>{
  for(const p of U.cases(54139,60)){
    const line=S.scenario({...p,repeats:2,gap:6,dt:.05});
    line.rates=Float64Array.from(line.deficits,(_,i)=>7+3*Math.sin(.05*i));
    for(const kind of ['direct','mixed','selective','hybrid']){
      const b=S.run(line,{...p,kind,target:1.6,trim:.75,size:5,extend:true});
      close(b.residualKJ,0,1e-7);close(b.inKJ,b.outKJ+b.storedKJ);
      assert.ok(b.used>=0&&b.used<=5*p.usable+1e-8);
      assert.ok(b.peak<=Math.max(p.initial,p.drop)+1e-7);
    }
  }
});
test('Extending a trace catches delayed peaks and agrees with a long explicit tail',()=>{
  for(const p of U.cases(13237,25)){
    const o={...p,kind:'hybrid',size:6,trim:.8,target:1.8};
    const a=S.run(S.scenario({...p,dt:.05}),{...o,extend:true});
    const b=S.run(S.scenario({...p,dt:.05,tail:800}),o);
    for(const k of ['peak','timeOutside','exceed'])close(a[k],b[k],1e-6);
  }
});
test('Passive bound is attained for non-integer ratios and requires the stated first moment',()=>{
  for(const drop of [1,2,2.1,4,7,10,11,13.4,19.7,40]){
    const p={...pulse,drop},v=D.lowerBound(p),a=D.optimum(p);
    close(a.reduce((s,x)=>s+x.fraction*x.shiftL,0),v);
    close(D.stepPeak(a,p),Math.min(drop,2));
    if(drop>2)assert.ok(D.stepPeak(a.map(x=>({...x,shiftL:x.shiftL*.9999})),p)>2);
  }
  assert.throws(()=>D.stepPeak([{shiftL:1,fraction:.6}],pulse));
});
test('The 8 L/min passive construction has an exact, narrow failure at 8.1',()=>{
  const p={...pulse,n:5,size:4.8},a=D.paths(p),b=D.paths({...p,flow:8.1});
  close(a.peak,2);close(a.exceed,0);close(b.peak,4);close(b.timeOutside,8/9);
  close(b.exceed,16/9);close(b.inKJ,b.outKJ);
  const robust=D.optimum({...pulse,flow:10});
  for(let q=5;q<10.0001;q+=.25)close(D.stepPeak(robust,{...pulse,flow:q}),2);
});
test('Event integration conserves passive ramps with nonzero initial deficit',()=>{
  for(const p of U.cases(781,75)){
    const r=D.paths({...p,repeats:3,gap:2,n:17,size:6.3});
    close(r.residualKJ,0);
    close(r.inKJ,S.CP*p.flow/60*p.drop*p.duration*(1-p.edge)*3);
  }
  assert.throws(()=>D.paths({...pulse,n:1,size:2}));
  assert.throws(()=>D.paths({...pulse,n:3,size:2,shape:'cosine'}));
});
test('Warm node with zero heat gap produces no dip, even with return flow',()=>{
  for(const returnFlow of [0,3,5]){
    const s=Source.observe({delay:0,returnFlow});
    close(s.peak,0);assert.equal(s.onset,null);assert.equal(s.episodes,0);close(s.residualKJ,0);
  }
});
test('Closed form source without feedback or loop matches end-of-delay temperature',()=>{
  const s=Source.simulate({flow:8,cold:15,steady:40,pipe:0,delay:5,loss:0,capacity:9,dt:.05});
  const k=8*S.CP/60/9,mean=Math.exp(-k*4.95)*(-Math.expm1(-k*.05))/(k*.05);
  close(s.outlet[99],15+25*mean);close(s.residualKJ,0);
  assert.equal(Source.simulate({flow:20,cold:1,maxKW:15}).feasible,false);
});
test('Pipe travel shifts onset at unchanged duration for constant draw and no return',()=>{
  const a=Source.observe({pipe:0}),b=Source.observe({pipe:2});
  close(b.onset-a.onset,15);close(b.width,a.width);close(b.peak,a.peak);
});
test('Node and loop energy close before the cold front exits, including in-flight storage',()=>{
  for(const seconds of [10,40,100,300])for(const pipe of [0,2,4])for(const returnFlow of [0,3,6]){
    const a=Source.simulate({seconds,pipe,returnFlow,compensate:.35,returnPipe:pipe+1,delay:8,gain:.15});
    close(a.netKJ,a.storedKJ+a.deliveredKJ);close(a.residualKJ,0);
  }
});
test('A warm return can produce a second episode, even after a warm interval',()=>{
  const p={flow:7.5,returnFlow:6,cold:16,capacity:4,pipe:2,delay:5,compensate:0};
  const a=Source.observe(p),b=Source.observe({...p,compensate:1}),s=Source.simulate(p);
  assert.equal(a.episodes,2);assert.equal(b.episodes,1);
  assert.ok(earlyTimer(s.deficits,s.dt,5));assert.ok(earlyTimer(s.deficits,s.dt,5,true));
});
test('A slow sensor can miss a short cool pulse',()=>{
  const d=S.scenario({flow:8,start:4,drop:5,duration:1,tail:12,dt:.05});
  close(probe(d.deficits,d.dt,0,.05).width,1);close(probe(d.deficits,d.dt,5,.05).width,0);
});
