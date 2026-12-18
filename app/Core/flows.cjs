'use strict';
const {setTimeout:pause}=require('node:timers/promises');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
const {examples,normalize}=require('./skills.cjs');
const strings=(v,max=400)=>String(v||'').trim().slice(0,max);
const chords=['save','find','all','copy','newtab','zoomIn','zoomOut','lineTop','lineEnd','nextTab','previousTab','restoreTab'];
function processName(value){
  const name=strings(value,80).replace(/\.exe$/i,'');
  if(!/^[\p{L}\d _.-]{1,80}$/u.test(name)||name==='.'||name==='..')throw Error('Напиши имя приложения, например notepad.exe.');
  return name;
}
function hotkey(value){
  const s=strings(value,40);
  if(!s)return '';
  if(!/^(?:Ctrl\+Alt|Ctrl\+Shift|Alt\+Shift)\+(?:[A-Z0-9]|F(?:[1-9]|1[0-2]))$/.test(s)||['Ctrl+Alt+V','Ctrl+Alt+K','Ctrl+Alt+P','Ctrl+Alt+T','Ctrl+Alt+G'].includes(s))throw Error('Выбери другую комбинацию клавиш.');
  return s;
}
function previousFiles(steps,allowed){
  for(const item of steps||[]){
    if(item.target)allowed.add(item.target);
    if(item.children)previousFiles(item.children,allowed);
    if(item.otherwise)previousFiles(item.otherwise,allowed);
  }
  return allowed;
}
function makeRule(data,rules,picked){
  const phrase=strings(data.phrase,90);
  const old=rules.find(rule=>rule.id===data.id);
  if(!normalize(phrase))throw Error('Укажи голосовую фразу.');
  const key=hotkey(data.hotkey);
  if(rules.some(c=>c!==old&&normalize(c.phrase)===normalize(phrase)))throw Error('Такая фраза уже есть.');
  if(key&&rules.some(r=>r!==old&&r.hotkey===key))throw Error('Комбинация занята другой командой.');
  const allowed=previousFiles(old?.steps,new Set());
  const tokens=new Set();
  let total=0,budget=0;
  function branch(rows,level=0,mult=1,optional=false){
    if(!Array.isArray(rows)||(!optional&&!rows.length)||level>3)throw Error('Добавь шаги. Поддерживаются три уровня вложенности.');
    return rows.map(item=>{
      if(++total>36||(budget+=mult)>120)throw Error('Упрости цепочку. До 36 блоков и до 120 действий с повторами.');
      if(typeof item==='string'&&Object.hasOwn(examples,item))return item;
      if(item?.token&&picked.has(item.token)||item?.target&&allowed.has(item.target)){
        const target=picked.get(item.token)||item.target;
        if(item.token)tokens.add(item.token);
        return {target,label:path.basename(target)};
      }
      if(item?.url){
        let url;
        try{url=new URL(item.url)}catch{throw Error('Проверь адрес сайта.')}
        if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.href.length>2500)throw Error('Укажи адрес сайта с https:// или http://.');
        return {url:url.href,label:url.hostname};
      }
      if(!item||typeof item!=='object')throw Error('Выбери программу или действие для каждого шага.');
      const kind=item.kind;
      if(['delay','volume','focus'].includes(kind)){
        const n=Number(item.amount);
        const [low,high,unit]=kind==='delay'?[.1,600,' с']:kind==='volume'?[0,100,'%']:[1,180,' мин'];
        if(!Number.isFinite(n)||n<low||n>high)throw Error('Проверь число в блоке «'+({delay:'пауза',volume:'звук',focus:'фокус'})[kind]+'».');
        return {kind,amount:n,label:({delay:'Ждать ',volume:'Звук ',focus:'Фокус '})[kind]+n+unit};
      }
      if(['bubble','note','task','say'].includes(kind)){
        const text=strings(item.text);
        if(!text)throw Error('Заполни текст действия.');
        return {kind,text,label:({bubble:'Показать',note:'Заметка',task:'Задача',say:'Произнести'})[kind]+' · '+text.slice(0,51)};
      }
      if(['activate','chord'].includes(kind)){
        const app=processName(item.app);
        if(kind==='chord'&&!chords.includes(item.chord))throw Error('Проверь сочетание клавиш.');
        return {kind,app,chord:item.chord,label:(kind==='activate'?'Перейти в ':'Клавиши · ')+app};
      }
      if(kind==='repeat'){
        const count=Number(item.count);
        if(!Number.isInteger(count)||count<2||count>10)throw Error('Укажи от 2 до 10 повторов.');
        return {kind,count,children:branch(item.children,level+1,mult*count),label:'Повторить × '+count};
      }
      if(kind==='if'){
        const test=item.test;
        if(!['last','playing','morning','evening','active','running','focus'].includes(test))throw Error('Выбери условие.');
        const app=['active','running'].includes(test)?processName(item.app):'';
        return {kind,test,app,children:branch(item.children,level+1,mult),otherwise:branch(item.otherwise||[],level+1,mult,true),label:'Если · '+({last:'успех',playing:'играет музыка',morning:'утро',evening:'вечер',active:'в фокусе '+app,running:'открыто '+app,focus:'таймер активен'})[test]};
      }
      throw Error('Выбери корректный шаг.');
    });
  }
  const steps=branch(data.steps);
  return {rule:{phrase,id:old?.id||randomUUID(),steps,hotkey:key},tokens};
}

async function runSteps(steps,ctx,perform){
  const {signal,desktop,state,board,send}=ctx;
  let previous=true,executed=0;
  const lines=[],failed=[];
  const check=()=>signal?.throwIfAborted();
  const delay=ms=>(ctx.pause||pause)(ms,undefined,{signal});
  async function condition(step){
    if(step.test==='last')return previous;
    if(step.test==='playing')return !!(await desktop.nowPlaying())?.playing;
    if(step.test==='focus')return !!state.focus?.until;
    const h=new Date().getHours();
    if(step.test==='morning')return h>=5&&h<12;
    if(step.test==='evening')return h>=18||h<5;
    return !!(await desktop.bridge.request(step.test+' '+step.app));
  }
  async function single(item){
    if(typeof item==='string'||item.target||item.url)return perform(item,ctx);
    switch(item.kind){
      case 'delay':await delay(Math.round(1000*item.amount));return;
      case 'volume':if(await desktop.bridge.request('volume '+Math.round(item.amount))===null)throw Error('Не удалось изменить громкость.');return item.label;
      case 'activate':
        if(!await desktop.bridge.request('activate '+item.app))throw Error('Не вижу окно '+item.app+'.');
        return 'Окно '+item.app+' открыто.';
      case 'chord':
        if(!await desktop.bridge.request('chord '+item.chord+' '+item.app))throw Error('Сочетание пропущено. Проверь активное окно '+item.app+' и отпусти клавиши.');
        return 'Клавиши переданы в '+item.app+'.';
      case 'note':case 'task':
        await board.command({op:item.kind==='note'?'addNote':'todo',value:item.text});
        return item.kind==='note'?'Записала заметку.':'Добавила задачу.';
      case 'focus':
        await board.command({op:'timer',value:'work',detail:item.amount*60});
        return item.label;
      case 'bubble':send('bubble',item.text);send('toast',item.text);return;
      case 'say':
        ctx.voice.speak(item.text,true);
        for(let i=0;i<800&&ctx.voice.job;i++)await delay(125);
        return;
      default:throw Error('Неподдерживаемый блок.');
    }
  }
  async function chain(branch){
    for(let i=0;i<branch.length;i++){
      const item=branch[i];check();
      if(++executed>120)throw Error('Слишком много повторов.');
      send('flowStatus',{step:executed,title:typeof item==='string'?examples[item]:item.label});
      if(item.kind==='if'){
        const match=await condition(item);
        await chain(match?item.children:item.otherwise);
        continue;
      }
      if(item.kind==='repeat'){
        for(let k=0;k<item.count;k++)await chain(item.children);
        continue;
      }
      if(executed>1&&item.kind!=='delay')await delay(280);
      try{
        const text=await single(item);
        check();previous=true;
        if(text)lines.push(text);
      }catch(error){
        check();previous=false;
        failed.push(error.message);
        if(branch[i+1]?.test!=='last')throw error;
      }
    }
  }
  try{
    await chain(steps);
    if(failed.length)lines.push('Пропустила. '+failed.join(' '));
    return {text:lines.join('\n')||'Готово.'};
  }finally{send('flowStatus',null)}
}
module.exports={makeRule,runSteps,hotkey,processName};
