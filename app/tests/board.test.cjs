const test=require('node:test');
const assert=require('node:assert/strict');
const {timerState,timerCommand,fit,forecast,currencies,weatherLabel,Board}=require('../Core/board.cjs');
test('pausing a timer preserves its exact remaining time across restoration',()=>{
  const t={};timerCommand(t,'work',25*60,10);
  timerCommand(t,'pause',0,1510);
  assert.equal(timerState(t,4000).left,1498500);
  timerCommand(t,'resume',0,5045);
  assert.equal(timerState(t,6045).left,1497500);
  assert.equal(timerState(t,1580411).left,0);
  timerCommand(t,'reset');assert.equal(timerState(t).left,0);
  assert.throws(()=>timerCommand(t,'work',-1));
});
test('off-screen widget bounds recover on the current monitor',()=>{
  const a={x:-1280,y:-80,width:1280,height:720};
  for(const [x,y] of [[-5000,710],[1920,-3333],[0,0]]){
    const p=fit({width:411,height:251,x,y},a);
    assert.ok(p.x>=a.x&&p.x+p.width<=a.x+a.width);
    assert.ok(p.y>=a.y&&p.y+p.height<=a.y+a.height);
  }
});
test('weather and rate parsers handle nominal, negative temperatures and empty responses',async()=>{
  const w=await forecast('Тест',async url=>url.includes('geocoding')?{results:[{name:'Тест',latitude:0,longitude:0}]}:
    {current:{weather_code:71,temperature_2m:-5,apparent_temperature:-9,wind_speed_10m:5},
    daily:{time:['2026-03-01'],temperature_2m_max:[-2],temperature_2m_min:[-6],weather_code:[71]}});
  assert.equal(w.temp,-5);assert.equal(w.weather,'Снег');
  assert.equal(weatherLabel(96),'Гроза');
  await assert.rejects(forecast('Тест',async()=>({})));
  const c=await currencies(async()=>'<ValCurs Date="01.01.2010"><Valute ID="a"><CharCode>USD</CharCode><Value>700,00</Value><Nominal>10</Nominal></Valute></ValCurs>');
  assert.equal(c.rates.USD,70);assert.equal(c.date,'01.01.2010');
});
test('widget gets only its relevant data, and cannot create extra windows',async()=>{
  const state={settings:{},events:[],notes:[{text:'private'}]};
  const board=new Board({state,desktop:{},status:()=>({})});
  assert.equal(board.page('sys').notes,undefined);
  assert.equal(board.page('notes').notes[0].text,'private');
  await board.command({op:'widget',id:'clock'},'notes');
  assert.equal(board.windows.size,0);
});
