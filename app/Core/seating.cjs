'use strict';
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const round=Math.round;
function distance(edge,home,line,side){
  const px=home.x+home.width*.5,py=home.y+home.height*line;
  const dx=Math.abs(px-clamp(px,edge.x,edge.right));
  return {px,dx,dy:Math.abs((side==='top'?edge.y:edge.bottom)-py)};
}
function cut(ranges,lo,hi){
  return ranges.flatMap(([l,r])=>r<=lo||l>=hi?[[l,r]]:[
    ...(l<lo?[[l,lo]]:[]),...(r>hi?[[hi,r]]:[])
  ]);
}
const minimum=home=>Math.min(home.height,Math.max(192,round(.54*home.height)));
function slot(edge,home,area,line,side,above=[],anchor=null,limit=home.height){
  const top=side==='top',rail=top?edge.y:edge.bottom;
  const maxY=area.y+area.height,maxX=area.x+area.width;
  if(rail<=area.y||rail>=maxY)return;
  // Match the projected hip joint, not the transparent edges of the canvas.
  const possible=Math.min(limit,home.height,(rail-area.y-2)/line,(maxY-rail-2)/(1-line),area.width/.89);
  const height=Math.floor(possible);
  if(height<minimum(home))return;
  const span=edge.right-edge.x;
  if(span<192||edge.bottom-edge.y<90)return;
  const width=round(height*home.width/home.height);
  const butt=Math.max(21,round(height*.098));
  // Preserve system menu and caption buttons on a framed window.
  const left=Math.max(edge.x+butt+(top?24:0),area.x+width*.5);
  const right=Math.min(edge.right-butt-(top?Math.min(149,span*.31):0),maxX-width*.5);
  if(left>right)return;
  let intervals=[[left,right]];
  for(const w of above){
    if(w.bottom<=rail-7||w.y>=rail+7)continue;
    intervals=cut(intervals,w.x-butt-4,w.right+butt+4);
    if(!intervals.length)return;
  }
  const {px,dx,dy}=distance(edge,home,line,side);
  const desired=anchor?edge.x+anchor.offset:px;
  const candidates=intervals.map(([l,r])=>clamp(desired,l,r));
  const centre=candidates.sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired))[0];
  const x=round(centre-width*.5),y=round(rail-line*height);
  const score=Math.hypot(dx+Math.abs(centre-px)*.31,dy)+
    (home.height-height)*1.3+(top?0:71)-(edge.active?230:0);
  return {id:edge.id,x,y,width,height,offset:centre-edge.x,side,rail,score};
}
function options(windows,home,area,line=.61,near=false){
  const free=[],fit=[];
  for(let i=0;i<windows.length;i++){
    const edge=windows[i],above=windows.slice(0,i);
    if(edge.cover||edge.right<area.x||edge.x>=area.x+area.width||edge.bottom<area.y||edge.y>area.y+area.height)continue;
    const relevant=above.filter(w=>w.right>edge.x&&w.x<edge.right);
    for(const side of ['top','bottom']){
      const {dx,dy,px}=distance(edge,home,line,side);
      if(near&&(dx>20||dy>Math.max(36,home.height*.113)))continue;
      const place=slot(edge,home,area,line,side,relevant);
      if(place&&(!near||Math.abs(place.x+place.width*.5-px)<home.width*.5+14)){
        free.push(place);
        continue;
      }
      if(!edge.adjustable)continue;
      // Attempt only the minimum vertical movement. Keep the original height
      // whenever possible. A last resort is to reduce it a small amount.
      const need=minimum(home)+9;
      const lo=Math.ceil(area.y+line*need)+4,hi=Math.floor(area.y+area.height-(1-line)*need)-4;
      const h=edge.bottom-edge.y;
      if(lo>hi)continue;
      const rail=side==='top'?edge.y:edge.bottom;
      if(rail>=lo&&rail<=hi)continue;
      const y=clamp(rail,lo,hi);
      const top=side==='top'?y:Math.max(area.y,y-h);
      const bottom=side==='top'?Math.min(area.y+area.height,top+h):y;
      const reduce=h-(bottom-top);
      if(bottom-top<225||reduce>h*.31||reduce<-.1)continue;
      const target=slot({...edge,y:top,bottom},home,area,line,side,relevant);
      if(!target||target.height<need-5)continue;
      const hidden=relevant.some(w=>w.y<=rail+4&&w.bottom>=rail-4&&w.x<=target.x+target.width*.5&&w.right>=target.x+target.width*.5);
      if(hidden)continue;
      fit.push({...target,top,bottom,edge,score:target.score+Math.abs(rail-y)+2*reduce+(side==='bottom'?53:0)});
    }
  }
  const sorted=a=>a.sort((x,y)=>x.score-y.score);
  return {free:sorted(free),fit:sorted(fit)};
}
function followSlot(edge,anchor,area,line,above=[]){
  const args=[edge,anchor.origin,area,line];
  return slot(...args,anchor.side,above,anchor)||
    slot(...args,anchor.side==='top'?'bottom':'top',above,anchor);
}
module.exports={options,slot,minimum,followSlot};
