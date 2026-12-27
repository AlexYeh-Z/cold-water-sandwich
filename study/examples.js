'use strict';
// Invented piecewise-linear records for testing the reader. No household data.
const fs=require('node:fs');
const path=require('node:path');
const {json}=require('./util');
const R=require('../src/measure');
const folder=path.resolve(process.env.STUDY_ROOT || path.join(__dirname,'..'),'examples');
fs.mkdirSync(folder,{recursive:true});
const sample=(t,start,width,depth,ramp)=>depth*Math.max(0,Math.min(1,(t-start)/ramp,(start+width-t)/ramp));
function make(name,end,fn,flow=()=>8,step=.5){
  const rows=[];
  for(let i=0;i<=end/step;i++){
    const t=i*step;
    rows.push([t,+fn(t).toFixed(4),...(flow?[+flow(t).toFixed(4)]:[])].join(','));
  }
  const body=['time_s,temp_C'+(flow?',flow_L_min':''),...rows].join('\n')+'\n';
  fs.writeFileSync(path.join(folder,name+'.csv'),body);
  return R.inspect(R.parse(body),{steady:40,flow:8,pause:10,keepFlow:8});
}
function examples(){
  const dip=t=>40-sample(t,14.5,19,10,2.5);
  const cases={
    single:make('single',50,dip),
    variable:make('variable-flow',65,t=>40-sample(t,19,28,7,7),t=>7+.6*Math.sin(t/7)),
    two:make('two-dips',64,t=>dip(t)-sample(t,42,10,5,4)),
    overshoot:make('overshoot',60,t=>dip(t)+sample(t,35,7,5,3)),
    partial:make('partial',32,dip),
    cold:make('cold-start',45,t=>40-Math.max(0,11-t),null),
    stable:make('stable',60,t=>40+.2*Math.sin(t/6),null)
  };
  json('reader.json',cases);
}
if(require.main===module) examples();
module.exports={examples};
