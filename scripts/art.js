'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=process.env.STUDY_ROOT||path.join(__dirname,'..');
const P={ink:'#132f40',ink2:'#325063',soft:'#536975',grid:'#cbd6d8',paper:'#fbfaf4',white:'#ffffff',
  warm:'#ad4c10',sun:'#f3aa58',pale:'#f9ead5',cold:'#155da1',water:'#65b9ed',sky:'#deeef9',
  green:'#006f61',mint:'#daede5',muted:'#788891',purple:'#745599'};
function num(x){return Number(x.toFixed(2));}
const xml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const box=(x,y,w,h,c,r=0)=>`<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="${r}" fill="${c}"/>`;
const line=(x1,y1,x2,y2,c=P.grid,w=2,dash='')=>`<path d="M${num(x1)} ${num(y1)}L${num(x2)} ${num(y2)}" fill="none" stroke="${c}" stroke-width="${w}"${dash?' stroke-dasharray="'+dash+'"':''}/>`;
const pathD=(d,c=P.ink,w=2,fill='none',attr='')=>`<path d="${d}" fill="${fill}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${attr}/>`;
const circle=(x,y,r,c,stroke='none',w=0)=>`<circle cx="${num(x)}" cy="${num(y)}" r="${r}" fill="${c}" stroke="${stroke}" stroke-width="${w}"/>`;
const text=(x,y,s,size=22,c=P.ink,weight=400,align='start',serif=false)=>
  `<text x="${num(x)}" y="${num(y)}" font-family="${serif?'Georgia,serif':'Arial,Helvetica,sans-serif'}" font-weight="${weight}" font-size="${size}" fill="${c}" text-anchor="${align}">${xml(s)}</text>`;
const svg=(w,h,title,desc,shape,bg=P.paper)=>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc"><title id="title">${xml(title)}</title><desc id="desc">${xml(desc)}</desc>${box(0,0,w,h,bg)}${shape}</svg>`;
function save(file,body){
  const p=path.join(root,file);
  fs.mkdirSync(path.dirname(p),{recursive:true});
  fs.writeFileSync(p,body);
}
const result=name=>JSON.parse(fs.readFileSync(path.join(root,'results',name+'.json'),'utf8'));
module.exports={P,num,box,line,pathD,circle,text,svg,save,result,root};
