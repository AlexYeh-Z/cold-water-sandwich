'use strict';
const S=require('../src/physics');
const Delay=require('../src/delay');
const Source=require('../src/source');
const {base,select,mixed,label,cases,summarize,evalSet,compare,csv,json,average}=require('./util');
const {fixed,draws,families}=require('./household');

const plan={trainSeed:374921,testSeed:807139,trainN:432,testN:2048,trainDt:.1,testDt:.05,goal:.9};
const core=[3,4,5,6,7,8,10,12];
const larger=[16,20,24,32,40,48];
const controls=[.8,1,1.2,1.4,1.6,1.8];
const trims=[.15,.25,.4,.6,.8,1,1.5,2];
const channels=[2,3,4,5,6,7,8,9,10,12,16,24,32,48,64];
const grids={
  hybrid:core.flatMap(size=>trims.flatMap(trim=>controls.map(target=>({kind:'hybrid',size,trim,target})))),
  mixed:core.concat(larger).map(mixed),
  passive:core.concat(larger).flatMap(size=>channels.map(n=>({kind:'passive',size,channels:n}))),
  selective:core.flatMap(size=>controls.map(t=>select(size,t)))
};

function passiveRows(inputs,o){
  return inputs.map(p=>{
    const {peak,timeOutside,exceed,residualKJ}=Delay.paths({...p,size:o.size,n:o.channels});
    return {id:p.id,group:p.group,variant:label(o),peak,timeOutside,exceed,used:null,storedKJ:null,residualKJ};
  });
}
function score(inputs,o,dt){
  return o.kind==='passive'?passiveRows(inputs,o):evalSet(inputs,[o],dt)[0];
}
function choose(rows){
  const eligible=rows.filter(r=>r.strict>=plan.goal*r.n);
  const tie=(a,b)=>b.strict-a.strict || a.meanExcess-b.meanExcess || a.size-b.size ||
     (a.trim||0)-(b.trim||0) || (a.target||0)-(b.target||0) || (a.channels||0)-(b.channels||0);
  const best=eligible.length?eligible.sort((a,b)=>a.size-b.size || tie(a,b))[0]:rows.slice().sort(tie)[0];
  return {qualifies:!!eligible.length,best:best.design,strict:best.strict};
}
function screen(inputs){
  const picks={},rank=[];
  for(const [kind,grid] of Object.entries(grids)){
    const sets=kind==='passive'?grid.map(o=>passiveRows(inputs,o)):evalSet(inputs,grid,plan.trainDt);
    const table=sets.map((rows,i)=>({design:grid[i],size:grid[i].size,trim:grid[i].trim,
      target:grid[i].target,channels:grid[i].channels,...summarize(rows)}));
    picks[kind]=choose(table);
    rank.push(...table);
  }
  const size=picks.hybrid.best.size;
  for(const k of ['selective','passive']){
    picks[k+'Matched']=choose(rank.filter(r=>r.design.kind===k && r.size===size));
  }
  return {picks,rank};
}
function designList(picks) {
  const list=[base,mixed(picks.hybrid.best.size),picks.selectiveMatched.best,picks.passiveMatched.best,
    picks.hybrid.best,...['mixed','passive','selective'].map(k=>picks[k].best)];
  return list.filter((o,i)=>list.findIndex(d=>label(d)===label(o))===i);
}
const representative={initial:.5,delay:.3,usable:.85,maxShare:.95,underRead:.25,entrainment:.075};

function sourceTest(variants){
  const filtered=variants.filter(v=>v.kind!=='passive');
  const sets=filtered.map(()=>[]);
  for(const p of families())for(const flow of draws){
    const input=Source.simulate({...p,...fixed,flow});
    filtered.forEach((o,j)=>{
      const r=S.run(input,{...representative,...o,extend:true});
      sets[j].push({family:p.family,flow,variant:label(o),peak:r.peak,timeOutside:r.timeOutside,
        exceed:r.exceed,residualKJ:r.residualKJ});
    });
  }
  csv('source-challenge.csv',sets.flat());
  return sets.map((rows,i)=>({variant:label(filtered[i]),...summarize(rows),
    onDips:summarize(rows.filter((_,j)=>sets[0][j].peak>2+1e-8))}));
}
function loopTest(hybrid){
  const rows=[],summary=[];
  for(const returnFlow of [3,6])for(const compensate of [0,1]){
    const runs=[];
    for(const p of families()){
      const line=Source.simulate({...fixed,...p,flow:7.5,returnFlow,compensate});
      const episodes=line.deficits.reduce((n,d,i)=>n+Number(d>2+1e-9&&(!i||line.deficits[i-1]<=2+1e-9)),0);
      const row={family:p.family,returnFlow,compensate,episodes};
      for(const o of [base,mixed(hybrid.size),hybrid]){
        const r=S.run(line,{...representative,...o,extend:true});
        if(!Number.isFinite(r.peak)||Math.abs(r.residualKJ)>1e-6)throw Error('Invalid return challenge');
        row[o.kind+'Peak']=r.peak;
        row[o.kind+'Time']=r.timeOutside;
        row[o.kind+'Excess']=r.exceed;
      }
      rows.push(row);runs.push(row);
    }
    for(const [subset,min] of [['dips',1],['multiple',2]]){
      const a=runs.filter(r=>r.episodes>=min);
      if(a.length)summary.push({returnFlow,compensate,subset,n:a.length,
        mixed:a.filter(r=>r.mixedPeak<=2+1e-8).length,
        hybrid:a.filter(r=>r.hybridPeak<=2+1e-8).length,
        worsePeak:a.filter(r=>r.hybridPeak>r.mixedPeak+1e-8).length});
    }
  }
  csv('return-challenge.csv',rows);
  return summary;
}
function sensitivity(valid,variants,reference) {
  // Re-use the same input IDs. A two-pulse trial fails if either pulse does.
  const tests=[
    ['coarser',.1,x=>x],['finer',.025,x=>x],['cosine',.05,x=>({...x,shape:'cosine'})],
    ['lag-1.2s',.05,x=>({...x,delay:1.2})],['initial-4K',.05,x=>({...x,initial:4})],
    ['usable-50pct',.05,x=>({...x,usable:.5})],['gap-10s',.05,x=>({...x,repeats:2,gap:10})],
    ['gap-120s',.05,x=>({...x,repeats:2,gap:120})],['step-20K',.05,x=>({...x,drop:20,edge:0})],
    ['duration-50s',.05,x=>({...x,duration:50})]];
  const rows=[];
  for(const [id,dt,map] of tests){
    const inputs=valid.map(map);
    const active=variants.filter(o=>o.kind!=='passive' || !['coarser','finer','cosine','lag-1.2s'].includes(id));
    const dynamic=active.filter(o=>o.kind!=='passive');
    const results=evalSet(inputs,dynamic,dt);
    for(const o of active){
      const i=variants.indexOf(o);
      const trial=o.kind==='passive'?passiveRows(inputs,o):results[dynamic.indexOf(o)];
      const diff=trial.map((t,j)=>Math.abs(t.peak-reference[i][j].peak));
      const flips=trial.filter((t,j)=>(t.peak<=2+1e-8)!==(reference[i][j].peak<=2+1e-8)).length;
      rows.push({id,dt:o.kind==='passive'?null:dt,variant:label(o),...summarize(trial),
        flips,maxPeakDelta:Math.max(...diff),meanPeakDelta:average(diff)});
    }
  }
  return rows;
}
function buffers(){
  const train=cases(plan.trainSeed,plan.trainN);
  const {picks,rank}=screen(train);
  csv('screen-inputs.csv',train,true);
  csv('screen.csv',rank.map(({design,size,trim,target,channels,...summary})=>
    ({variant:label(design),kind:design.kind,size,trim,target:design.kind==='mixed'?null:target,channels,...summary})));
  const variants=designList(picks),best=picks.hybrid.best;
  console.log('Screen',rank.length,'designs x',train.length,'draws. Hybrid selection',best);
  const valid=cases(plan.testSeed,plan.testN);
  const sets=variants.map(o=>score(valid,o,plan.testDt));
  csv('test-inputs.csv',valid,true);
  csv('test.csv',sets.flat().map(row=>({...row,strict:+(row.peak<=2+1e-8),pass:+(row.timeOutside<1-1e-8)})));
  const report=sets.map((rows,i)=>({variant:label(variants[i]),...summarize(rows),
    below1:rows.filter(r=>r.peak<=1+1e-8).length,below3:rows.filter(r=>r.peak<=3+1e-8).length,
    short:summarize(rows.filter(r=>r.group==='short')),long:summarize(rows.filter(r=>r.group==='long'))}));
  console.table(report.map(({variant,n,strict,short,long,peak95,meanExcess})=>
    ({variant,n,strict,short:short.strict,long:long.strict,peak95,meanExcess})));
  const idx=variants.indexOf(best);
  const paired=sets.filter((_,i)=>i!==idx).map(ref=>compare(ref,sets[idx]));
  const worst=sets[idx].reduce((a,b)=>a.exceed>b.exceed?a:b);
  const challengeInput=valid.find(p=>p.id===worst.id);
  const x=S.scenario({...challengeInput,dt:plan.testDt,tail:300});
  const failed=S.run(x,{...challengeInput,...best},true);
  const exhausted=failed.level.findIndex(h=>h<1e-8);
  const failure={input:challengeInput,worst,exhausted:exhausted===-1?null:(exhausted+1)*plan.testDt};
  const challenge=sourceTest(variants),loopChallenge=loopTest(best);
  const stress=sensitivity(valid,variants,sets);
  csv('stress.csv',stress);
  csv('paired.csv',paired);
  const demo={flow:8,start:15,duration:18,drop:10,dt:.05,tail:240,...representative};
  const line=S.scenario(demo);
  const sample=variants.filter(v=>v.kind!=='passive');
  const runs=sample.map(o=>S.run(line,{...demo,...o},true));
  const summary=runs.map(({out,level,...m},i)=>({variant:label(sample[i]),...m}));
  csv('example.csv',Array.from(line.deficits,(_,i)=>({mid_s:(i+.5)*demo.dt,
    ...Object.fromEntries(sample.map((o,j)=>[label(o)+'_drop_K',runs[j].out[i]]))})));
  const results={plan,nDesigns:rank.length,counts:Object.fromEntries(Object.entries(grids).map(([k,v])=>[k,v.length])),
    picks,variants,report,paired,failure,challenge,loopChallenge,stress:stress.filter(r=>r.variant===label(best)),demo,summary};
  json('buffers.json',results);
  return results;
}
if(require.main===module) buffers();
module.exports={grids,representative,plan,passiveRows,choose,screen,buffers,designList};
