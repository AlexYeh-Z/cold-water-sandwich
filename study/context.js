'use strict';
// Factual observations from Bohac et al. (2010), Table 29, p. 69.
// Two average times per tankless row, seconds to 95% of the set point.
// The flow-group ratio is approximate. The products below are proxies.
const {csv,json}=require('./util');
const delays=[[4,4],[22,12],[32,22],[52,18],[23,18],[20,12],[30,14],[31,19],[57,20]];
function context(){
  const sensitivity=[2,2.5,3].map(ratio=>{
    const rows=delays.map(([a,b])=>ratio*b-a);
    return {ratio,more:rows.filter(x=>x>0).length,same:rows.filter(x=>x===0).length,less:rows.filter(x=>x<0).length};
  });
  const data={report:'https://www.mncee.org/sites/default/files/report-files/Actual-Savings-and-Performance-of-Natural-Gas-Tankless-Water-Heaters.pdf#page=69',
    table:29,n:delays.length,sooner:delays.filter(([a,b])=>b<a).length,tied:delays.filter(([a,b])=>a===b).length,sensitivity};
  csv('external.csv',delays.map(([low_s,high_s],i)=>({row:i+1,low_s,high_s,breakEvenRatio:low_s/high_s,
    proxyVolumeRatio:2.5*high_s/low_s})));
  json('external.json',data);
  return data;
}
if(require.main===module) context();
module.exports={delays,context};
