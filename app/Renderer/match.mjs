import {Chess} from '../Vendor/extras/chess.mjs';
const values={k:0,q:910,r:510,b:328,n:321,p:100};
const icons={w:{k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'},b:{k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'}};
export function evaluate(game,side){
  let score=0;
  for(const [y,row] of game.board().entries())for(const [x,p] of row.entries()){
    if(!p)continue;
    const advance=p.color==='w'?7-y:y;
    const center=7-Math.abs(x-3.5)-Math.abs(y-3.5);
    const bonus=p.type==='p'?4*advance+center*.65:p.type==='k'?-2*center:center*3.25;
    score+=(p.color===side?1:-1)*(values[p.type]+bonus);
  }
  return score;
}
export function bestMove(fen,depth=2){
  const game=new Chess(fen),side=game.turn();
  const search=(left,a,b)=>{
    if(!left)return evaluate(game,side);
    const ours=game.turn()===side;
    const moves=game.moves({verbose:true}).sort((u,v)=>(values[v.captured]||0)-(values[u.captured]||0));
    if(!moves.length)return game.isCheck()?(ours?-1:1)*(50000+left):0;
    let score=ours?-Infinity:Infinity;
    for(const m of moves){
      game.move(m);
      const next=search(left-1,a,b);
      game.undo();
      score=ours?Math.max(score,next):Math.min(score,next);
      if(ours)a=Math.max(a,score);else b=Math.min(b,score);
      if(b<=a)break;
    }
    return score;
  };
  let best=-Infinity,result;
  for(const move of game.moves({verbose:true})){
    game.move(move);
    const score=search(depth-1,best,Infinity);
    game.undo();
    if(score>best){best=score;result=move.san}
  }
  return result;
}
const duel=new Chess();
let current=null,side='w',hint=null,level=2,thinking=false,lastBoard,rev=0;
function ai(recommend=false){
  if(thinking||duel.isGameOver())return;
  const token=++rev;
  thinking=true;lastBoard?.();
  // Search off the rendering thread so the avatar can move during the game.
  const worker=new Worker(new URL('./move.mjs',import.meta.url),{type:'module'});
  const finish=answer=>{
    worker.terminate();
    if(token!==rev)return;
    thinking=false;
    if(recommend)hint=answer;
    else if(answer){duel.move(answer);current=hint=null}
    lastBoard?.();
  };
  worker.onmessage=e=>finish(e.data);
  worker.onerror=()=>finish(duel.moves()[0]);
  worker.postMessage({fen:duel.fen(),depth:recommend?2:level});
}
export function match(box,{el,button,card,stack,row,select,spacer,run,draft,toast}){
  const status=el('strong'),board=el('div','chessBoard'),log=el('small','chessLog');
  const promotion=select([['q','Ферзь'],['r','Ладья'],['n','Конь'],['b','Слон']],'q');
  const retry=button('Назад',()=>{
    rev++;thinking=false;current=hint=null;
    duel.undo();if(duel.turn()!==side)duel.undo();
    draw();
  },'undo-2');
  const suggest=button('Помощь',()=>ai(true),'lightbulb');
  function start(){
    rev++;thinking=false;duel.reset();current=hint=null;
    draw();
    if(side==='b')ai();
  }
  const play=button('Сначала',start,'rotate-ccw');
  const sides=select([['w','За белых'],['b','За чёрных']],side,value=>{side=value;start()});
  const difficulty=select([['1','Первая партия'],['2','Обычная'],['3','Сложная']],String(level),v=>level=+v);
  function draw(){
    const over=duel.isGameOver(),mine=duel.turn()===side;
    const moves=current?duel.moves({square:current,verbose:true}):[];
    board.replaceChildren();
    const history=duel.history({verbose:true}),last=history.at(-1);
    status.textContent=duel.isCheckmate()?(mine?'Мат. Крул победила':'Мат! Твоя победа'):over?'Ничья':thinking?'Считаю ходы…':
      hint?'Попробуй '+hint:(mine?'Твой ход':'Ход Крул')+(duel.inCheck()?' · шах':'');
    if(over)run('act',duel.isCheckmate()&&!mine?'applause':'curtsy');
    retry.disabled=thinking||history.length<=(side==='w'?0:1);
    suggest.disabled=!mine||over||thinking;
    log.textContent=history.map((m,i)=>(i%2?'':(i/2+1)+'. ')+m.san).slice(-16).join(' ');
    for(let i=0;i<64;i++){
      const n=side==='w'?i:63-i;
      const sq='abcdefgh'[n%8]+(8-Math.floor(n/8));
      const piece=duel.get(sq);
      const b=button(piece?icons[piece.color][piece.type]:'',()=>{
        if(thinking||!mine||over)return;
        if(moves.some(m=>m.to===sq)){
          duel.move({from:current,to:sq,promotion:promotion.value});
          current=hint=null;draw();ai();return;
        }
        current=piece?.color===side&&sq!==current?sq:null;
        hint=null;draw();
      },null,'square '+((n%8+Math.floor(n/8))%2?'dark':'light'),sq);
      b.dataset.square=sq;
      if(sq===current)b.classList.add('picked');
      if(last&&(last.from===sq||last.to===sq))b.classList.add('prior');
      if(moves.some(m=>m.to===sq))b.classList.add('legal');
      if(piece)b.classList.add(piece.color==='w'?'whitePiece':'blackPiece');
      if(i%8===0||i>55)b.dataset.hint=(i%8===0?sq[1]:'')+(i>55?sq[0]:'');
      board.append(b);
    }
  }
  box.append(card(stack(row(sides,difficulty),row(status,spacer(),retry,suggest,play),board,log,
     row(el('small','','Превращение пешки'),promotion),button('Обсудить позицию с Крул',()=>{
       if(thinking)return toast('Дождись хода.');
       draft('Я играю за '+(side==='w'?'белых':'чёрных')+'. Объясни позицию в шахматах простыми словами. FEN '+duel.fen()+'. Последние ходы '+duel.history().slice(-10).join(' '));
     },'messages-square'))));
  lastBoard=draw;draw();
}
