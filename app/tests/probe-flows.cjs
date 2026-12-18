module.exports=async({js,click,type,capture,wait,state,go,command,assert})=>{
  await go('commands');
  await click('.recipes button:nth-child(2)');
  await capture('workflow');
  await click('.recipes button:nth-child(3)');
  await click('#confirm');
  await type('.steps .flowNode input[type=number]',3);
  await type('.flowKeys','Ctrl+Alt+8');
  await click('.flowEditor .accent');
  await wait(()=>state.shortcuts.length===1);
  assert.equal(state.shortcuts[0].steps[0].count,3);
  assert.equal(state.shortcuts[0].hotkey,'Ctrl+Alt+8');
  await click('button[title="Изменить"]');
  await type('#commandPhrase','Разминка с Крул');
  await click('.flowEditor .accent');
  await wait(()=>state.shortcuts[0].phrase==='Разминка с Крул');
  assert.equal(state.shortcuts.length,1);
  await type('#commandPhrase','Тихий час');
  await type('.nodeType','web');
  await type('.flowDetail input','https://example.com');
  await click('.flowEditor .accent');
  await wait(()=>state.shortcuts.some(rule=>rule.steps[0].url==='https://example.com/'));
  await command('shortcut',{phrase:'проверка условий',steps:[{kind:'if',test:'focus',children:['wave'],otherwise:[
    {kind:'task',text:'Задание готово'},{kind:'repeat',count:2,children:[{kind:'note',text:'Повтор'}]}]}]});
  await command('runShortcut',state.shortcuts[0].id);
  await wait(()=>state.notes.filter(n=>n.text==='Повтор').length===2);
  assert.equal(state.todos[0].text,'Задание готово');
  console.log('PASS visual command save edit actions loops conditions');
};
