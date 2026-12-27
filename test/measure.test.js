'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const R=require('../src/measure'),S=require('../src/physics');
const {cli}=require('../src/analyze');
const file=s=>path.join(__dirname,'..','examples',s+'.csv');
const read=s=>R.parse(fs.readFileSync(file(s),'utf8'));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
const options={steady:40,flow:8,pause:10,keepFlow:8};

test('CSV accepts numeric records with BOM, headers, quoted data or alternate separators',()=>{
  const a=R.parse('\ufefftime_s;temp_C;flow_L_min\r\n0;40;8\r\n1;39;8\r\n2;38;8');
  const b=R.parse('"0",40,8\n1,39,8\n2,38,8');
  assert.deepEqual(a,b);
  assert.equal(R.parse('0\t40\n1\t39\n2\t38')[0].q,undefined);
});
test('Invalid, sparse, inconsistent or unsafe-to-parse inputs never become a numerical zero',()=>{
  for(const a of ['', 't,c\n0,40\n1,38\n2,36','0,40\n0,38\n1,40','0,40\n1,38,8\n2,40',
    '1,34\n2,35\n3,40','0,39\n1,\n2,36','0,40\n1,=1+1\n2,40','0,40,0\n1,38,8\n2,40,8',
    '0,40\n1,NaN\n2,40','0,40\n1,39\n3601,38','0,40\n1,101\n2,40','0,40\n-1,37\n2,40'])assert.throws(()=>R.parse(a));
  assert.throws(()=>R.analyze(read('stable'),{steady:40}));
  assert.throws(()=>R.inspect(read('single'),{steady:40,pause:10}));
});
test('The example has exact interpolated boundaries, water and deficit',()=>{
  const a=R.inspect(read('single'),options),r=a.stats;
  assert.equal(r.type,'sandwich');near(r.events[0].start,15);near(r.events[0].end,33);
  near(r.coldLiters,2.4);near(r.untilLiters,4.4);near(r.coldSeconds,18);
  near(r.excessKJ,S.CP*8/60*128);near(r.highSeconds,0);
  assert.equal(a.comparison.choice,'keep');assert.equal(a.uncertainty.choice,'keep');
  near(a.uncertainty.low,17/24);near(a.uncertainty.high,3.4975);
  assert.deepEqual(a.replay.results.map(r=>r.kind),['direct','mixed','hybrid']);
  near(a.replay.results[0].exceed,128);
});
test('The integral uses the product of two simultaneous linear signals',()=>{
  // Over [0, 1], deficit beyond the band = 2t and q = 6 + 6t.
  const a=R.parse('0,38,6\n1,36,12\n2,38,6');
  const r=R.analyze(a,options);
  near(r.coldLiters,.3);near(r.excessKJ,2*S.CP*(6+4)/60);
  // Same triangle with a partial interval on each side.
  const b=R.analyze(R.parse('0,40,6\n1,36,12\n2,40,6'),options);
  near(b.coldSeconds,1);near(b.coldLiters,10.5/60);near(b.excessKJ,S.CP*11/60);
  near(b.untilLiters,(9+5.25)/60);
});
test('High excursions and incomplete or multiple dips suppress model and pause verdict',()=>{
  for(const [name,status] of Object.entries({'cold-start':'coldStart','two-dips':'multiple',stable:'none',partial:'incomplete',overshoot:'sandwich'})){
    const r=R.inspect(read(name),options);
    assert.equal(r.stats.type,status);
    if(name==='overshoot')assert.ok(r.stats.highSeconds>0);
    if(name==='two-dips'){assert.equal(r.stats.events.length,2);near(r.stats.untilLiters,50.4*8/60)}
    assert.equal(r.replay.available,false);assert.equal(r.comparison,null);assert.equal(r.uncertainty,null);
  }
});
test('A coarse record can pass the tail check and still be ineligible for replay',()=>{
  const rows=read('single').filter((_,i)=>i%4===0);
  const r=R.inspect(rows,options);
  assert.equal(r.stats.type,'sandwich');assert.equal(r.replay.available,false);
  assert.equal(r.comparison,null);
});
test('A first draw without a pause has no restart verdict',()=>{
  const a=R.inspect(read('variable-flow'),{steady:40});
  assert.ok(a.replay.available);assert.equal(a.comparison,null);
  assert.ok(a.stats.measuredFlow);
  for(const r of a.replay.results)near(r.residualKJ,0);
});
test('CLI reports metrics only and rejects ambiguous flags',()=>{
  const a=cli([file('single'),'--steady','40','--pause','10','--keep-flow','8']);
  near(a.stats.coldLiters,2.4);assert.equal(a.comparison.choice,'keep');
  assert.ok(!JSON.stringify(a).includes(file('single')));
  assert.throws(()=>cli([file('single')]));
  assert.throws(()=>cli([file('cold-start'),'--steady','40']));
  assert.throws(()=>cli([file('single'),'--steady','40','--steady','42']));
  assert.throws(()=>cli([file('single'),'--steady','40','--time','12']));
  assert.throws(()=>cli([file('single'),'--steady','NaN']));
});
