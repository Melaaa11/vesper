const test=require('node:test');
const assert=require('node:assert/strict');
const {interpret,defaults,reminder}=require('../Core/skills.cjs');
const Voice=require('../Core/voice.cjs');

test('decodes spoken times and calendar boundaries',()=>{
  const now=new Date(2026,11,31,23,42).getTime();
  assert.equal(reminder('Напомни через пять минут закрыть окно',now).due,now+300000);
  assert.equal(reminder('Поставь таймер на две минуты',now).due,now+120000);
  assert.equal(reminder('таймер на 20 секунд',now).due,now+20000);
  assert.equal(reminder('Напомни завтра в 09:00 купить молоко',now).due,new Date(2027,0,1,9).getTime());
  assert.equal(reminder('Напомни в 08:15 проверить почту',now).text,'проверить почту');
  assert.equal(reminder('таймер на 0 минут',now),undefined);
});

test('parses only explicit local instructions',()=>{
  const s=defaults();
  assert.deepEqual(interpret('Крул, открой калькулятор!',s),{kind:'actions',steps:['calc']});
  assert.equal(interpret('Как открыть калькулятор?',s).kind,'chat');
  assert.equal(interpret('Заметка: красный закат',s).text,'красный закат');
  assert.equal(interpret('Запомни, что я люблю кофе',s).text,'я люблю кофе');
  assert.equal(interpret('Найди файл договор',s).kind,'file');
  s.shortcuts=[{phrase:'мой вечер',steps:['dance','play']}];
  assert.deepEqual(interpret('Мой вечер!',s).steps,['dance','play']);
});

test('isolates voice activation from unrelated speech and stale recognition',()=>{
  const result=[];
  const v=new Voice(defaults().settings,()=>{},text=>result.push(text));
  v.mode='wake';
  v.handle({type:'heard',id:0,text:'открой калькулятор'});
  v.handle({type:'heard',id:0,text:'кроу открой калькулятор'});
  v.handle({type:'heard',id:0,text:'кролл выключи звук'});
  v.mode='wake';
  v.handle({type:'heard',id:v.micId,text:'кролл помаши рукой'});
  assert.deepEqual(result,['открой калькулятор','помаши рукой']);
  v.close();
});
