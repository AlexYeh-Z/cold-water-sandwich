'use strict';
// Embed local sources so the entire tool works from a single file:// page.
const fs=require('node:fs'),path=require('node:path');
const {root,save}=require('./art');
const read=rel=>fs.readFileSync(path.join(__dirname,'..',rel),'utf8');
function build(){
  const dir=path.join(root,'examples'),data={};
  const names=['single','variable-flow','cold-start','partial','overshoot','stable','two-dips'];
  for(const name of names)data[name]=fs.readFileSync(path.join(dir,name+'.csv'),'utf8');
  const sources=['src/physics.js','src/delay.js','src/measure.js','src/source.js','site/app.js'];
  const js=sources.map(read).join('\n;\n').replace('/*EXAMPLES*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'));
  if(/<\/script/i.test(js))throw Error('Inline script ends prematurely');
  const html=read('site/page.html')
    .replace(/<!--field ([^<>]+)-->/g,(_,fields)=>{
      const [id,name,value,min,max,step,unit]=fields.split('|');
      if(!unit)throw Error('Invalid field '+id);
      return `<div class="field"><label for="${id}">${name}</label><span><input type="number" id="${id}" required min="${min}" max="${max}" step="${step}" value="${value}" inputmode="decimal" aria-describedby="${id}Unit"><span class="unit" id="${id}Unit">${unit}</span></span></div>`;
    })
    .replace('/*APP_CSS*/',()=>read('site/styles.css')).replace('/*APP_JS*/',()=>js);
  save('index.html',html);
}
if(require.main===module)build();
module.exports={build};
