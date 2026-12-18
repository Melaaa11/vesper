// Deliberately small grammar. No eval or Function.
export function calculate(formula){
  const s=formula.toLowerCase().replace(/,/g,'.').replace(/[x×·]/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/π/g,'pi').replace(/\s/g,'');
  if(!s||s.length>240)throw Error('Введи выражение до 240 знаков.');
  let at=0;
  const fail=()=>{throw Error('Проверь выражение около знака '+(at+1)+'.')};
  const get=c=>s[at]===c?(at++,true):false;
  const functions={sin:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,ln:Math.log,log:Math.log10,abs:Math.abs,round:Math.round};
  function value(){
    if(get('(')){const x=sum();if(!get(')'))fail();return x}
    const m=/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/.exec(s.slice(at));
    if(m){at+=m[0].length;return Number(m[0])}
    const name=/^[a-z]+/.exec(s.slice(at))?.[0];
    if(!name)fail();
    at+=name.length;
    if(name==='pi')return Math.PI;
    if(name==='e')return Math.E;
    if(!Object.hasOwn(functions,name)||s[at]!=='(')fail();
    return functions[name](value());
  }
  function power(){
    if(get('-'))return -power();
    if(get('+'))return power();
    let x=value();
    while(get('%'))x/=100;
    return get('^')?x**power():x;
  }
  function prod(){
    let x=power();
    for(;;){if(get('*'))x*=power();else if(get('/'))x/=power();else return x}
  }
  function sum(){
    let x=prod();
    for(;;){if(get('+'))x+=prod();else if(get('-'))x-=prod();else return x}
  }
  const result=sum();
  if(at!==s.length)fail();
  if(!Number.isFinite(result))throw Error('Значение вне диапазона. Проверь делитель и аргументы.');
  return Number(result.toPrecision(14));
}
