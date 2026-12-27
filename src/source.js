/* Lumped water-side heat exchanger and dedicated, positive return.
 * All internal and pipe temperatures start at steady. Power in kW is
 * net heat reaching the water-side node. No burner or appliance controls.
 */
(function (root) {
  'use strict';
  const S=typeof module==='object'&&module.exports ? require('./physics') : root.Sandwich;

  function simulate({flow=8,returnFlow=0,pipe=2,returnPipe=pipe,delay=5,
      cold=15,steady=40,ambient=20,capacity=9.5,loss=0.013,gain=0,maxKW=25,
      compensate=1,dt=.05,seconds=240}={}) {
    for(const [key,x,lo,hi] of [
      ['Draw',flow,.1,60],['Return',returnFlow,0,40],['Supply volume',pipe,0,100],
      ['Return volume',returnPipe,0,100],['Delay',delay,0,600],['Time step',dt,.005,.25],
      ['Duration',seconds,10,1200],['Feedback',gain,0,2],['Thermal mass',capacity,.1,50],
      ['Return compensation',compensate,0,1],['Inlet temperature',cold,0,steady],
      ['Steady temperature',steady,1,80],['Ambient',ambient,0,50],
      ['Heat loss',loss,0,1],['Net power cap',maxKW,0,100]
    ]) S.check(key,x,lo,hi);
    const qs=S.CP*flow/60,qr=S.CP*returnFlow/60;
    const K=qs+qr+loss, base=qs*cold+loss*ambient;
    const need=qs*(steady-cold)+loss*(steady-ambient);
    const toTap=Math.round(60*pipe/(flow+returnFlow)/dt);
    const loopLag=returnFlow ? Math.max(1,toTap+Math.round(60*returnPipe/returnFlow/dt)) : 0;
    const n=Math.ceil(seconds/dt),outlet=new Float64Array(n),deficits=new Float64Array(n);
    const alpha=-Math.expm1(-K*dt/capacity), meanFactor=alpha*capacity/(K*dt);
    let t=steady,net=0,delivered=0;
    for(let i=0;i<n;i++){
      const ret=returnFlow&&i>=loopLag ? outlet[i-loopLag] : steady;
      const p=(i+.5)*dt<delay ? 0 : Math.min(maxKW,Math.max(0,
        need + gain*(steady-t) + compensate*qr*(steady-ret)));
      const equilibrium=(p+base+qr*ret)/K;
      // Exponential solution and exact interval mean for piecewise-constant forcing.
      outlet[i]=equilibrium+(t-equilibrium)*meanFactor;
      t+=alpha*(equilibrium-t);
      deficits[i]=i<toTap?0:steady-outlet[i-toTap];
      net+=dt*(p-need+loss*(steady-outlet[i]));
      delivered-=dt*qs*deficits[i];
    }
    // Temperatures are measured relative to an initially warm circuit.
    let stored=capacity*(t-steady);
    for(let i=Math.max(0,n-toTap);i<n;i++) stored+=dt*(qs+qr)*(outlet[i]-steady);
    if(qr) for(let i=Math.max(0,n-loopLag);i<n-toTap;i++) stored+=dt*qr*(outlet[i]-steady);
    return {flow,dt,deficits,outlet,steadyKW:need,feasible:need<=maxKW && need>=0,
      transit:toTap*dt,roundTrip:returnFlow?loopLag*dt:null,
      residualKJ:net-delivered-stored,netKJ:net,deliveredKJ:delivered,storedKJ:stored};
  }
  function observe(params,limit=2){
    const line=simulate(params),z=S.run(line,{limit});
    let episodes=0;
    for(let i=0;i<line.deficits.length;i++){
      if(line.deficits[i]>limit+1e-9&&(!i||line.deficits[i-1]<=limit+1e-9))episodes++;
    }
    return {onset:z.first,width:z.timeOutside,peak:z.peak,excess:z.exceed,last:z.last,episodes,
      endError:line.deficits.at(-1),transit:line.transit,roundTrip:line.roundTrip,
      residualKJ:line.residualKJ,feasible:line.feasible};
  }
  const api={simulate,observe};
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.Source=api;
})(globalThis);
