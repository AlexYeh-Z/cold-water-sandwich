'use strict';
const S=require('../src/physics');
const D=require('../src/delay');
const Source=require('../src/source');
const {families,fixed}=require('../study/household');
const {P,num,box,line,pathD,circle,text,svg,save,result}=require('./art');
const {first,second}=require('./frames');
const width=1040;
const fmt=(x,d=1)=>x.toFixed(d),pct=(x,n)=>fmt(100*x/n)+'%';
const title=(s,sub)=>text(40,54,s,37,P.ink,400,'start',true)+text(41,92,sub,21,P.ink2);
function emit(name,h,heading,sub,body){
  save('figures/'+name+'.svg',svg(width,h,heading,sub,title(heading,sub)+body)+'\n');
}
function pause(){
  const h=result('household'),q=result('observation');
  const styles=[['keep','Keep flow',P.green],['depends','Depends or ties',P.muted],['stop','Stop flow',P.cold]];
  let b='';
  styles.forEach(([,name,c],i)=>{const x=[150,421,765][i];b+=box(x,127,24,19,c)+text(x+35,145,name,22,P.ink,700)});
  h.pause.forEach((r,j)=>{
    const y=186+j*70;
    b+=text(96,y+30,r.pause+' s',25,P.ink,700,'end');
    let x=144;
    for(const [k,,c] of styles){
      const v=r[k]+(k==='depends'?r.tie:0), w=842*v/r.n;
      if(w){
        b+=box(x,y,w,43,c);
        if(w>46)b+=text(x+w/2,y+30,v,23,k==='depends'?P.ink:P.white,700,'middle');
        else b+=text(k==='keep'?132:994,y+30,v,18,c,700,k==='keep'?'end':'start');
      }
      x+=w;
    }
  });
  b+=line(42,544,996,544)+text(42,581,'With measurement error, '+q.decisions[1].keep+' of 588 still favor keeping flow for a 10 s pause.',23,P.green,700);
  b+=text(42,618,'Same restart trace across pause lengths. Counts describe the grid, not homes.',21,P.ink2);
  emit('pauses',650,'Which option wastes less water?','588 modeled dips  ·  Count only the cold water, or all water through the last dip.',b.replaceAll(P.muted,'#c0ced4'));
}
function lineFigure(name,heading,sub,lines,options){
  const {tmax,dmax,tick,levels,note}=options;
  const x=t=>87+897*t/tmax,y=d=>190+283*d/dmax;
  let b=box(x(0),y(0),x(tmax)-x(0),y(2)-y(0),P.mint);
  lines.forEach(({c,label,pos},k)=>{
    const xx=pos||[95,386,697][k];
    b+=line(xx,139,xx+44,139,c,5)+text(xx+56,147,label,22,c,700);
  });
  levels.forEach(d=>{
    b+=line(x(0),y(d),x(tmax),y(d),d===2?P.green:P.grid,1.7,d===2?'6 5':'');
    b+=text(72,y(d)+7,(40-d)+'°',21,P.ink2,400,'end');
  });
  for(let u=0;u<=tmax+.001;u+=tick){
    b+=line(x(u),y(dmax)+7,x(u),y(dmax)+15,P.ink2,2)+text(x(u),y(dmax)+44,u+' s',20,P.ink2,400,'middle');
  }
  lines.forEach(({data,dt,c})=>{
    const step=Math.max(1,Math.floor(.13/dt)), pts=[];
    let prev=0;
    for(let i=0;i<data.length&&(i+.5)*dt<=tmax;i+=step){
      const t=i*dt;
      if(i&&Math.abs(prev-data[i])>2)pts.push('L'+num(x(t))+' '+num(y(prev)));
      pts.push((i?'L':'M')+num(x(t))+' '+num(y(data[i])));
      prev=data[i];
    }
    b+=pathD(pts.join(''),c,4.5);
  });
  b+=text(42,566,note,21,P.ink2);
  emit(name,597,heading,sub,b);
}
function traces(){
  const h=result('household'),r=result('buffers');
  const a=h.example.map((p,i)=>{
    const s=Source.simulate({...fixed,...p});
    return {data:s.deficits,dt:s.dt,label:p.flow+' L/min',c:[P.green,P.cold,P.warm][i]};
  });
  lineFigure('flow','A faster recovery can take more water','One modeled family  ·  A warm 2 L supply, a 5 s heating gap and no return flow.',a,
    {tmax:80,dmax:8,tick:10,levels:[0,2,4,6,8],note:'At 5 vs 10 L/min, recovery takes 48.1 vs 34.6 s and uses 4.01 vs 5.77 L.'});
  const b=[[0,0,'No return'],[6,0,'Return, fixed power'],[6,1,'Return, adjusted']].map(([returnFlow,compensate,label],i)=>{
    const s=Source.simulate({...fixed,...families().find(x=>x.family===77),flow:7.5,returnFlow,compensate});
    return {data:s.deficits,dt:s.dt,label,c:[P.cold,P.warm,P.green][i]};
  });
  lineFigure('loop','A return line can bring back a second dip','7.5 L/min at the outlet  ·  6 L/min of additional circulation in the two return cases.',b,
    {tmax:80,dmax:14,tick:10,levels:[0,2,6,10,14],note:'Family 77. Additional power to offset the cooler return eliminates the second excursion here.'});
  const input=S.scenario(r.demo);
  const v=['direct','mixed','hybrid'].map((kind,i)=>({data:S.run(input,{...S.demoDevice,kind},true).out,dt:input.dt,
    label:['Direct','Mixed, 6 L','Hybrid, 6 L'][i],c:[P.cold,P.warm,P.green][i]}));
  lineFigure('recovery','Watch the water after the cold pulse','18 s of colder water  ·  The green band extends 2 °C below a steady 40 °C.',v,
    {tmax:180,dmax:10,tick:30,levels:[0,2,4,6,8,10],note:'The hybrid releases its stored deficit gradually. Its outlet stays slightly cool during recharge.'});
  const failed=r.failure.input,step=r.plan.testDt,signal=S.scenario({...failed,dt:step,tail:120});
  const z=['direct','mixed','hybrid'].map((kind,i)=>({data:S.run(signal,{...failed,...r.picks.hybrid.best,kind},true).out,dt:step,
    label:['Direct','Mixed, 6 L','Hybrid, 6 L'][i],c:[P.cold,P.warm,P.green][i]}));
  lineFigure('failure','What happens when the warm reserve runs out?',
    'Test '+failed.id+'  ·  Largest hybrid excess in the test set. Temperatures use an illustrative 40 °C baseline.',z,
    {tmax:120,dmax:14,tick:20,levels:[0,2,6,10,14],note:'The reserve empties after '+fmt(r.failure.exhausted,2)+' s. The hybrid drops '+fmt(r.failure.worst.peak,2)+' °C and briefly runs colder than the mixed store.'});
}
function scores(){
  const r=result('buffers');
  let s='';
  const list=[['Mixed',1],['Delay paths',3],['Selective',2],['Hybrid',4]];
  for(const [i,[name,idx]] of list.entries()){
    const a=r.report[idx],y=173+i*88;
    s+=text(41,y+26,name,25,P.ink,700);
    for(const [j,k] of ['short','long'].entries()){
      const x=240+376*j,fill=j===0?P.cold:P.warm,w=262*a[k].strict/a[k].n;
      s+=box(x,y,262,33,'#dde6e9')+box(x,y,w,33,fill);
      s+=text(x+342,y+25,pct(a[k].strict,a[k].n),23,fill,700,'end');
    }
  }
  s+=text(240,139,'Short  ·  3–12 s',22,P.cold,700)+text(616,139,'Long  ·  15–36 s',22,P.warm,700);
  s+=line(40,502,1000,502)+text(40,542,'Each group contains 1,024 pulses. The selective design can miss the leading edge.',22,P.ink2);
  emit('comparison',580,'Which 6 L model limits the drop to 2 °C?','Held-out synthetic pulses  ·  One instant over the limit counts as a failure.',s);
}
function passive(){
  let b='';
  const x=t=>206+t*7.3;
  for(const [row,q] of [8,8.1].entries()){
    const y=152+185*row;
    const p={flow:q,drop:10,duration:18,n:5,size:4.8};
    const r=D.paths(p);
    b+=text(38,y+29,q.toFixed(1)+' L/min',24,P.ink,700)+text(38,y+67,'Peak '+r.peak.toFixed(0)+' °C',22,row?P.warm:P.green,700);
    for(let j=0;j<5;j++){
      const a=j*r.spacing;
      b+=box(x(a),y,18*7.3,51,j%2?P.ink2:P.cold);
      b+=text(x(a+9),y+34,String(j+1),24,P.white,700,'middle');
    }
    for(let j=1;j<5;j++){
      const a=j*r.spacing;
      if(row)b+=line(x(a),y-9,x(a),y+57,P.warm,4);
      else b+=line(x(a),y,x(a),y+51,P.paper,2);
    }
    b+=text(x(0),y+93,row?'The five copies overlap for 0.89 s in total.':'Five delayed copies just touch. Each contributes 2 °C.',22,P.ink2);
  }
  b+=line(40,475,997,475)+text(40,519,'A design covering up to 10 L/min needs at least 6 L in this ideal delay model.',23,P.ink2);
  emit('delay',553,'A small flow change can break a perfect split','An 18 s, 10 °C square dip  ·  A 4.8 L delay distribution sized for exactly 8 L/min.',b);
}
function figures(){
  save('figures/warm-start.svg',first(25)+'\n');save('figures/buffers.svg',second(33)+'\n');
  pause();traces();scores();passive();
}
if(require.main===module)figures();
module.exports={figures};
