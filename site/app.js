'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const S=globalThis.Sandwich,R=globalThis.Readings,Source=globalThis.Source,D=globalThis.Delay;
  const examples=/*EXAMPLES*/;
  const colors={ink:'#132f40',soft:'#49616e',rule:'#cbd6d8',green:'#006a5d',warm:'#9f480e',cold:'#155da1'};
  const {ink,soft,rule,green,warm,cold}=colors;
  const fmt=(x,d=1)=>Number(x).toFixed(d);
  const units=(v,unit,d=1)=>fmt(v,d)+' '+unit;
  const l=v=>units(v,'L',2),deg=v=>units(v,'°C',2),sec=v=>units(v,'s');
  const short=x=>String(+fmt(x,2));
  const label=id=>document.querySelector('label[for="'+id+'"]').textContent;
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const html=(id,markup)=>{$(id).innerHTML=markup};
  const show=(id,t)=>{$(id).hidden=!t};
  function n(id){
    const p=$(id);
    if(p.validity.stepMismatch)throw Error(label(id)+' accepts steps of '+p.step+' from '+p.min+'.');
    if(!p.validity.valid || !Number.isFinite(p.valueAsNumber))
      throw Error(label(id)+' must be between '+p.min+' and '+p.max+'.');
    return p.valueAsNumber;
  }
  const msg=(id,x='')=>{$(id).textContent=x};
  const head=(a,s,style='')=>`<div class="answer ${style}"><h3>${a}</h3><p>${s}</p></div>`;
  const note=s=>`<p class="note">${s}</p>`;
  const table=(headers,rows)=>'<table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr><th scope="row">'+row[0]+'</th>'+row.slice(1).map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  function download(filename,body,type){
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type}));
    a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function guarded(fn,error,clear=[],button=null){
    if(button)$(button).disabled=true;
    msg(error);
    try{fn();if(button)$(button).disabled=false}
    catch(e){for(const id of clear)html(id,'');msg(error,e.message)}
  }
  const opening=(w,h,title)=>`<svg role="img" aria-label="${esc(title)}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">`;
  const text=(x,y,str,c=soft,align='middle',size=13,weight=500)=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="${align}" font-size="${size}" font-weight="${weight}">${esc(str)}</text>`;
  const line=(a,b,c,d,stroke=rule,dash='')=>`<path d="M${a} ${b} L${c} ${d}" fill="none" stroke="${stroke}" stroke-width="1" stroke-dasharray="${dash||'none'}"/>`;
  const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${Math.max(w,0)}" height="${h}" fill="${c}"/>`;
  function timeline(a,start,duration){
    const w=Math.max(282,$('timeChart').clientWidth),end=a.end;
    const lead=duration?start:0,total=duration?end+Math.max(8,.3*end):Math.max(20,start);
    const x=t=>t/total*(w-4)+2,lh=x(lead),rh=x(duration?end:0);
    let g=opening(w,98,duration?'Warm for '+sec(start)+', cold for '+sec(duration)+', warm again after '+sec(end):'No reported dip');
    g+=rect(2,27,w-4,34,'#f6dbb7');
    if(duration){
      g+=rect(lh,27,rh-lh,34,'#afd9f7');
      if(lh>65)g+=text((lh+2)/2,49,'Warm',warm,'middle',14,650);
      if(rh-lh>57)g+=text((rh+lh)/2,49,'Cold',cold,'middle',14,650);
      if(w-rh>64)g+=text((w+rh)/2,49,'Warm',warm,'middle',14,650);
      g+=line(lh,19,lh,66,cold)+line(rh,25,rh,72,cold);
      g+=text(Math.max(26,lh),14,short(start)+' s',cold,'middle',14,650);
      if(rh>85)g+=text(rh,88,short(end)+' s',cold,'middle',14,650);
      else g+=text(83,88,short(end)+' s',cold,'start',14,650);
    }else g+=text(w/2,49,'No dip',warm,'middle',14,650);
    g+=text(2,88,'0 s',soft,'start')+(w-rh>72?text(w-2,88,'Time',soft,'end'):'');
    html('timeChart',g+'</svg>');
  }
  function bars(rows){
    const top=Math.max(...rows.map(x=>x[1]),.001);
    return '<div class="bars">'+rows.map(([name,v,c])=>
      `<div class="barLabel"><span>${name}</span><strong>${l(v)}</strong></div><div class="bar"><span style="width:${Math.max(0,100*v/top)}%;background:${c}"></span></div>`).join('')+'</div>';
  }
  // Retain local extremes in every screen column, including short spikes.
  function vertices(series,N,X,Y){
    const len=series.y.length,stride=Math.max(1,Math.floor(len/N));
    const point=i=>fmt(X(series.t?series.t[i]:series.dt*(i+.5)),2)+' '+fmt(Y(series.y[i]),2);
    let d='M'+point(0);
    for(let i=0;i<len;i+=stride){
      const stop=Math.min(i+stride,len);let lo=i,hi=i;
      for(let j=i+1;j<stop;j++){
        if(series.y[j]<series.y[lo])lo=j;
        if(series.y[j]>series.y[hi])hi=j;
      }
      d+='L'+point(Math.min(lo,hi));
      if(lo!==hi)d+='L'+point(Math.max(lo,hi));
    }
    return d+'L'+point(len-1);
  }
  function plot(width,lines,end,steady=null,caption='Temperature history'){
    const w=Math.max(282,width),h=w<460?213:238,top=19,bottom=h-34,lhs=w<460?44:52,rhs=w-12;
    let low=0,high=3;
    for(const s of lines)for(const d of s.y){low=Math.min(low,d);high=Math.max(high,d)}
    const min=Math.floor(low),max=Math.ceil(high-1e-8),X=t=>lhs+t*(rhs-lhs)/end,Y=d=>top+(d-min)*(bottom-top)/(max-min);
    let g=opening(w,h,caption)+rect(lhs,Y(0),rhs-lhs,Y(2)-Y(0),'#e1f0e9');
    const labels=[];
    for(const d of [2,min,max,0,Math.round((min+max)/2)]){
      if(labels.some(v=>Math.abs(Y(d)-Y(v))<20))continue;
      labels.push(d);
      g+=line(lhs,Y(d),rhs,Y(d),d===2?green:rule,d===2?'5 4':'');
      g+=text(lhs-7,Y(d)+4,short(steady===null?d:steady-d)+'°',d===2?green:soft,'end',12);
    }
    const count=w<380?2:w<500?3:5;
    for(let j=0;j<=count;j++){
      const t=j*end/count,k=X(t);
      g+=line(k,bottom+2,k,bottom+7,soft);
      g+=text(k,bottom+25,short(t)+' s',soft,j===count?'end':j===0?'start':'middle',12);
    }
    for(const s of lines)g+=`<path d="${vertices(s,w*2,X,Y)}" fill="none" stroke="${s.c}" stroke-width="2.65" stroke-linejoin="round" stroke-linecap="round"${s.dash?' stroke-dasharray="'+s.dash+'"':''}/>`;
    const legend=lines.length<2?'':'<div class="legend">'+lines.map(s=>`<span style="color:${s.c}"><i class="swatch"></i>${s.name}</span>`).join('')+'</div>';
    return legend+g+'</svg>';
  }
  let afterPreheat=false,curveExport=null,readExport=null,readSource='Synthetic',loadId=0;
  function verdict(d){
    const desc=d.choice==='keep'?'The steady stream uses less water in both comparisons.':
      d.choice==='stop'?'Shutting off uses less water in both comparisons.':
      d.choice==='tie'?'The two options tie.':'It depends on how much of the first warm water you use.';
    const range=Math.abs(d.shortBreak-d.longBreak)<1e-6?'The break-even pause is '+sec(d.shortBreak)+'.':
      'The break-even pause is '+sec(d.shortBreak)+' if only the cold part goes unused, or '+sec(d.longBreak)+' if you avoid the entire stream through the dip.';
    return head(desc,range,d.choice==='depends'||d.choice==='tie'?'neutral':'');
  }
  function home(){
    const first=afterPreheat;
    $('restart').setAttribute('aria-pressed',String(!first));$('preheat').setAttribute('aria-pressed',String(first));
    show('pauseInputs',!first);show('keepFields',$('separate').checked);
    msg('timelineTitle',first?'First draw after preheat':'After reopening');
    const scope=$('household');
    scope.querySelector('h1').textContent=first?'Why is the first draw still cold?':'Should the water keep running?';
    scope.querySelector('.intro').innerHTML=first?'A warm pipe can deliver the first water while a cooler pulse travels behind it. Compare what happens at the <strong>shower outlet</strong> after preheating.':'Compare a brief pause with the water you would let run past you after restarting. Use the <strong>total flow at the shower</strong>. Panel readings may cover only one branch.';
    guarded(()=>{
      const flow=n('hFlow'),start=n('hStart'),duration=n('hWidth'),pause=first?0:n('hPause');
      const keepFlow=first||!$('separate').checked?flow:n('hKeep');
      const a=S.account({flow,start,duration,pause,keepFlow});
      timeline(a,start,duration);
      const data=[['Only the cold part',a.cold,cold],['All water through the dip',a.through,ink]];
      if(!first)data.unshift(['Keep flowing for '+short(pause)+' s',a.keep,green]);
      let result=bars(data);
      if(!duration)result+=head('There is no reported dip.','A continuous pause flow would use extra water. Verify against several complete draws.','neutral');
      else if(!start)result+=head('Cold from first flow.','This resembles a cold start. Check the preheat coverage and compare the near and far fixtures separately.','amber');
      else if(first)result+=head('A warm start can hide a later dip.','The first '+l(a.first)+' are warm in this illustration. Leaving the tap closed may leave the pulse in the pipe. Check that the preheat cycle covers this branch and ask service about the transition to a normal draw.','neutral');
      else {
        const decision=S.comparePause({pause,keepFlow,coldLiters:a.cold,untilLiters:a.through});
        result+=verdict(decision);
        result+=note('Assumes stable uninterrupted flow and the same useful washing volume. For a brief, attended pause only. Shut off for longer breaks. No fuel savings are implied.');
      }
      html('waterOutput',result);
    },'homeError',['timeChart','waterOutput']);
  }
  function scale(){
    try{
      const r=S.scaling(n('scaleQ1'),n('scaleT1'),n('scaleQ2'),n('scaleT2'));
      const names={volume:'The fixed-volume prediction fits.',time:'The fixed-time prediction fits.',both:'Both predictions fit.',neither:'Neither simple prediction fits.'};
      html('scaleOut','<strong>'+names[r.result]+'</strong> Predicted time B is '+sec(r.t)+' for constant time or '+sec(r.v)+' for constant volume. Assumed errors are ±1 s and ±3% per flow reading. '+(r.distinguishable?'The predicted ranges separate.':'The predicted ranges overlap once timing error is included.')+' This cannot identify a component fault.');
    }catch(e){msg('scaleOut',e.message)}
  }
  function loop(){
    if(!$('loopDetails').open)return;
    try{
      const p={flow:7.5,cold:16,dt:.05,seconds:300,pipe:n('lPipe'),capacity:n('lMass'),delay:n('lPower')};
      const q=n('lReturn');
      const data=[[0,0,'No return',cold],[q,0,'Fixed power',warm],[q,1,'Adjusted power',green]].map(([returnFlow,compensate,name,c])=>{
        const arg={...p,returnFlow,compensate};
        const obs=Source.observe(arg),s=Source.simulate(arg);
        return {name,c,obs,y:s.deficits,dt:p.dt};
      });
      const end=Math.min(300,Math.max(80,Math.ceil((Math.max(...data.map(s=>s.obs.last||0))+15)/20)*20));
      const lines=data.map(s=>({...s,y:s.y.subarray(0,Math.round(end/p.dt))}));
      html('loopOutput','<div class="plot">'+plot($('loopOutput').clientWidth,lines,end,40,'Simulated shower temperature with and without extra return flow')+'</div>'+
        table(['Power model','Dips','Peak drop','Below band'],data.map(({name,obs})=>[name,obs.episodes,deg(obs.peak),sec(obs.width)]))+
        note('Counts cover 300 s. The plot shows '+end+' s. A return can bring a second dip under fixed power. This comparison assumes constant flow and an ideal loop.'));
    }catch(e){msg('loopOutput',e.message)}
  }

  function buffers(){
    curveExport=null;
    const again=$('again').checked;show('gapFields',again);
    guarded(()=>{
      const p={flow:n('bFlow'),duration:n('bDuration'),start:15,drop:n('bDepth'),dt:.05,repeats:again?2:1,gap:again?n('bGap'):0};
      const device={...S.demoDevice,size:n('bSize'),delay:n('bDelay')};
      const bounds=S.bounds(p),passive=D.lowerBound(p);
      const tail=Math.max(80,Math.min(420,Math.ceil(bounds.recovery*1.4)));
      const input=S.scenario({...p,tail});
      const end=input.deficits.length*p.dt;
      const lines=['direct','mixed','hybrid'].map((kind,i)=>{
        const opt={...device,kind};
        const metric=S.run(input,{...opt,extend:true});
        const run=S.run(input,opt,true);
        return {name:['Direct','Mixed','Hybrid'][i],c:[cold,warm,green][i],metric,y:run.out,dt:p.dt};
      });
      html('bufferChart',plot($('bufferChart').clientWidth,lines,end,null,'Temperature drop from steady delivery, in degrees Celsius'));
      const count=lines.slice(1).filter(s=>s.metric.peak<=2+1e-8);
      const answer=count.length===2?'Both stores stay within 2 °C.':count.length===0?'Both stores go beyond 2 °C.':
        'Only the '+count[0].name.toLowerCase()+' store stays within 2 °C.';
      const extendsPast=lines.some(s=>(s.metric.last||0)>end+1e-8);
      html('bufferSummary',table(['Path','Peak drop','Over 2 °C','Excess'],lines.map(({name,metric:m})=>[name,deg(m.peak),units(m.timeOutside,'s',2),units(m.exceed,'K·s')]))+
        head(answer,'Excess integrates only the drop beyond 2 °C. The plot shows '+short(end)+' s. '+(extendsPast?'At least one excursion lasts beyond the plot. ':'')+'The table follows the remaining recovery as needed.',count.length?'':'amber'));
      html('ideal',table(['Ideal model','Effective volume'],[
        ['Selective exchange',l(bounds.ideal)],['Fixed delay distribution',l(passive)],['Fully mixed chamber',l(bounds.mixed)]])+
        '<p>At '+short(p.flow)+' L/min this pulse carries '+l(S.liters(p.flow,p.duration))+'. '+
        (bounds.ideal?'To stay within 2 °C, at least <strong>'+units(bounds.useful,'kJ')+'</strong> must be supplied or deferred. If deferred, clearing it at the same flow and at most a 2 °C drop takes at least <strong>'+sec(bounds.recovery)+'</strong> after the pulse.':'Its depth is already inside the 2 °C band.')+
        ' These ideal lower limits assume a fully warm start, no loss and no response lag. They are not product sizes.</p>');
      curveExport={lines,end,p,device};
    },'bufferError',['bufferChart','bufferSummary','ideal'],'saveCurves');
  }
  function saveCurves(){
    if(!curveExport)return;
    const {lines,p}=curveExport;
    const csv=['mid_s,direct_drop_K,mixed_drop_K,hybrid_drop_K'];
    for(let i=0;i<lines[0].y.length;i++)csv.push([fmt((i+.5)*p.dt,3),...lines.map(s=>fmt(s.y[i],6))].join(','));
    download('simulated-curves.csv',csv.join('\n')+'\n','text/csv');
  }
  const types={sandwich:'One cold dip',multiple:'Multiple cold dips',none:'No cold dip found',
    incomplete:'Incomplete or coarse record',coldStart:'Cold at first flow',hotStart:'Hot at first flow'};
  function renderRecord(a){
    const {stats:s,comparison:d,uncertainty:u,replay}=a;
    msg('readTitle',types[s.type]);
    const tooHot=s.highSeconds>0;
    let body=tooHot?head('Above the upper band for '+sec(s.highSeconds)+'.','Check the hot excursion independently. Stop testing if temperatures are unpredictable. The reader suppresses comparisons for this record.','amber'):'';
    body+=table(['Minimum','Maximum','Cold time','Cold water'],[[deg(s.min),deg(s.max),sec(s.coldSeconds),l(s.coldLiters)]]);
    if(s.events.length){
      const visible=s.events.slice(0,8);
      body+=table(['Cold dip','Starts','Ends','Volume'],visible.map((e,i)=>[String(i+1),sec(e.start),sec(e.end),l(e.liters)]));
      if(visible.length<s.events.length)body+=note('First 8 of '+s.events.length+' dips shown. The export includes every event.');
    }
    body+=note((s.measuredFlow?'Flow column used.':'Using a constant fallback flow.')+' The record spans '+sec(s.end)+'. The energy deficit below the lower band is '+units(s.excessKJ,'kJ')+'.');
    if(d){
      body+=verdict(d);
      body+=note('Flowing during the pause uses '+l(d.maintain)+'. Avoiding all water through the dip uses '+l(s.untilLiters)+'.');
      if(u){
        const conclusion=u.choice==='keep'?'Still favors steady flow.':u.choice==='stop'?'Still favors shutoff.':'No clear winner across these errors.';
        body+=note('Restart minus continuous use ranges from '+l(u.low)+' to '+l(u.high)+' across the two habits with ±0.5 °C cutoff, ±5% flow and ±1 s pause errors. '+conclusion);
      }else body+=note('The classification is sensitive to small cutoff changes. The uncertainty comparison is withheld.');
    }else if(s.type==='sandwich'&&!tooHot){
      body+=note('From the start through this dip, '+l(s.untilLiters)+' passed the fixture.');
    }
    if(replay.available){
      body+='<h3>Hypothetical replay at the fixture</h3>'+table(['Model','Peak drop','Over 2 °C'],replay.results.map(r=>[r.kind==='direct'?'Input':r.kind==='mixed'?'6 L mixed':'6 L hybrid',deg(r.peak),units(r.timeOutside,'s',2)]))+
        note('This uses the study’s default stores, independent of edits on the Buffers tab. The measured flow is imposed, with no change to the heater.');
    }else{
      const reason=s.type==='incomplete'?'Include the full recovery and at least 5 s in band. The gap between readings must be at most 2.5 s.':
        s.type==='multiple'?'Record a longer tail and compare separate draws at stable flow.':
        s.type==='none'?'The recorded stream never crossed the lower threshold.':
        s.type==='coldStart'?'This stream started cold. Check the warm-up coverage separately.':replay.message;
      body+=note(reason+' Pause comparison and storage replay are unavailable.');
    }
    html('readSummary',body);
  }
  function reader(){
    readExport=null;
    const restart=$('rRestart').checked;
    show('readPause',restart);show('fallback',true);
    msg('origin',readSource);msg('readTitle','Trace');
    if(!$('raw').value.trim()){
      html('readSummary',note('Open a CSV or choose a synthetic example.'));html('readerChart','');msg('readError');
      $('saveReport').disabled=true;return;
    }
    guarded(()=>{
      const raw=$('raw').value;
      if(raw.length>5*1024**2)throw Error('Use a record under 5 MiB.');
      const rows=R.parse(raw),fallback=rows[0].q===undefined;
      show('fallback',fallback);
      const params={steady:n('rSteady'),...(fallback?{flow:n('rFlow')}:{}),...(restart?{pause:n('rPause'),keepFlow:n('rKeep')}:{})};
      const a=R.inspect(rows,params);
      const series={t:rows.map(p=>p.t),y:rows.map(p=>params.steady-p.c),c:cold};
      html('readerChart',plot($('readerChart').clientWidth,[series],a.stats.end,params.steady,'Recorded temperature in degrees Celsius against elapsed time'));
      renderRecord(a);
      readExport={source:readSource,settings:{...params,limit:2,hold:5},unitGuide:'Volumes L, times s, flows L/min, temperatures °C, excess kJ, replay integral K·s',
        scope:'One record. No guarantee of future temperature. The buffer replay is hypothetical.',...a};
    },'readError',['readerChart','readSummary'],'saveReport');
  }
  function sample(key){
    ++loadId;
    $('upload').value='';
    $('example').value=key;
    $('raw').value=Object.hasOwn(examples,key)?examples[key]:'';
    readSource=key?'Synthetic':'No record';
    reader();
  }
  async function openFile(){
    const f=$('upload').files[0];if(!f)return;
    const id=++loadId;
    $('example').value='';$('raw').value='';
    readSource='Reading…';reader();
    try{
      if(f.size>5*1024**2)throw Error('Use a file under 5 MiB.');
      const data=await f.text();
      if(id!==loadId)return;
      $('raw').value=data;readSource='Local file';reader();
    }catch(e){
      if(id===loadId){readSource='No record';reader();msg('readError',f.size>5*1024**2?'Use a file under 5 MiB.':'Could not read the file. Try a plain text CSV.')}
    }finally{if(id===loadId)$('upload').value=''}
  }
  function current(){const h=location.hash.slice(1);return ['reader','buffers'].includes(h)?h:'household'}
  function render(){
    if(current()==='reader')reader();
    else if(current()==='buffers')buffers();
    else{home();scale();loop()}
  }
  function switchPage(){
    const active=current();
    document.querySelectorAll('section.page').forEach(el=>{el.hidden=el.id!==active});
    for(const a of document.querySelectorAll('nav a')){
      if(a.getAttribute('href')==='#'+active)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    render();
  }
  function reset(){
    const panel=$(current());
    for(const e of panel.querySelectorAll('input')){
      if(e.type==='checkbox')e.checked=e.defaultChecked;
      else if(e.type!=='file')e.value=e.defaultValue;
    }
    if(current()==='household'){afterPreheat=false;for(const d of panel.querySelectorAll('details'))d.open=false}
    if(current()==='reader')sample('single');
    render();
  }
  $('workspace').addEventListener('input',e=>{
    if(e.target.id==='upload'||e.target.id==='example')return;
    if(e.target.id==='raw'){++loadId;readSource=$('raw').value.trim()?'Edited locally':'No record';$('example').value=''}
    render();
  });
  $('preheat').onclick=()=>{afterPreheat=true;home()};
  $('restart').onclick=()=>{afterPreheat=false;home()};
  $('example').onchange=()=>sample($('example').value);
  $('upload').onchange=openFile;
  $('clear').onclick=()=>{sample('');$('raw').focus()};
  $('reset').onclick=reset;
  $('guide').onclick=()=>{const open=$('chinese').hidden;show('chinese',open);$('guide').setAttribute('aria-expanded',String(open))};
  $('loopDetails').ontoggle=loop;
  $('saveCurves').onclick=saveCurves;
  $('saveReport').onclick=()=>{if(readExport)download('draw-analysis.json',JSON.stringify(readExport,null,2)+'\n','application/json')};
  window.addEventListener('hashchange',()=>{switchPage();if(location.hash!=='#workspace')window.scrollTo(0,0)});
  let resize=0;
  window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(render,100)});
  $('raw').value=examples.single;
  switchPage();
})();
