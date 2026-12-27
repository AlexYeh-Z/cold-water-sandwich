'use strict';
// Only needed to redraw the two optional silent WebP animations.
// Tested with sharp 0.35.5. Raster text may vary with installed fonts.
const sharp=require('sharp');
const {first,second,W,H}=require('./frames');
const {save}=require('./art');
async function animate(name,paint){
  const pages=121,bytes=W*H*3;
  const raster=Buffer.allocUnsafe(bytes*pages);
  for(let i=0;i<pages;i++){
    const page=await sharp(Buffer.from(paint(i/2))).removeAlpha().raw().toBuffer();
    if(page.length!==bytes)throw Error('Unexpected frame dimensions');
    page.copy(raster,i*bytes);
  }
  const delay=Array(pages).fill(75);
  delay[0]=450;delay[30]=350;delay[66]=350;delay[pages-1]=1400;
  const buffer=await sharp(raster,{raw:{width:W,height:H*pages,pageHeight:H,channels:3}})
    .webp({lossless:true,effort:3,loop:0,delay}).toBuffer();
  const meta=await sharp(buffer,{animated:true}).metadata();
  if(meta.pages!==pages||meta.pageHeight!==H||meta.width!==W)throw Error('Incomplete animation');
  save('media/'+name+'.webp',buffer);
  console.log(name,meta.pages,'frames',buffer.length,'bytes');
}
async function movies(){
  await animate('warm-start',first);
  await animate('buffers',second);
}
if(require.main===module)movies().catch(e=>{console.error(e);process.exitCode=1});
module.exports={movies};
