#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const R=require('./measure');
const usage='node src/analyze.js trace.csv --steady 40 [--flow 8] [--pause 10 --keep-flow 8]';
function cli(args) {
  const [path,...flags]=args;
  const names={'--steady':'steady','--flow':'flow','--pause':'pause','--keep-flow':'keepFlow'};
  if(!path || flags.length%2!==0) throw Error(usage);
  const options={};
  for(let i=0;i<flags.length;i+=2){
    const name=Object.hasOwn(names,flags[i]) && names[flags[i]];
    if(!name||Object.hasOwn(options,name)||!flags[i+1].trim()||!Number.isFinite(Number(flags[i+1])))
      throw Error('Unknown, duplicate or incomplete option. '+usage);
    options[name]=Number(flags[i+1]);
  }
  if(options.steady===undefined)throw Error('Provide the observed stable fixture temperature. '+usage);
  if(fs.statSync(path).size>5*1024**2)throw Error('File exceeds 5 MiB.');
  const rows=R.parse(fs.readFileSync(path,'utf8'));
  const data=R.inspect(rows,options);
  return {units:{volume:'L',rate:'L/min',time:'s',temperature:'°C',excessKJ:'kJ',exceed:'K·s'},
    scope:'One flowing draw. A 2 K comparison threshold is not a safety limit. Replay is hypothetical.',
    settings:{...options,limit:2,hold:5},...data};
}
if(require.main===module){
  try{
    const args=process.argv.slice(2);
    if (args.includes('--help')) console.log(usage);
    else console.log(JSON.stringify(cli(args),(_,x)=>typeof x==='number'?+x.toPrecision(10):x,2));
  }catch(err){console.error(err.code?'Cannot read input file. Check its path and permissions.':err.message);process.exitCode=1;}
}
module.exports={cli};
