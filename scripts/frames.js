'use strict';
// Both panels replay one square-pulse example over 60 seconds.
// Distances in the horizontal tube represent plug-flow transit time.
const S=require('../src/physics');
const {P,num,box,line,pathD,circle,text,svg}=require('./art');
const W=720,H=552,dt=.05;
const demo={flow:8,drop:10,duration:18,start:15,tail:180,dt};
const input=S.scenario(demo);
const curves=['direct','mixed','hybrid'].map(kind=>S.run(input,{...S.demoDevice,kind},true));
const colors=[P.cold,P.warm,P.green], labels=['Direct','Mixed','Hybrid'];
const x=t=>79+9.93*t,y=d=>300+d*17.8;
const at=(k,t)=>curves[k].out[Math.floor(t/dt+1e-6)];

// A stable, two-digit elapsed clock. Each glyph has its own centre even
// when the host renderer substitutes a proportional font. Half-second
// samples still move the cursor but never shift the unit or the title.
function heading(t,title,size){
  const [tens,ones]=String(Math.floor(t)).padStart(2,'0');
  return box(35,14,110,58,P.ink,11)
    +text(61,56,tens,41,P.white,700,'middle')
    +text(86,56,ones,41,P.white,700,'middle')
    +text(119,55,'s',31,'#bce4e0',700,'middle')
    +text(165,56,title,size,P.ink,400,'start',true);
}

function chart(t,all){
  let b=box(x(0),y(0),x(60)-x(0),y(2)-y(0),P.mint);
  for(const d of [0,2,6,10]){
    b+=line(x(0),y(d),x(60),y(d),d===2?P.green:P.grid,1.5,d===2?'6 5':'');
    b+=text(x(0)-11,y(d)+8,(40-d)+'°',23,P.ink2,400,'end');
  }
  for(const j of [0,15,30,45,60]){
    b+=line(x(j),y(10)+10,x(j),y(10)+18,P.soft,2);
    b+=text(x(j),y(10)+48,j+' s',22,P.ink2,400,'middle');
  }
  for(const i of (all?[0,1,2]:[0])){
    const pts=[[0,at(i,0)]];
    if(i===0)pts.push([15,0],[15,10],[33,10],[33,0],[60,0]);
    else for(let s=.25;s<=60;s+=.25)pts.push([s,at(i,s)]);
    const d=pts.map(([s,b],k)=>(k?'L':'M')+num(x(s))+' '+num(y(b))).join('');
    b+=pathD(d,colors[i],3,'none','opacity=".3"');
    b+=pathD(d,colors[i],all?5:6,'none','clip-path="url(#past)"');
  }
  b+=line(x(t),y(0)-10,x(t),y(10)+10,P.ink,2,'4 5');
  for(const i of (all?[0,1,2]:[0])) b+=circle(x(t),y(at(i,t)),7,colors[i],P.paper,2.5);
  return '<defs><clipPath id="past">'+box(x(0)-4,270,x(t)-x(0)+4,230,P.white)+'</clipPath></defs>'+b;
}
function heater(t){
  const hot=t>=18,draw=t<15||t>=33;
  const a=132,b=560,scale=(b-a)/15;
  const left=Math.max(0,Math.min(15,t-18)),right=Math.max(0,Math.min(15,t));
  let s=box(39,92,94,121,P.ink,12)+box(44,97,84,111,P.paper,8);
  s+=box(58,111,56,37,hot?P.pale:P.sky,5)+text(86,138,hot?'40°':'30°',22,hot?P.warm:P.cold,700,'middle');
  s+=line(62,173,110,173,P.ink,3)+line(62,183,110,183,P.ink,3);
  s+=box(a-4,122,b-a+9,50,P.ink)+box(a,127,b-a,40,P.sun);
  s+=box(a+scale*left,127,Math.max(0,scale*(right-left)),40,P.water);
  for(let j=0;j<12;j++){
    const shift=((t/15+j/12)%1)*(b-a);
    if(shift<11||shift>b-a-11)continue;
    s+=pathD(`M${num(a+shift-5)} 139l8 8-8 8`,P.ink,3);
  }
  const water=draw?P.sun:P.water;
  s+=pathD('M560 147 H588 Q621 147 621 176 V184',P.ink,50,'none','style="stroke-linecap:butt"');
  s+=pathD('M560 147 H588 Q621 147 621 176 V184',water,40,'none','style="stroke-linecap:butt"');
  s+=pathD('M571 200 Q621 148 671 200 Z',P.ink,5,P.paper)+line(569,203,673,203,P.ink,6);
  for(let j=-3;j<=3;j++){
    const d=(4*t+j*2+8)%8;
    s+=line(621+12*j,211+d,621+14*j,226+d,draw?P.warm:P.cold,4);
    s+=line(621+14*j,232+d,621+16*j,245+d,draw?P.warm:P.cold,4);
  }
  s+=text(346,107,'15 s in transit',23,P.ink2,700,'middle');
  s+=text(346,205,'8 L/min  ·  2 L along the path',22,P.ink2,400,'middle');
  s+=text(39,266,draw?'Warm at the shower':'Cold at the shower',29,draw?P.warm:P.cold,700);
  s+=text(494,266,draw?'40 °C':'30 °C',29,draw?P.warm:P.cold,700,'end');
  return s;
}
function first(t){
  const title='A warm start can fool you';
  let b=heading(t,title,39);
  b+=heater(t)+chart(t,false);
  return svg(W,H,title,'An ideal 18 s cold pulse moves through a warm supply line. The shower delivers warm water for 15 s, then drops by 10 °C until 33 s.',b);
}
function second(t){
  const title='Same dip, two ways to store heat';
  let b=heading(t,title,35);
  b+=text(38,99,'Temperature drop at the outlet',23,P.ink2,400);
  b+=text(681,99,'6 L buffers',23,P.ink2,700,'end');
  for(let i=0;i<3;i++){
    const yy=136+i*52,d=at(i,t);
    b+=text(39,yy+9,labels[i],27,colors[i],700);
    b+=box(155,yy-10,383,20,'#e3e9eb',4);
    if(d>.001)b+=box(155,yy-10,383*d/10,20,colors[i],Math.min(4,d*10));
    b+=text(681,yy+9,d.toFixed(1)+' °C',27,colors[i],700,'end');
  }
  b+=chart(t,true);
  return svg(W,H,title,'The unsmoothed dip reaches 10 K. At the same nominal volume the mixed compartment peaks near 4 K and the hybrid near 1.8 K. The first minute is shown.',b);
}
module.exports={W,H,first,second};
