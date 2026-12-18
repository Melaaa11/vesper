'use strict';
const {unzipSync,zipSync,strFromU8}=require('../Vendor/extras/fflate.cjs');
const {DOMParser,XMLSerializer}=require('../Vendor/extras/xmldom.cjs');
const nodes=(o,name)=>Array.from(o.getElementsByTagNameNS('*',name));
const serialized=doc=>Buffer.from(new XMLSerializer().serializeToString(doc));
const xml=buf=>{
  const raw=strFromU8(buf);
  if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('Небезопасный XML в документе.');
  return new DOMParser({onError(kind){if(kind!=='warning')throw Error('Повреждён документ.')}}).parseFromString(raw,'application/xml');
};
function replaceRuns(runs,from,to){
  if(!runs.length||!from)return 0;
  let all='';
  const marks=runs.map(node=>{
    const start=all.length;
    all+=node.textContent;
    return {start,end:all.length,node};
  });
  const starts=[];
  for(let i=all.indexOf(from);i!==-1;i=all.indexOf(from,i+from.length))starts.push(i);
  if(starts.length>4000)throw Error('Слишком много совпадений в одном абзаце.');
  for(const start of starts.reverse()){
    const end=start+from.length;
    for(const run of marks){
      if(run.end<=start||run.start>=end)continue;
      const t=run.node.textContent;
      run.node.textContent=t.slice(0,Math.max(0,start-run.start))+
        (start>=run.start&&start<run.end?to:'')+t.slice(Math.max(0,end-run.start));
      if(/^\s|\s$/.test(run.node.textContent))run.node.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
    }
  }
  return starts.length;
}
function addWord(doc,text,first){
  const body=nodes(doc,'body')[0],ns=body.namespaceURI;
  const before=first?body.firstChild:Array.from(body.childNodes).find(t=>t.localName==='sectPr')||null;
  const node=key=>doc.createElementNS(ns,'w:'+key);
  for(const line of text.split(/\r?\n/)){
    const p=node('p'),r=node('r'),t=node('t');
    t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
    t.textContent=line;
    r.appendChild(t);p.appendChild(r);
    body.insertBefore(p,before);
  }
}
function addExcel(doc,text){
  const {matrix}=require('./documents.cjs');
  const body=nodes(doc,'sheetData')[0],ns=body.namespaceURI;
  const previous=nodes(body,'row');
  let i=Number(previous.at(-1)?.getAttribute('r')||previous.length)||0;
  function column(n){
    let out='';
    for(++n;n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;
    return out;
  }
  let max=0;
  for(const cells of matrix(text)){
    if(++i>1048576)throw Error('В таблице не осталось свободных строк.');
    const row=doc.createElementNS(ns,'row');row.setAttribute('r',String(i));
    max=Math.max(max,cells.length);
    for(const [j,value] of cells.entries()){
      const c=doc.createElementNS(ns,'c');c.setAttribute('r',column(j)+i);
      if(/^-?(?:0|[1-9]\d{0,12})(?:\.\d{1,8})?$/.test(value)){
        const v=doc.createElementNS(ns,'v');v.textContent=value;c.appendChild(v);
      }else{
        const inline=doc.createElementNS(ns,'is'),t=doc.createElementNS(ns,'t');
        t.textContent=value;inline.appendChild(t);c.setAttribute('t','inlineStr');c.appendChild(inline);
      }
      row.appendChild(c);
    }
    body.appendChild(row);
  }
  const dim=nodes(doc,'dimension')[0];
  if(dim){
    const ref=dim.getAttribute('ref')||'A1';
    const old=(ref.split(':').at(-1).match(/[A-Z]+/)||['A'])[0];
    const end=column(Math.max(0,max-1));
    dim.setAttribute('ref',ref.split(':')[0]+':'+(old.length>end.length||old.length===end.length&&old>end?old:end)+i);
  }
}
function changeOffice(buffer,ext,plan){
  let bytes=0,count=0;
  const archive=unzipSync(buffer,{filter:entry=>{
    if(++count>2800||(bytes+=entry.originalSize)>54000000||entry.originalSize>20000000)throw Error('Слишком большой документ для изменения на месте.');
    if(/(^|\/)(?:\.\.|__proto__|constructor)(?:\/|$)|^\/|\\|vbaProject|_xmlsignatures/i.test(entry.name))throw Error('Не меняю подписанные файлы и документы с макросами.');
    return true;
  }});
  const paths=Object.keys(archive).filter(n=>({docx:/^word\/document\.xml$/,pptx:/^ppt\/slides\/slide\d+\.xml$/,
    xlsx:/^xl\/(?:worksheets\/sheet\d+|sharedStrings)\.xml$/})[ext].test(n)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  let changes=0,appended=false;
  for(const key of paths){
    const doc=xml(archive[key]);let changed=0;
    if(plan.op==='replace'){
      if(!plan.before||/[\r\n]/.test(plan.before+plan.after))throw Error('В документе Office выбери слова в одной строке.');
      for(const row of nodes(doc,ext==='xlsx'?key==='xl/sharedStrings.xml'?'si':'is':'p')){
        changed+=replaceRuns(nodes(row,'t'),plan.before,plan.after);
      }
      if(ext==='xlsx'&&/^-?\d+(\.\d+)?$/.test(plan.before)&&/^-?\d+(\.\d+)?$/.test(plan.after)){
        for(const cell of nodes(doc,'c')){
          if(!['n','',null].includes(cell.getAttribute('t'))||nodes(cell,'f').length)continue;
          const v=nodes(cell,'v')[0];
          if(v?.textContent===plan.before){v.textContent=plan.after;changed++}
        }
      }
    }else if(ext==='docx'&&['append','prepend'].includes(plan.op)){
      addWord(doc,plan.body,plan.op==='prepend');changed++;
    }else if(ext==='xlsx'&&key.includes('worksheets/')&&plan.op==='append'&&!appended){
      addExcel(doc,plan.body);appended=true;changed++;
    }
    if(changed)archive[key]=serialized(doc);
    changes+=changed;
  }
  if(!changes)throw Error(plan.op==='replace'?'Такого текста не нашла. Проверь регистр и пробелы.':'Структуру такого документа можно изменить в новой копии.');
  return {bytes:Buffer.from(zipSync(archive,{level:4})),changes};
}
module.exports={changeOffice,replaceRuns};
