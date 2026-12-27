'use strict';
// Render the editable print layout in an offline browser.
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const dir=path.join(root,'output','pdf');
const edge='/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
const executablePath=process.env.BROWSER_BIN || (fs.existsSync(edge)?edge:undefined);
async function brief(){
  const source=fs.readFileSync(path.join(root,'site','brief.html'),'utf8');
  const body=source.replace(/chart:([a-z-]+)/g,(_,name)=>{
    const data=fs.readFileSync(path.join(root,'figures',name+'.svg')).toString('base64');
    return 'data:image/svg+xml;base64,'+data;
  });
  const browser=await chromium.launch({headless:true,chromiumSandbox:true,executablePath});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:794,height:1123}});
    await page.emulateMedia({media:'print'});
    await page.setContent(body,{waitUntil:'load'});
    const check=await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all([...document.images].map(im=>im.decode()));
      return [...document.querySelectorAll('section')].map((el,i)=>{
        const foot=el.querySelector('footer');
        const head=el.querySelector('header');
        head.innerHTML='<span>Cold Water Sandwich</span><span>'+el.dataset.title+'</span>';
        foot.innerHTML='<span>Open numerical study &nbsp; / &nbsp; v1.0.0</span><span>'+String(i+1).padStart(2,'0')+' &nbsp; / &nbsp; 08</span>';
        return {page:i+1,free:Math.round(foot.getBoundingClientRect().top-el.querySelector('article').getBoundingClientRect().bottom),overflow:el.scrollWidth>el.clientWidth+1};
      });
    });
    console.table(check);
    if(check.length!==8 || check.some(x=>x.free<8||x.overflow))throw Error('Check the print layout for overflow.');
    const cells=await page.evaluate(()=>{
      const table=document.querySelector('.form'), origin=table.closest('section').getBoundingClientRect();
      return [...table.rows].slice(1).flatMap((row,i)=>[1,2,3].map(j=>{
        const r=row.cells[j].getBoundingClientRect(),trial='ABC'[j-1];
        return {key:'Trial'+trial+'_'+String(i+1).padStart(2,'0'),description:'Trial '+trial+' - '+row.cells[0].textContent,
          rect:[r.left-origin.left,r.top-origin.top,r.width,r.height]};
      }));
    });
    fs.mkdirSync(dir,{recursive:true});
    const raw=await page.pdf({format:'A4',printBackground:true,preferCSSPageSize:true,tagged:true,outline:true});
    const pdf=execFileSync(process.env.PYTHON||'python3',[path.join(__dirname,'finalize_brief.py'),JSON.stringify(cells)],
      {input:raw,maxBuffer:20*1024*1024});
    fs.writeFileSync(path.join(dir,'cold-water-sandwich.pdf'),pdf);
    console.log('Brief generated',pdf.length,'bytes');
  }finally{await browser.close()}
}
brief().catch(e=>{console.error(e);process.exitCode=1});
