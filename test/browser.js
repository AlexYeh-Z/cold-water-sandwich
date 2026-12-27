'use strict';
// Optional offline integration test. No user files or device APIs.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const bin='/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
const executablePath=process.env.BROWSER_BIN || (fs.existsSync(bin)?bin:undefined);
const snapshot=process.env.SNAPSHOT_DIR;
async function run(){
  const browser=await chromium.launch({executablePath,headless:true,chromiumSandbox:true});
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1280,height:920},acceptDownloads:true});
    p.setDefaultTimeout(7000);
    const errors=[],remote=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    p.on('request',r=>{if(!/^(file:|blob:|data:)/.test(r.url()))remote.push(r.url())});
    if(snapshot)fs.mkdirSync(snapshot,{recursive:true});
    const capture=async name=>{
      if(snapshot)await p.screenshot({path:path.join(snapshot,name+'.png'),fullPage:true});
    };
    const has=async(id,rx)=>assert.match(await p.locator(id).innerText(),rx,id);
    const visit=async id=>{
      await p.locator('nav a[href="#'+id+'"]').click();
      await p.locator('#'+id).waitFor({state:'visible'});
      await p.evaluate(()=>document.fonts.ready);
    };
    async function fit(label){
      const result=await p.evaluate(()=>{
        const overflow=[...document.querySelectorAll('main,header,section,.layout,.display,.field,table,footer,button')].filter(e=>
          e.getBoundingClientRect().width && e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.className||e.tagName);
        const bounds=[...document.querySelectorAll('.chart svg,.plot svg')].flatMap(svg=>{
          if(!svg.getBoundingClientRect().width)return [];
          const rect=svg.getBoundingClientRect();
          return [...svg.querySelectorAll('text')].filter(e=>{
            const x=e.getBoundingClientRect();
            return x.left<rect.left-3||x.right>rect.right+3||x.top<rect.top-4||x.bottom>rect.bottom+4;
          }).map(e=>e.textContent);
        });
        return {overflow,bounds,scroll:document.documentElement.scrollWidth>window.innerWidth+1};
      });
      assert.deepEqual(result,{overflow:[],bounds:[],scroll:false},label+' '+JSON.stringify(result));
    }
    async function exportText(id){
      const [event]=await Promise.all([p.waitForEvent('download'),p.locator(id).click()]);
      return fs.readFileSync(await event.path(),'utf8');
    }
    await p.goto(pathToFileURL(path.join(root,'index.html')).href);
    await has('#waterOutput',/1\.33 L[\s\S]*2\.40 L[\s\S]*4\.40 L/);
    await has('#waterOutput',/steady stream uses less/);
    await capture('household');
    await p.fill('#hPause','25');await has('#waterOutput',/depends/);
    await p.fill('#hPause','60');await has('#waterOutput',/Shutting off/);
    await p.click('#separate');await p.fill('#hKeep','2');await has('#waterOutput',/steady stream uses less/);
    await p.click('#preheat');assert.ok(!await p.isVisible('#hPause'));
    await has('#waterOutput',/pulse in the pipe/);
    await p.fill('#hStart','0');await has('#waterOutput',/Cold from first flow/);
    await p.fill('#hWidth','0');await has('#waterOutput',/no reported dip/);
    await p.fill('#hFlow','');await has('#homeError',/Fixture flow/);
    await p.click('#reset');await has('#waterOutput',/1\.33 L/);
    await p.click('#guide');assert.equal(await p.isVisible('#chinese'),true);await p.click('#guide');
    await p.click('#scaleDetails summary');await has('#scaleOut',/fixed-volume/);
    await p.fill('#scaleT2','24');await has('#scaleOut',/fixed-time/);
    await p.fill('#scaleT2','37');await has('#scaleOut',/Neither/);
    await p.click('#loopDetails summary');await p.waitForSelector('#loopOutput svg');
    await has('#loopOutput',/Fixed power\s+2/);
    await p.click('#preheat');await capture('preheat');await p.click('#reset');
    await visit('buffers');await capture('buffers');
    await has('#bufferSummary',/Only the hybrid/);await has('#ideal',/1\.92 L[\s\S]*4\.80 L[\s\S]*10\.76 L/);
    const curve=await exportText('#saveCurves');assert.match(curve,/^mid_s,direct_drop_K/);
    assert.ok(curve.split('\n').length>1500);
    await p.click('#again');await p.fill('#bGap','3');
    await p.fill('#bDepth','26');await has('#bufferSummary',/Both stores go beyond/);
    await p.fill('#bSize','0');assert.ok(await p.isDisabled('#saveCurves'));
    await has('#bufferError',/Each buffer/);await p.click('#reset');
    await visit('reader');await capture('reader');
    await has('#readSummary',/2\.40 L/);await has('#readSummary',/0\.71 L/);
    assert.equal(JSON.parse(await exportText('#saveReport')).stats.type,'sandwich');
    await p.uncheck('#rRestart');assert.equal(JSON.parse(await exportText('#saveReport')).comparison,null);
    for(const [name,title] of [['two-dips','Multiple'],['overshoot','One cold'],['partial','Incomplete'],['cold-start','Cold at'],['stable','No cold']]){
      await p.selectOption('#example',name);await has('#readTitle',new RegExp(title));
      const o=JSON.parse(await exportText('#saveReport'));assert.equal(o.replay.available,false);
      if(name==='overshoot')await has('#readSummary',/Above the upper band/);
    }
    await p.setInputFiles('#upload',path.join(root,'examples','variable-flow.csv'));
    await p.waitForFunction(()=>document.getElementById('origin').textContent==='Local file');
    await has('#readSummary',/Flow column used/);
    await p.fill('#raw','time_s,temp_C\n0,40\n1,<img onerror=alert(1)>\n2,39');await has('#readError',/invalid/);
    assert.ok(await p.isDisabled('#saveReport'));assert.equal(await p.locator('img').count(),0);
    await p.click('#clear');await has('#readSummary',/Open a CSV/);await p.click('#reset');
    for(const width of [320,390,768,860,1040,1280]){
      await p.setViewportSize({width,height:880});
      for(const tab of ['household','buffers','reader']){
        await visit(tab);await p.waitForTimeout(120);await fit(tab+' '+width);
        if(width===390)await capture(tab+'-mobile');
      }
    }
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    console.log('Three panels, six viewport widths, CSV and JSON downloads, file input, invalid samples and offline behavior passed.');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
