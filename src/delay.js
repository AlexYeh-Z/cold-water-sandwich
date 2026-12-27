(function(root){
'use strict';
// Passive equal-weight superposition of lossless plug delays. This is a
// residence-time distribution experiment, not an installation diagram.
const S=typeof module==='object'&&module.exports ? require('./physics') : root.Sandwich;
function lowerBound({flow,duration,drop,limit=2}){
 S.check('Flow',flow,.1,60);S.check('Width',duration,.01,600);
 S.check('Drop',drop,0,90);S.check('Threshold',limit,.01,60);
 if(drop<=limit)return 0;
 const f=limit/drop, n=Math.ceil(drop/limit)-1;
 return S.liters(flow,duration)*(n-f*n*(n+1)/2);
}
// A discrete measure attaining the ideal fixed-delay bound. Every point
// represents a fraction of draw flow delayed by a volume coordinate.
function optimum(p){
 const size=lowerBound(p), {flow,duration,drop,limit=2}=p;
 if(!size)return [{fraction:1,shiftL:0}];
 const f=limit/drop,n=Math.ceil(drop/limit)-1,volume=S.liters(flow,duration);
 return Array.from({length:n+1},(_,i)=>({fraction:i<n?f:1-n*f,shiftL:i*volume}));
}
function stepPeak(points,p){
 const {flow,duration,drop}=p;
 lowerBound(p); // validate input
 const span=S.liters(flow,duration);
 if(!points.length||points.some(x=>!Number.isFinite(x.fraction)||x.fraction<0||
     !Number.isFinite(x.shiftL)||x.shiftL<0)||Math.abs(points.reduce((a,x)=>a+x.fraction,0)-1)>1e-8)
   throw Error('A positive unit-mass distribution is required');
 const sorted=points.slice().sort((a,b)=>a.shiftL-b.shiftL);
 let at=0,mass=0,peak=0;
 for(const point of sorted){
   mass+=point.fraction;
   while(point.shiftL-sorted[at].shiftL>=span-1e-10)mass-=sorted[at++].fraction;
   peak=Math.max(peak,mass*drop);
 }
 return peak;
}
function paths({flow,start=0,duration,edge=0,shape='linear',drop,repeats=1,gap=0,
               initial=0,usable=1,size,n,limit=2}){
 if(shape!=='linear'||!Number.isInteger(n)||n<2||n>512)throw Error('Only linear ramps with 2 to 512 components are supported');
 S.check('Flow',flow,.1,60);S.check('Duration',duration,.01,600);
 S.check('Nominal volume',size,0,1e3);S.check('Usable fraction',usable,.01,1);
 S.check('Ramp fraction',edge,0,.5);S.check('Initial deficit',initial,0,90);
 S.check('Drop',drop,0,90);S.check('Threshold',limit,.01,60);
 S.check('Start',start,0,600);S.check('Gap',gap,0,1800);
 if(!Number.isInteger(repeats)||repeats<1||repeats>20)throw Error('Invalid count');
 const spacing=size*usable*120/flow/(n-1);
 const fraction=1/n, ramp=duration*edge, amplitude=drop*fraction;
 const events=[];
 const knot=(time,jump,slope)=>events.push({time,jump,slope});
 for(let i=0;i<n;i++){
   const delay=i*spacing;
   if(initial)knot(delay,-initial*fraction,0);
   for(let j=0;j<repeats;j++){
     const t=delay+start+j*(duration+gap);
     if(ramp>1e-8){
       const speed=amplitude/ramp;
       knot(t,0,speed);knot(t+ramp,0,-speed);knot(t+duration-ramp,0,-speed);knot(t+duration,0,speed);
     }else{ knot(t,amplitude,0);knot(t+duration,-amplitude,0) }
   }
 }
 events.sort((a,b)=>a.time-b.time);
 let x=initial,slope=0,t=0,peak=0,timeOutside=0,exceed=0,integral=0;
 for(let i=0;i<events.length;){
   const here=events[i].time, dt=here-t;
   if(dt>1e-9){
     const y=x+slope*dt;
     peak=Math.max(peak,x,y);
     integral+=dt*(x+y)/2;
     const upper=Math.max(x,y)-limit,lower=Math.min(x,y)-limit;
     if(upper>1e-8){
       if(lower>=-1e-8){timeOutside+=dt;exceed+=dt*(upper+Math.max(0,lower))/2}
       else {const length=dt*upper/(upper-lower);timeOutside+=length;exceed+=length*upper/2}
     }
     x=y;
   }
   while(i<events.length&&events[i].time<=here+1e-9){
    x+=events[i].jump;slope+=events[i].slope;i++;
   }
   t=here;
 }
 const inKJ=S.CP*flow/60*drop*(duration-ramp)*repeats;
 const outKJ=S.CP*flow/60*integral;
 const residualKJ=inKJ+S.CP*size*usable*initial-outKJ;
 return {spacing,peak,timeOutside,exceed,residualKJ,inKJ,outKJ};
}
const api={lowerBound,optimum,stepPeak,paths};
if(typeof module==='object'&&module.exports) module.exports=api;
else root.Delay=api;
})(globalThis);
