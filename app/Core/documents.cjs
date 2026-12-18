'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {unzipSync,strFromU8}=require('../Vendor/extras/fflate.cjs');
const {DOMParser}=require('../Vendor/extras/xmldom.cjs');
const office=['docx','pptx','xlsx'];
const textTypes=['txt','md','csv','log','json','html','css','cs','cpp','py','js','ts','jsx','tsx','xml','sql','yaml','yml','java','rs','go','kt','ini','c','php','srt','ass','vtt','toml','swift','ps1','glsl'];
const readLimit=220000;
const nodes=(o,name)=>Array.from(o.getElementsByTagNameNS('*',name));
const clean=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim();
const textOf=(el,name)=>nodes(el,name).map(e=>e.textContent).join('');
function xml(bytes){
  const txt=strFromU8(bytes);
  if(/<!DOCTYPE|<!ENTITY/i.test(txt))throw Error('Внутри XML обнаружены внешние ссылки на сущности.');
  return new DOMParser({onError(level,message){if(level!=='warning')throw Error('Повреждён документ.')}}).parseFromString(txt,'application/xml');
}
function letters(code){
  let n=0;
  for(const c of code)n=n*26+c.charCodeAt(0)-64;
  return n-1;
}
function officeText(buffer,format){
  let count=0,size=0;
  const pattern={docx:/^word\/document\.xml$/,pptx:/^ppt\/slides\/slide\d+\.xml$/,
    xlsx:/^xl\/(?:worksheets\/sheet\d+|sharedStrings|workbook)\.xml$/}[format];
  if(!pattern)throw Error('Неизвестный документ.');
  const items=unzipSync(buffer,{filter:entry=>{
    if(!pattern.test(entry.name))return false;
    size+=entry.originalSize;
    if(++count>306||size>24000000||entry.originalSize>14200000)throw Error('Слишком много данных внутри файла.');
    return true;
  }});
  const names=Object.keys(items).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  if(!names.length)throw Error('Не нашла содержимое документа. Проверь формат и пароль.');
  const lines=[];
  let length=0;
  const add=s=>{if(length<=readLimit){lines.push(s);length+=s.length+1}};
  if(format==='docx'){
    for(const p of nodes(xml(items[names[0]]),'p')){
      const row=Array.from(p.getElementsByTagName('*')).map(t=>t.localName==='t'?t.textContent:
        t.localName==='br'?'\n':t.localName==='tab'?'\t':'').join('');
      if(row.trim())add(row);
      if(length>readLimit)break;
    }
  }else if(format==='pptx'){
    for(const [i,n] of names.entries()){
      if(length>readLimit)break;
      add('Слайд '+(i+1));
      for(const p of nodes(xml(items[n]),'p')){const t=textOf(p,'t');if(t.trim())add(t)}
    }
  }else{
    const shared=items['xl/sharedStrings.xml'];
    const strings=shared?nodes(xml(shared),'si').map(t=>textOf(t,'t')):[];
    const book=items['xl/workbook.xml'];
    const titles=book?nodes(xml(book),'sheet').map(t=>t.getAttribute('name')):[];
    for(const [i,n] of names.filter(n=>n.includes('/worksheets/')).entries()){
      if(length>readLimit)break;
      if(titles.length>1)add('Лист «'+(titles[i]||i+1)+'»');
      const doc=xml(items[n]);
      for(const row of nodes(doc,'row')){
        const cells=[];
        for(const c of nodes(row,'c')){
          const code=(c.getAttribute('r')||'').match(/^[A-Z]{1,3}/)?.[0];
          const index=code?letters(code):cells.length;
          if(index>=256)continue;
          const kind=c.getAttribute('t');
          const val=textOf(c,'v');
          cells[index]=(kind==='s'?strings[+val]||'':kind==='inlineStr'?textOf(c,'t'):kind==='b'?(val==='1'?'Да':'Нет'):val||textOf(c,'f')).replace(/[\r\n\t]+/g,' ');
        }
        if(cells.length)add(cells.join('\t'));
        if(length>readLimit)break;
      }
    }
  }
  return lines.join('\n');
}
function extract(text,query,limit=6700){
  if(text.length<=limit)return text;
  const words=[...new Set((query.toLowerCase().match(/[\p{L}\d]{4,}/gu)||[]).map(t=>t.slice(0,5)))].slice(0,24);
  const blocks=[];
  let k=0;
  while(k<text.length){
    let end=Math.min(text.length,k+980);
    if(end<text.length){
      const cut=text.lastIndexOf('\n',end);
      if(cut>k+489)end=cut+1;
    }
    const value=text.slice(k,end);
    const lower=value.toLowerCase();
    const weight=words.reduce((v,w)=>v+(lower.includes(w)?3:0),0);
    blocks.push({value,k,weight});
    k=end;
  }
  const cap=Math.max(2,Math.floor((limit-117)/995));
  blocks[0].weight+=100;blocks.at(-1).weight+=1.3;
  const ranked=blocks.slice().sort((a,b)=>b.weight-a.weight);
  const selection=ranked.slice(0,cap);
  if(!ranked.some(t=>t.k&&t.weight>=3)){
    for(let i=0;i<cap;i++)selection[i]=blocks[Math.round(i*(blocks.length-1)/(cap-1))];
  }
  return 'Выбраны фрагменты из длинного документа. Пропуски отмечены многоточиями.\n'+
    selection.sort((a,b)=>a.k-b.k).map(b=>b.value).join('\n[…]\n').slice(0,limit-110);
}

async function parseFile(file,pdf){
  const name=path.basename(file),ext=path.extname(file).toLowerCase().slice(1);
  if((await fs.stat(file)).size>25*1024*1024)throw Error('Выбери файл до 25 МБ.');
  const data=await fs.readFile(file);
  let text='',short=false;
  if(office.includes(ext))text=officeText(data,ext);
  else if(ext==='pdf'){
    const result=await pdf(data);
    text=result.text;short=result.truncated;
  }else if(textTypes.includes(ext)){
    text=data[0]===255&&data[1]===254?data.toString('utf16le'):data.toString('utf8');
    if(text.includes('\ufffd')&&!text.includes('\x00'))text=new TextDecoder('windows-1251').decode(data);
    if(text.includes('\x00'))throw Error('Похоже на двоичный файл. Выбери текст с кодировкой UTF-8.');
  }else throw Error('Выбери текст, код, PDF или документ Office.');
  text=clean(text);
  if(!text)throw Error('Не нашла текста. Для скана приложи изображение нужной страницы.');
  return {name,text:text.slice(0,readLimit),truncated:short||text.length>readLimit,format:ext};
}

function matrix(text){
  const lines=text.split(/\r?\n/).filter(t=>t.trim()&&!/^\s*\|?[\s|:\-]+\|?\s*$/.test(t));
  const first=lines[0]||'';
  const sep=['\t',';','|',','].find(c=>first.includes(c))||'\t';
  const row=s=>{
    s=s.trim();
    if(sep==='|')s=s.replace(/^\||\|$/g,'');
    const cells=[];
    let part='',quoted=false;
    for(let i=0;i<s.length;i++){
      const c=s[i];
      if(c==='"'&&(quoted||!part.trim())){
        if(quoted&&s[i+1]==='"'){part+='"';i++}else quoted=!quoted;
      }else if(!quoted&&c===sep){cells.push(part.trim());part=''}else part+=c;
    }
    cells.push(part.trim());
    if(cells.length>96)throw Error('В таблице поддерживается до 96 столбцов.');
    return cells;
  };
  if(lines.length>5000)throw Error('В таблице поддерживается до 5000 строк.');
  return lines.map(row);
}
async function compose(format,title,raw){
  const text=clean(raw);
  title=clean(title).slice(0,124)||'Vesper';
  if(!text||text.length>readLimit)throw Error('В документе должно быть от 1 до 220 000 знаков.');
  if(format==='txt'||format==='md')return Buffer.from(text,'utf8');
  if(format==='docx'){
    const {Document,Packer,Paragraph,TextRun,HeadingLevel}=require('../Vendor/extras/docx.cjs');
    const children=[new Paragraph({text:title,heading:HeadingLevel.TITLE,spacing:{after:360}})];
    for(const line of text.split(/\r?\n/)){
      if(/^#{1,4} /.test(line)){
        children.push(new Paragraph({text:line.replace(/^#+\s+/,''),heading:HeadingLevel.HEADING_2,spacing:{before:280,after:120}}));
      }else{
        const list=/^[-*•] /.test(line);
        const spans=line.replace(/^[-*•] /,'').split('**').map((t,i)=>new TextRun({text:t,bold:!!(i%2),size:23,font:'Calibri',color:'312537'}));
        children.push(new Paragraph({children:spans,...(list?{bullet:{level:0}}:{}),spacing:{after:115,line:307}}));
      }
    }
    return await Packer.toBuffer(new Document({creator:'Vesper',title,sections:[{children}]}));
  }
  if(format==='xlsx'){
    const write=require('../Vendor/extras/sheet.cjs');
    const rows=matrix(text);
    if(!rows.length)throw Error('Сначала введи данные таблицы.');
    const columns=Array.from({length:Math.max(...rows.map(r=>r.length))},(_,j)=>({
      width:Math.max(14,Math.min(58,Math.max(0,...rows.map(r=>(r[j]||'').length))+3))
    }));
    const data=rows.map((r,i)=>r.map(v=>{
      const numeric=i>0&&/^-?(?:0|[1-9]\d{0,12})(?:[,.]\d{1,8})?$/.test(v);
      return {type:numeric?Number:String,value:numeric?Number(v.replace(',','.')):v,
        color:i?'#302536':'#FFFFFF',backgroundColor:i?(i%2?'#F8F1F6':'#FFFFFF'):'#653351',fontWeight:i?'normal':'bold',wrap:true};
    }));
    return await write(data,{columns,sheet:title.replace(/[\\/?*[\]:'"]/g,' ').slice(0,31).trim()||'Таблица',stickyRowsCount:1}).toBuffer();
  }
  if(format==='pptx'){
    const Pptx=require('../Vendor/extras/pptxgenjs.cjs');
    const ppt=new Pptx();
    ppt.layout='LAYOUT_WIDE';ppt.author='Vesper';ppt.title=title;ppt.subject=title;
    ppt.theme={headFontFace:'Calibri',bodyFontFace:'Calibri',lang:'ru-RU'};
    const cards=[];
    const blocks=text.split(/(?:\n\s*---\s*\n|\n(?=#{1,3} ))/g).filter(Boolean);
    for(const block of blocks){
      const rows=block.trim().split('\n').map(s=>s.trim().replace(/^#{1,4}\s*/, '').replaceAll('**','')).filter(Boolean);
      if(!rows.length)continue;
      const heading=rows[0].length<=82?rows.shift():title;
      const body=rows.join('\n');
      let offset=0;
      do{
        let end=Math.min(offset+365,body.length);
        if(end<body.length){
          const stop=Math.max(body.lastIndexOf('\n',end),body.lastIndexOf(' ',end));
          if(stop>offset+200)end=stop+1;
        }
        cards.push({heading,body:body.slice(offset,end).trim()});
        offset=end;
      }while(offset<body.length);
    }
    if(!cards.length||cards.length>80)throw Error('Поддерживается от 1 до 80 слайдов.');
    for(const [i,c] of cards.entries()){
      const slide=ppt.addSlide();
      slide.background={color:'241B32'};
      const put=(t,x,y,w,h,size,color,bold=false)=>slide.addText(t,{x,y,w,h,fontFace:'Calibri',fontSize:size,bold,color,
        fit:'shrink',margin:0,align:'left',valign:'middle',paraSpaceAfter:5,lang:'ru-RU',breakLine:false});
      for(let j=0;j<3;j++)slide.addShape(ppt.ShapeType.ellipse,{x:10.04+.72*j,y:-1.6+.81*j,w:4.7,h:4.7,
        line:{color:'BE6488',transparency:54},fill:{color:'8E497A',transparency:91}});
      put(title,.78,.39,10.6,.48,16,'F2ADCA',true);
      put(c.heading,.78,c.body?1.13:2.28,11.24,1.39,c.body?36:48,'FFFAFE',true);
      if(c.body)put(c.body,.81,2.77,11.48,3.54,c.body.length>210?20:25,'ECDCEB');
      slide.addShape(ppt.ShapeType.line,{x:.82,y:6.62,w:11.54,h:0,line:{color:'825272',width:1}});
      put(String(i+1).padStart(2,'0')+'   /   '+String(cards.length).padStart(2,'0'),.81,6.78,4,.34,13,'E4B0CC');
    }
    return Buffer.from(await ppt.write({outputType:'nodebuffer',compression:true}));
  }
  throw Error('Неизвестное расширение.');
}
module.exports={office,textTypes,officeText,extract,matrix,parseFile,compose};

