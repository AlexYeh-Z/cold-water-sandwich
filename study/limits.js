'use strict';
const S=require('../src/physics');
const D=require('../src/delay');
const {csv,json}=require('./util');
function limits(){
  const ref={flow:8,duration:18,drop:10,limit:2};
  const design=D.optimum(ref),robust=D.optimum({...ref,flow:10});
  const rows=[];
  for(let step=50;step<=110;step++){
    const p={...ref,flow:step/10};
    const b=S.bounds(p);
    const delays=D.paths({...p,n:5,size:D.lowerBound(ref)});
    rows.push({...p,idealL:b.ideal,passiveL:D.lowerBound(p),mixedL:b.mixed,
      peakAt8:D.stepPeak(design,p),peakAt10:D.stepPeak(robust,p),outsideAt8:delays.timeOutside});
  }
  csv('limits.csv',rows);
  const points=[];
  for(const flow of [5,8,11])for(const duration of [6,12,18,24,30,36])for(const drop of [5,8,10,12,15]){
    const p={flow,duration,drop};
    const {ideal,mixed,recovery}=S.bounds(p);
    const dist=D.optimum(p);
    const wanted=D.lowerBound(p);
    const moment=dist.reduce((s,d)=>s+d.fraction*d.shiftL,0);
    const passivePeak=D.stepPeak(dist,p);
    const run=S.scenario({...p,dt:.05,tail:recovery+1});
    const a=S.run(run,{kind:'selective',size:ideal,target:2});
    const m=S.run(run,{kind:'mixed',size:mixed});
    if(Math.abs(moment-wanted)>1e-8 || Math.abs(passivePeak-2)>1e-7 ||
       Math.abs(a.peak-2)>1e-7 || Math.abs(m.peak-2)>1e-7 || Math.abs(a.remaining-ideal)>1e-7 ||
       Math.abs(a.residualKJ)>1e-6 || Math.abs(m.residualKJ)>1e-6)throw Error('Limit mismatch');
    points.push({...p,idealL:ideal,passiveL:moment,mixedL:mixed,recovery_s:recovery,
      selectivePeak:a.peak,passivePeak,mixedPeak:m.peak});
  }
  csv('limit-check.csv',points);
  json('limits.json',{ref,design,robust,...S.bounds(ref),passive:D.lowerBound(ref),checks:points.length});
}
if(require.main===module) limits();
module.exports={limits};
