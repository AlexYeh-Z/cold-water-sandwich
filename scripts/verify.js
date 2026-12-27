'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.join(__dirname,'..');
// Regenerate only into a newly created empty directory. Compare uncompressed
// text and machine data. The two optional font-dependent WebPs are excluded.
function verify(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'water-study-'));
  const old=process.env.STUDY_ROOT;
  try{
    process.env.STUDY_ROOT=tmp;
    require('./generate').generate();
    const files=['index.html'];
    for(const category of ['figures','examples','results']){
      const list=(base)=>fs.readdirSync(path.join(base,category)).filter(n=>!n.startsWith('.')).sort();
      const expected=list(tmp),present=list(root);
      if(expected.join('\n')!==present.join('\n'))throw Error('File list differs in '+category);
      files.push(...expected.map(name=>path.join(category,name)));
    }
    const mismatch=files.filter(f=>!fs.readFileSync(path.join(root,f)).equals(fs.readFileSync(path.join(tmp,f))));
    if(mismatch.length)throw Error('Differences in '+mismatch.join(', '));
    console.log(files.length+' outputs exactly match clean regeneration. Optional movies excluded.');
  }finally{
    if(old===undefined)delete process.env.STUDY_ROOT;
    else process.env.STUDY_ROOT=old;
    fs.rmSync(tmp,{recursive:true,force:true});
  }
}
if(require.main===module)verify();
