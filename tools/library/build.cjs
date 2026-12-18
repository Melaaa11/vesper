const fs=require('node:fs');const build=require('esbuild');
const lib='../Vesper/Vendor/extras/';
const source=fs.readFileSync('node_modules/@pixiv/three-vrm/lib/three-vrm.module.min.js','utf8');
fs.writeFileSync(lib+'vrm.mjs',source.replaceAll(/from\s*["']three["']/g,'from "../three/build/three.module.js"'));
const used=new Set(['@pixiv/three-vrm','chess.js','pdfjs-dist']);
for(const dep of ['qrcode','fflate','@xmldom/xmldom','docx','pptxgenjs','write-excel-file/node']){
 const name=dep==='write-excel-file/node'?'sheet':dep.split('/').pop();
 const out=build.buildSync({stdin:{contents:'module.exports=require('+JSON.stringify(dep)+')',resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',minify:true,metafile:true,outfile:lib+name+'.cjs'});
 for(const key of Object.keys(out.metafile.inputs)){
   if(!key.includes('node_modules/'))continue;
   let mod=key.split('node_modules/').pop().split('/');
   used.add(mod.slice(0,mod[0].startsWith('@')?2:1).join('/'));
 }
}
const licenses=[];
for(const name of used){
 const dir='node_modules/'+name+'/';
 const p=JSON.parse(fs.readFileSync(dir+'package.json'));
 const license=fs.readdirSync(dir).find(n=>/^licen[cs]e/i.test(n));
 licenses.push(name+' '+p.version+' • '+p.license+'\n'+(license?fs.readFileSync(dir+license,'utf8'):''));
}
fs.writeFileSync(lib+'NOTICES.txt',licenses.join('\n\n============\n'));
console.log([...used]);
