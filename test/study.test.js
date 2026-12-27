'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {cases,evalSet,mixed,label,compare}=require('../study/util');
const {grids,plan,choose}=require('../study/buffers');
const S=require('../src/physics');
const h=require('../results/household.json');
const b=require('../results/buffers.json');
const r=require('../results/observation.json');
const info=require('../results/external.json');

function rows(name){
  const [headers,...data]=fs.readFileSync(path.join(__dirname,'..','results',name+'.csv'),'utf8').trimEnd().split('\n');
  const keys=headers.split(',');
  return data.map(line=>{
    const vals=line.split(',');
    assert.equal(vals.length,keys.length);
    return Object.fromEntries(keys.map((key,j)=>[key,vals[j]]));
  });
}

test('Household families have full coverage and do not count no-dip pairs as faster',()=>{
  const lines=rows('draws');
  assert.equal(lines.length,648);assert.equal(h.families,216);
  assert.equal(lines.filter(r=>+r.episodes).length,588);
  assert.equal(h.faster.both,180);assert.equal(h.faster.fasterMore,170);
  assert.equal(h.faster.throughBoth.higher,h.faster.both);
  assert.equal(h.reversal.throughBoth.lower,48);assert.equal(h.reversal.disappear,6);
  assert.equal(h.handoff.disappear,468);assert.equal(h.handoff.both,120);
  assert.ok(h.residualKJ<1e-6);assert.ok(h.convergence.every(v=>v.episodesChanged===0));
  assert.equal(h.horizon.changed,0);assert.equal(h.horizon.n,864);
});
test('Loop pulses, observation windows and return challenges are consistent',()=>{
  assert.deepEqual(h.returns.map(x=>x.multiple),[25,0,48,0]);
  assert.equal(r.timing.find(t=>!t.returnFlow&&t.wait===5).first,508);
  assert.equal(r.timing.find(t=>t.returnFlow===6&&!t.compensate&&t.wait===5).afterCold,46);
  assert.equal(r.instruments.find(t=>t.tau===5&&t.interval===1).tracesWithAnyMiss,69);
  assert.equal(rows('return-challenge').length,864);
  assert.deepEqual(b.loopChallenge.filter(t=>t.subset==='multiple').map(t=>t.hybrid),[21,43]);
});
test('All household counts share the correct denominator',()=>{
  for(const a of h.pause)assert.equal(a.n,a.keep+a.depends+a.stop+a.tie);
  for(const a of r.decisions){
    assert.equal(a.n,a.keep+a.stop+a.uncertain);
    const ref=h.pause.find(x=>a.pause===x.pause);
    assert.ok(a.keep<=ref.keep&&a.stop<=ref.stop);
  }
  assert.equal(h.pause.find(p=>p.pause===10).keep,465);
  assert.equal(r.decisions.find(p=>p.pause===10).keep,390);
});
test('Source report means are handled as row summaries and approximate volume proxies',()=>{
  assert.deepEqual([info.n,info.sooner,info.tied],[9,8,1]);
  assert.deepEqual(info.sensitivity.map(x=>x.more),[6,7,9]);
  assert.equal(rows('external').length,9);
});
test('Inputs reproduce losslessly from distinct seeds',()=>{
  const inputs=rows('test-inputs'),generated=cases(plan.testSeed,plan.testN);
  assert.equal(inputs.length,plan.testN);
  assert.notEqual(plan.trainSeed,plan.testSeed);
  for(let i=0;i<inputs.length;i++)for(const [k,v] of Object.entries(generated[i]))
    assert.equal(inputs[i][k],String(v));
  assert.equal(generated.filter(p=>p.group==='long').length,plan.testN/2);
});
test('Study selection is independent of presentation and satisfies the screen criterion',()=>{
  const count=Object.values(grids).reduce((s,g)=>s+g.length,0);
  assert.equal(count,656);assert.equal(rows('screen').length,count);
  const {kind,size,trim,target}=b.picks.hybrid.best;
  assert.deepEqual([kind,size,trim,target],['hybrid',S.demoDevice.size,S.demoDevice.trim,S.demoDevice.target]);
  const eligible=rows('screen').filter(p=>p.kind==='hybrid'&&+p.strict>=plan.goal*plan.trainN);
  assert.ok(eligible.every(x=>+x.size>=size));
  const toy=[{design:'small',size:2,n:10,strict:9,meanExcess:1},{design:'big',size:5,n:10,strict:10,meanExcess:0}];
  assert.equal(choose(toy).best,'small');
  assert.ok(!b.picks.selective.qualifies);
});
test('Primary counts and subgroups are reproducible from the paired raw output',()=>{
  const all=rows('test');
  assert.equal(all.length,b.report.length*plan.testN);
  for(const result of b.report){
    const data=all.filter(row=>row.variant===result.variant);
    assert.equal(data.length,plan.testN);
    assert.equal(new Set(data.map(row=>row.id)).size,plan.testN);
    for(const g of ['short','long',null]){
      const sub=data.filter(row=>!g||row.group===g),rep=g?result[g]:result;
      assert.equal(rep.n,sub.length);
      for(const k of ['strict','pass'])assert.equal(rep[k],sub.reduce((s,x)=>s+Number(x[k]),0));
    }
    assert.ok(result.maxResidual<1e-6);
  }
  const best=b.report.find(o=>o.variant===label(b.picks.hybrid.best));
  assert.deepEqual([best.n,best.strict,best.short.strict,best.long.strict],[2048,1864,1007,857]);
  assert.equal(b.failure.input.id,1104);
  assert.equal(b.paired.find(x=>x.vs==='mixed-6').worsePeak,609);
  assert.equal(b.challenge.find(x=>x.variant===best.variant).onDips.strict,519);
});
test('Mixed analytical tail agrees with explicit continued flow',()=>{
  const sample=cases(3469,32),o=mixed(6),rows=evalSet(sample,[o],.05)[0];
  for(const p of sample){
    const line=S.scenario({...p,dt:.05,tail:500});
    const z=S.run(line,{...p,...o}),r=rows[p.id-1];
    for(const k of ['peak','timeOutside','exceed'])assert.ok(Math.abs(z[k]-r[k])<1e-6);
  }
});
test('Paired intervals retain matching and reject scrambled rows',()=>{
  const sample=cases(358,12),[a,both]=evalSet(sample,[mixed(3),mixed(6)]);
  const x=compare(a,both);assert.ok(x.high>=x.low);
  assert.deepEqual(x,compare(a,both));
  assert.throws(()=>compare(a,both.slice().reverse()));
});
test('Stress tests count each repeated pulse pair once and preserve convergence',()=>{
  for(const r of b.stress)assert.equal(r.n,plan.testN);
  for(const id of ['coarser','finer'])assert.equal(b.stress.find(x=>x.id===id).flips,0);
  assert.equal(b.stress.find(x=>x.id==='gap-10s').strict,784);
  assert.equal(b.stress.find(x=>x.id==='lag-1.2s').strict,1109);
});
test('The offline deliverable has no active external dependencies or template fragments',()=>{
  const page=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  assert.doesNotMatch(page,/\/\*APP_|\/\*EXAMPLES|<!--field |<(script|image?|link|iframe)\b[^>]*\b(src|href)=/i);
  assert.match(page,/connect-src 'none'/);
  const ids=[...page.split('<script>')[0].matchAll(/ id="([^"]+)"/g)].map(a=>a[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const name of ['warm-start','buffers']){
    const movie=fs.readFileSync(path.join(__dirname,'..','media',name+'.webp'));
    assert.equal(movie.toString('ascii',8,12),'WEBP');
    assert.ok(movie.includes(Buffer.from('ANIM')));
    assert.equal(movie.toString('latin1').split('ANMF').length-1,121);
  }
});

test('Both README clocks show elapsed whole seconds at stable positions',()=>{
  const {first,second}=require('../scripts/frames');
  for(const render of [first,second]){
    for(let i=0;i<=120;i++){
      const svg=render(i/2);
      const clock=[...svg.matchAll(/<text x="([\d.]+)" y="[\d.]+"[^>]*>([^<]+)<\/text>/g)].slice(0,3);
      assert.deepEqual(clock.map(m=>m[1]),['61','86','119']);
      assert.equal(clock.map(m=>m[2]).join(''),String(Math.floor(i/2)).padStart(2,'0')+'s');
    }
  }
  for(const name of ['warm-start','buffers']){
    const data=fs.readFileSync(path.join(__dirname,'..','media',name+'.webp'));
    const delays=[];
    for(let offset=12;offset+8<=data.length;){
      const length=data.readUInt32LE(offset+4);
      if(data.toString('ascii',offset,offset+4)==='ANMF')delays.push(data.readUIntLE(offset+20,3));
      offset+=8+length+(length%2);
    }
    assert.equal(delays.length,121);
    for(let j=0;j<120;j+=2)assert.ok(delays[j]+delays[j+1]>=300);
    for(const j of [30,66,120])assert.ok(delays[j]>=600);
  }
});

test('Documentation links resolve to local files or HTTPS references',()=>{
  const root=path.join(__dirname,'..');
  const files=['README.md','CONTRIBUTING.md','CHANGELOG.md'];
  for(const folder of ['docs','.github/ISSUE_TEMPLATE']){
    for(const name of fs.readdirSync(path.join(root,folder)))if(name.endsWith('.md'))files.push(path.join(folder,name));
  }
  for(const name of files){
    const source=path.join(root,name),body=fs.readFileSync(source,'utf8');
    for(const m of body.matchAll(/\]\(([^)\n]+)\)/g)){
      const [ref,hash]=m[1].split('#');
      if(ref.startsWith('https://')){assert.ok(new URL(ref).hostname);continue}
      const target=ref?path.resolve(path.dirname(source),ref):source;
      assert.ok(!path.relative(root,target).startsWith('..')&&fs.existsSync(target),name+' links to '+m[1]);
      if(hash&&target.endsWith('.md')){
        const headings=[...fs.readFileSync(target,'utf8').matchAll(/^#+ (.+)$/gm)].map(a=>
          a[1].toLowerCase().replace(/[^\p{L}\p{N} _-]/gu,'').replaceAll(' ','-'));
        assert.ok(headings.includes(hash),name+' has a broken section link '+m[1]);
      }
    }
  }
});
test('Distribution includes the named license, version, blank trial log and fillable PDF',()=>{
  const text=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const pkg=JSON.parse(text('package.json'));
  assert.equal(pkg.license,'MIT');assert.match(text('LICENSE'),/^MIT License/);
  assert.ok(text('CITATION.cff').includes('version: "'+pkg.version+'"'));
  assert.equal(text('docs/trial-log.csv').trim().split('\n').length,1);
  const pdf=fs.readFileSync(path.join(__dirname,'..','output/pdf/cold-water-sandwich.pdf')).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-'));assert.ok(pdf.includes('/AcroForm'));
  assert.equal((pdf.match(/\/Subtype\s+\/Widget\b/g)||[]).length,36);
});
