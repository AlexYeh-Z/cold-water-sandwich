/* Reads a single draw at the fixture. No upload, hardware access or commands. */
(function (root) {
  'use strict';
  const S = typeof module === 'object' && module.exports ? require('./physics') : root.Sandwich;
  const token = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
  function parse(text) {
    const raw = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    if (!raw.length || raw.length>100001) throw new Error('One draw per file, up to 100,000 samples.');
    const parts = s=>s.split(/[,，;\t]/).map(v=>v.trim().replace(/^"(.*)"$/,'$1'));
    const header = parts(raw[0]);
    if (!token.test(header[0])) {
      if (!/^time_s$/i.test(header[0]) || !/^temp_c$/i.test(header[1]) ||
          (header.length>2 && !/^flow_l_min$/i.test(header[2]))) {
        throw new Error('Use time_s,temp_C or time_s,temp_C,flow_L_min.');
      }
      raw.shift();
    }
    if (raw.length > 100000) throw new Error("At most 100,000 samples.");
    if (raw.length < 3) throw new Error('Use at least three samples, from first flow through recovery.');
    if (![2,3].includes(header.length)) throw new Error('Use two or three columns per row.');
    let previous = -1;
    return raw.map((row,i) => {
      const values=parts(row);
      if (values.length !== header.length || values.some(v => !token.test(v))) {
        throw new Error('Sample '+(i+1)+' has a missing or invalid value.');
      }
      const [t,c,q]=values.map(Number);
      if (i===0 && t!==0) throw new Error('Start at 0 s when flow resumes.');
      if (t<=previous || t>3600) throw new Error('Seconds must increase strictly, up to one hour.');
      S.check('Temperature',c,0,100);
      if (q!==undefined) S.check('Flow',q,0.1,60);
      previous=t;
      return {t,c,q};
    });
  }
  // Exact integration of piecewise-linear pairs of flow and deficit.
  function analyze(samples, {steady, flow, limit = 2, hold = 5}) {
    S.check('Steady temperature',steady,1,90);
    S.check('Threshold',limit,0.1,20);
    S.check('Stability period',hold,1,120);
    if (!Array.isArray(samples) || samples.length < 3) throw new Error('At least three samples are required.');
    if (samples.some(x=>x.q===undefined)) S.check('Fallback flow',flow,0.1,60);
    const events=[];
    const end = samples[samples.length-1].t;
    const line = steady - limit;
    let min=Infinity, max=-Infinity, maxGap=0, total=0, stableFrom=0, minTime=0, highSeconds=0, untilLiters=0;
    for (let i=0;i<samples.length;i++) {
      const p=samples[i];
      if (p.c<min) { min=p.c; minTime=p.t; }
      max=Math.max(max,p.c);
      const b=samples[i+1];
      if (!b) break;
      const dt=b.t-p.t, qa=p.q??flow, qb=b.q??flow;
      maxGap=Math.max(maxGap,dt);
      const before=total;
      total+=dt*(qa+qb)/120;
      for (const high of [false,true]) {
        const da=high ? p.c-steady-limit : line-p.c, db=high ? b.c-steady-limit : line-b.c;
        if (da<=0 && db<=0) continue;
        const a=da>0 ? 0 : -da/(db-da), z=db>0 ? 1 : da/(da-db);
        const start=p.t+a*dt, finish=p.t+z*dt;
        stableFrom=Math.max(stableFrom,finish);
        if (high) {highSeconds+=finish-start;continue;}
        const q0=qa+(qb-qa)*a, q1=qa+(qb-qa)*z;
        untilLiters=before+dt*z*(qa+q1)/120;
        const d0=Math.max(0,da), d1=Math.max(0,db);
        const v=(finish-start)*(q0+q1)/120;
        const kJ=S.CP*(finish-start)*(2*q0*d0+q0*d1+q1*d0+2*q1*d1)/360;
        let ev=events.at(-1);
        if (!ev || start-ev.end>1e-7) {
          ev={start,end:start,seconds:0,liters:0,excessKJ:0}; events.push(ev);
        }
        ev.end=finish;
        ev.seconds+=finish-start; ev.liters+=v; ev.excessKJ+=kJ;
      }
    }
    const sum=key=>events.reduce((s,e)=>s+e[key],0);
    const ready = end-stableFrom>=hold-1e-7 && maxGap<=hold/2;
    const type = !ready?'incomplete':events.length>1?'multiple':!events.length?'none':
      events[0].start<1e-6?'coldStart':Math.abs(samples[0].c-steady)>limit?'hotStart':'sandwich';
    return {type,events,min,max,minTime,maxGap,steady,wholeLiters:total,untilLiters,coldSeconds:sum('seconds'),
      coldLiters:sum('liters'),excessKJ:sum('excessKJ'),highSeconds,
      stableFrom:ready?stableFrom:null,end,measuredFlow:samples.every(x=>x.q!==undefined)};
  }
  // Feed the observed cold portion into the same abstract storage models.
  // The counterfactual assumes the device does not modify the measured flow.
  // Ignore positive spikes as a heat source and analyze them separately.
  function replay(samples, {steady,flow,limit=2}, summary=null) {
    const r=summary||analyze(samples,{steady,flow,limit});
    const skip=message=>({available:false,message});
    if (r.type!=='sandwich' || r.highSeconds>0) return skip('Replay requires a single complete dip without an excursion above the comparison band.');
    if (limit!==2) return skip('Buffer replay uses the 2 °C study criterion.');
    if (r.maxGap>1+1e-8) return skip('Replay requires sampling at least once per second.');
    const dt=0.05, n=Math.ceil(r.end/dt-1e-9);
    const deficits=new Float64Array(n),rates=new Float64Array(n);
    let j=0;
    for (let i=0;i<n;i++){
      const t=Math.min(r.end,(i+.5)*dt);
      while (j<samples.length-2 && t>samples[j+1].t) j++;
      const a=samples[j],b=samples[j+1],z=(t-a.t)/(b.t-a.t);
      rates[i]=(a.q??flow)+((b.q??flow)-(a.q??flow))*z;
      deficits[i]=Math.max(0,steady-a.c-(b.c-a.c)*z);
    }
    const line={flow:samples.at(-1).q??flow,dt,deficits,rates};
    const results=['direct','mixed','hybrid'].map(kind=>{
      const {peak,timeOutside,exceed,residualKJ}=S.run(line,{...S.demoDevice,kind,extend:true});
      return {kind,peak,timeOutside,exceed,residualKJ};
    });
    return {available:true,dt,results};
  }
  function inspect(samples,options){
    const {keepFlow,pause,steady,flow,limit=2}=options;
    const stats=analyze(samples,options);
    const result={stats,replay:replay(samples,options,stats),comparison:null,uncertainty:null};
    if (pause===undefined && keepFlow===undefined) return result;
    if (pause===undefined || keepFlow===undefined) throw Error('Supply both a pause and a steady fixture flow.');
    S.check('Pause',pause,0,3600);
    S.check('Uninterrupted flow',keepFlow,.1,60);
    if (!result.replay.available) return result;
    result.comparison=S.comparePause({pause,keepFlow,...stats});
    // A common relative offset of +/-0.5 K in the cold cutoff changes the
    // integrated volume. Do not imply precision if the tail can be truncated.
    const lo=analyze(samples,{...options,limit:limit+.5});
    const hi=analyze(samples,{...options,limit:limit-.5});
    if ([lo,hi].every(x=>['sandwich','none'].includes(x.type) && !x.highSeconds)){
      result.uncertainty=S.uncertainty({pause,keepFlow,lowCold:lo.coldLiters,highThrough:hi.untilLiters});
      result.uncertainty.thresholdError=.5;
    }
    return result;
  }
  const api={parse,analyze,replay,inspect};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Readings=api;
})(globalThis);
