const test=require('node:test');
const assert=require('node:assert/strict');
const {makeRule,runSteps}=require('../Core/flows.cjs');
const toSteps=steps=>makeRule({phrase:'привет',steps},[],new Map()).rule.steps;
test('bounded visual chains reject invalid file provenance, URL and loops, retain edited choices',()=>{
  const fake='C:/selected/test.exe';
  assert.throws(()=>toSteps([{target:fake}]));
  assert.throws(()=>toSteps([{url:'file:///C:/table.xlsx'}]));
  assert.throws(()=>toSteps([{url:'https://me:password@example.com/'}]));
  assert.throws(()=>toSteps([{kind:'repeat',count:10,children:[{kind:'repeat',count:10,children:['book','book']}]}]));
  const rule=makeRule({phrase:'калькулятор',steps:[{token:'file'}]},[],new Map([['file',fake]])).rule;
  assert.equal(makeRule({...rule,phrase:'открой приложение'},[rule],new Map()).rule.steps[0].target,fake);
  assert.throws(()=>makeRule({...rule,hotkey:'Ctrl+Alt+V'},[rule],new Map()));
  assert.throws(()=>toSteps([{kind:'chord',app:'bad\nname',chord:'save'}]));
});
test('failed actions take the failure branch, repeats are explicit and a delay can be stopped',async()=>{
  const items=[];
  const data=toSteps(['wave',{kind:'if',test:'last',children:['dance'],otherwise:[{kind:'repeat',count:3,children:['book']}]}]);
  const ctx={pause:async()=>{},send(){},signal:new AbortController().signal};
  await runSteps(data,ctx,async s=>{if(s==='wave')throw Error('missing');items.push(s)});
  assert.deepEqual(items,['book','book','book']);
  const ctrl=new AbortController();
  const result=runSteps(toSteps([{kind:'delay',amount:3}]),{send(){},signal:ctrl.signal},async()=>{});
  ctrl.abort();
  await assert.rejects(result,{name:'AbortError'});
});
