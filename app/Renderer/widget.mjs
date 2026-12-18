import {attachWidget,pulse} from './tiles.mjs';
const id=new URL(location.href).searchParams.get('id');
const state=await window.vesper.run('board',{op:'get'});
document.body.dataset.theme=state.theme||'ruby';
attachWidget(id,state);
window.vesper.listen((key,value)=>{
  if(key!=='board')return;
  document.body.dataset.theme=value.theme||'ruby';
  pulse(value);
});
document.body.dataset.ready='true';
