'use strict';
const {randomUUID}=require('node:crypto');
const {createChat}=require('./skills.cjs');
const clean=(v,n)=>String(v||'').trim().slice(0,n);
function gameOf(state,chat){
  return state.games?.find(g=>g.id===chat?.game);
}
function profile(state,{op,id,name,role,progress,fact}){
  const list=state.games??=[];
  let game=list.find(g=>g.id===id);
  if(op==='save'){
    name=clean(name,72);
    if(!name)throw Error('Напиши название игры.');
    if(id&&!game)throw Error('Игра не найдена.');
    if(!game){game={id:randomUUID(),facts:[]};list.unshift(game)}
    Object.assign(game,{name,role:clean(role,950),progress:clean(progress,3400)});
    for(const c of state.chats)if(c.game===game.id)c.title=name;
    return game;
  }
  if(!game)throw Error('Сначала сохрани эту игру.');
  if(op==='remove'){
    state.games=list.filter(g=>g!==game);
    for(const c of state.chats)if(c.game===id)delete c.game;
  }else if(op==='forget')game.facts=game.facts.filter(f=>f.id!==fact);
  else if(op==='open'){
    let chat=state.chats.find(c=>c.game===id);
    if(!chat){chat=createChat();chat.game=id;chat.title=game.name;state.chats.unshift(chat)}
    state.active=chat.id;
  }
  return game;
}
function gameInstructions(game){
  if(!game)return '';
  return ['Помогаешь в игре «'+game.name+'». Учитывай только её контекст. Не придумывай то, чего не видно на снимке.',
    game.role||'Подсказывай следующий шаг, без спойлеров и без выдуманных кнопок.',
    game.progress?'О прохождении со слов игрока — '+game.progress.slice(0,2000):'',
    ...game.facts.slice(0,8).map(f=>'Заметка игрока — '+f.text.slice(0,190))].filter(Boolean).join('\n');
}
module.exports={profile,gameOf,gameInstructions};
