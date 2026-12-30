'use strict';
const NODE_W=182, NODE_H=176;
const boardTools=[['select','mouse-pointer-2','选择与移动 (V)'],['pan','hand','拖动画布 (H / 空格)'],['connect','cable','连接节点 (C)'],['memo','sticky-note','添加便签 (N)']];
let drag=null,spaceHeld=false,boardObserver=null,fitPending=false;
function graphHTML(){
  return `<section id="canvas" aria-label="设计画布">
  <div id="scene"><svg id="wires" viewBox="0 0 1 1" width="1" height="1" overflow="visible" aria-label="连线"></svg><div id="edges"></div><div id="nodes"></div><div id="transient"></div></div>
  <div class="floatbar tools">${boardTools.map(([mode,glyph,t])=>iconBtn('tool',glyph,t,'data-tool="'+mode+'"',18)).join('')}<i class="sep"></i>${iconBtn('arrange','layout-grid','自动整理节点')}${iconBtn('board-settings','settings-2','画布设置')}</div>
  <div id="boardStats"></div>
  <div class="floatbar zoom">${iconBtn('zout','minus','缩小')}<button data-do="zoom" id="zoomlevel" title="恢复 100%">100%</button>${iconBtn('zin','plus','放大')}<i class="sep"></i>${iconBtn('fit','scan','适应画布 (F)')}${iconBtn('zen','maximize-2','切换专注模式')}</div>
  <div id="legend"></div>
  <div id="toolhint" hidden></div>
  <div id="emptyBoard" hidden><div class="empty-icon">${ico('workflow',30)}</div><h2>从第一个节点开始</h2><p>选择一件已有设备，或写下你的新构思。</p><div class="row">${button('add','plus','添加节点','primary')}${button('memo','sticky-note','写便签')}</div></div>
  </section>`;
}
function nodeArt(n,v){
  if(n.item==='dst:spiderden'&&!v.custom&&!v.useSymbol&&collection.icons.spidereggsack)
    return imgTag(collection.icons.spidereggsack);
  return art(v,54,true,true);
}
function nodeCaption(n,v) {
  if(n.subtitle)return n.subtitle;
  if(isBundle(v))return (v.products||[]).length+' 种材料';
  if(v.power===0&&v.extra?.接口)return v.extra.接口;
  if(v.power!=null)return prettyPower(Math.abs(v.power))+(v.power<0?' 发电':'');
  return v.sub||v.kind;
}
function nodeInterior(n){
  const v=item(n.item),isNote=v.kind==='设计笔记';
  const footer=isNote?'':nodeCaption(n,v);
  const title=n.title||v.name;
  const mode=isBundle(v)?'bundle':isSource(v)?'native':isIdea(v.id)?'idea':'mod';
  return `<div class="n-inner ${mode} ${isNote?'note-node':''}">
    <div class="n-top">${isNote?ico('sticky-note',15):sourceChip(v)}${n.qty>1?'<span class="n-qty">×'+n.qty+'</span>':''}
    ${iconBtn('node-menu','ellipsis','节点操作',idAttr(n.id),17)}</div>
    ${isNote?`<strong>${h(title)}</strong><p>${h(v.summary||'在右侧写下设计想法…')}</p>`:
    `<div class="n-art">${nodeArt(n,v)}</div>
    <strong title="${h(title)}">${h(nonempty(title))}</strong>
    <div class="n-sub">${v.power&&!n.subtitle?ico('zap',13):''}${h(footer)}</div>`}
  </div>`;
}
// Phones project landscape layouts onto a portrait viewport. Stored coordinates and exports stay unchanged.
function plotPoint(n,vertical=ui.vertical){return vertical?{x:n.y,y:n.x}:n;}
function plotSide(side,vertical=ui.vertical){return vertical?({left:'top',right:'bottom',top:'left',bottom:'right'})[side]:side;}
function portrait(c){const b=bounds();return c.clientWidth<580&&c.clientHeight>c.clientWidth*1.17&&b.w>b.h*1.1;}
function nodeHTML(n){
  const point=plotPoint(n);
  return `<article class="node" data-node="${n.id}" aria-label="${h(display(n.item))}" tabindex="0" style="left:${point.x}px;top:${point.y}px">
  ${nodeInterior(n)}
  ${['left','right','top','bottom'].map(side=>`<span class="port ${side}" data-port="${side}" title="拖动或点击连接"></span>`).join('')}
  </article>`;
}
function geometry(a,b,fromPort,toPort) {
  const x1=a.x+NODE_W/2,y1=a.y+NODE_H/2,x2=b.x+NODE_W/2,y2=b.y+NODE_H/2;
  const dx=x2-x1,dy=y2-y1,across=Math.abs(dx)>=Math.abs(dy);
  let u=fromPort||(across?dx>=0?'right':'left':dy>=0?'bottom':'top');
  let v=toPort||(across?dx>=0?'left':'right':dy>=0?'top':'bottom');
  const dirs={left:[-1,0],right:[1,0],top:[0,-1],bottom:[0,1]};
  if(!Object.hasOwn(dirs,u)||!Object.hasOwn(dirs,v))return geometry(a,b);
  let [ox,oy]=dirs[u],[ex,ey]=dirs[v];
  let x=x1+ox*NODE_W/2,y=y1+oy*NODE_H/2,X=x2+ex*NODE_W/2,Y=y2+ey*NODE_H/2;
  let length=Math.max(40,Math.min(240,.47*Math.max(Math.abs(X-x),Math.abs(Y-y))));
  if(ox*(X-x)<0||oy*(Y-y)<0||ex*(x-X)<0||ey*(y-Y)<0)length+=30;
  let ax=x+ox*length,ay=y+oy*length,bx=X+ex*length,by=Y+ey*length;
  return {u,v,x,y,X,Y,px:(x+X+3*(ax+bx))/8,py:(y+Y+3*(ay+by))/8,path:`M${x} ${y} C${ax} ${ay} ${bx} ${by} ${X+ex*7} ${Y+ey*7}`};
}
function wireData(b=board(),vertical=false){
  const nodes=new Map(b.nodes.map(n=>[n.id,plotPoint(n,vertical)]));
  const edges=b.edges.map(e=>({e,g:geometry(nodes.get(e.from),nodes.get(e.to),plotSide(e.port1,vertical),plotSide(e.port2,vertical))}));
  const occupied=new Map();
  for(const {e,g} of edges) {
    const key=[e.from,e.to].sort().join('~');
    const count=occupied.get(key)||0;occupied.set(key,count+1);
    if(count) {
      const d=Math.max(32,Math.ceil(count/2)*52)*(count%2?1:-1);
      const dx=Math.abs(g.Y-g.y)>Math.abs(g.X-g.x)?d:0,dy=dx?0:d;
      g.path=`M${g.x} ${g.y} Q${g.px+2*dx} ${g.py+2*dy} ${g.X} ${g.Y}`;g.px+=dx;g.py+=dy;
    }
  }
  return edges;
}
function wireSVG(list){
  const defs=Object.entries(flows).map(([k,[name,color]])=>`<marker id="tip-${k}" viewBox="0 0 10 10" orient="auto" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse"><path d="M1,1 L9,5 L1,9" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></marker>`).join('');
  return '<defs>'+defs+'</defs>'+list.map(({e,g})=>`<g data-wire="${e.id}" stroke="${flows[e.type][1]}" fill="none">
    <path d="${g.path}" class="wire-hit" stroke="transparent" stroke-width="18"/>
    <path d="${g.path}" class="wire ${e.type}" stroke-width="2" ${e.type==='signal'||e.type==='note'?'stroke-dasharray="6 5"':''} marker-end="url(#tip-${e.type})"/>
    <circle cx="${g.x}" cy="${g.y}" r="4.15" fill="white" stroke-width="2.25"/>
    </g>`).join('');
}
function drawWires(){
  if(!$('#wires'))return;
  const list=wireData(board(),ui.vertical);
  $('#wires').innerHTML=wireSVG(list);
  $('#edges').innerHTML=list.map(({e,g})=>`<button class="line-label ${e.type}" style="left:${g.px}px;top:${g.py}px;--ink:${flows[e.type][1]}" data-edge="${e.id}" title="${h(e.label+' · '+flows[e.type][0])}">${e.type==='signal'?ico('radio',13):''}${h(e.label||flows[e.type][0])}</button>`).join('');
  $$('#nodes .node .port').forEach(x=>x.classList.remove('linked'));
  for(const {e,g} of list){
    $idNode(e.from)?.querySelector('.port.'+g.u)?.classList.add('linked');
    $idNode(e.to)?.querySelector('.port.'+g.v)?.classList.add('linked');
  }
  markSelection();
}
const $idNode=id=>$('#nodes [data-node="'+id+'"]');
function markSelection(){
  $$('#nodes .node').forEach(el=>{
    el.classList.toggle('active',el.dataset.node===ui.selected);
    el.classList.toggle('start',el.dataset.node===ui.connection?.id);
  });
  $$('#edges [data-edge],#wires [data-wire]').forEach(el=>el.classList.toggle('active',(el.dataset.edge||el.dataset.wire)===ui.edge));
}
function overviewBar(){
  if(!$('#boardStats'))return;
  const b=board(),s=stats(b);
  $('#boardStats').innerHTML=`<button data-do="overview" class="meter" title="查看画布概览、材料和用电明细">
    ${ico('zap',15)} <span>预计负载</span> <b>${prettyPower(s.input)}</b>${s.unknown?'<sup>+</sup>':''}${ico('chevron-right',14)}</button>`;
  const kinds=Object.keys(flows).filter(k=>b.edges.some(e=>e.type===k));
  $('#legend').innerHTML=kinds.map(k=>`<span style="--ink:${flows[k][1]}" class="legend-entry ${k}"><i></i>${flows[k][0]}</span>`).join('');
  $('#emptyBoard').hidden=!!b.nodes.length;
}
function graphMount(fit){
  const c=$('#canvas');if(!c)return;
  if(fit||!ui.graphBox)ui.vertical=portrait(c);
  $('#nodes').innerHTML=board().nodes.map(nodeHTML).join('');
  drawWires();overviewBar();setTool(ui.tool, false);
  c.addEventListener('wheel',evt=>{
    if(evt.target.closest('.floatbar'))return;
    evt.preventDefault();
    if(evt.shiftKey&&!evt.ctrlKey){ui.tx-=evt.deltaY;ui.ty-=evt.deltaX;transformGraph();return;}
    const rect=c.getBoundingClientRect();
    zoomBy(ui.zoom*Math.exp(-evt.deltaY*.00135),evt.clientX-rect.left,evt.clientY-rect.top);
  },{passive:false});
  c.addEventListener('pointerdown',pointerStart);
  c.addEventListener('contextmenu',e=>{
    const target=e.target.closest('[data-node]');
    if(target){e.preventDefault();nodeMenu(target.dataset.node,e.clientX,e.clientY);}
  });
  c.addEventListener('dblclick',e=>{
    if(e.target.closest('[data-node]')){$('#details [data-bind="name"]')?.select();return;}
    if(e.target.closest('button,[data-wire],.floatbar'))return;
    openPicker(screenPoint(e.clientX,e.clientY));
  });
  c.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('application/x-kei-id'))e.preventDefault()});
  c.addEventListener('drop',e=>{const id=e.dataTransfer.getData('application/x-kei-id');if(base(id)){e.preventDefault();addItem(id,screenPoint(e.clientX,e.clientY));}});
  if(fit||!ui.graphBox)fitGraph();else transformGraph();
  ui.graphBox={w:c.clientWidth,h:c.clientHeight};
  boardObserver?.disconnect();
  boardObserver=new ResizeObserver(()=>{
    if(!c.isConnected||!c.clientWidth)return;
    const old=ui.graphBox;
    if(old&&(old.w!==c.clientWidth||old.h!==c.clientHeight)){
      if(fitPending||ui.autofit||ui.vertical!==portrait(c))fitGraph();
      else {ui.tx+=(c.clientWidth-old.w)/2;ui.ty+=(c.clientHeight-old.h)/2;transformGraph();}
      ui.graphBox={w:c.clientWidth,h:c.clientHeight};fitPending=false;
    }
  });
  boardObserver.observe(c);
}
function refreshCard(id){
  if(!$('#canvas'))return;
  for(const n of board().nodes)if(n.item===id){
    const el=$idNode(n.id);if(!el)continue;
    el.querySelector('.n-inner').outerHTML=nodeInterior(n);el.setAttribute('aria-label',display(n.item));
  }
  overviewBar();
}
function bounds(b=board(),vertical=false){
  if(!b.nodes.length)return {x:0,y:0,w:NODE_W,h:NODE_H};
  const xs=b.nodes.map(n=>vertical?n.y:n.x),ys=b.nodes.map(n=>vertical?n.x:n.y);
  const x=Math.min(...xs),y=Math.min(...ys);
  return {x,y,w:Math.max(...xs)-x+NODE_W,h:Math.max(...ys)-y+NODE_H};
}
function fitGraph(){
  const c=$('#canvas');if(!c)return;
  const vertical=portrait(c);
  if(ui.vertical!==vertical){
    ui.vertical=vertical;
    $('#nodes').innerHTML=board().nodes.map(nodeHTML).join('');
    drawWires();
  }
  const {x,y,w,h}=bounds(board(),ui.vertical),sw=c.clientWidth,sh=c.clientHeight;
  const pad=sw<580?18:40;
  ui.zoom=clamp(Math.min((sw-pad*2)/w,(sh-(sh<540?115:172))/h),.10,sw>1100?1.32:1.18);
  ui.tx=(sw-w*ui.zoom)/2-x*ui.zoom;ui.ty=(sh-h*ui.zoom)/2-y*ui.zoom;
  ui.autofit=true;transformGraph();
}
function transformGraph(){
  const c=$('#canvas');if(!c)return;
  $('#scene').style.transform='translate('+ui.tx+'px,'+ui.ty+'px) scale('+ui.zoom+')';
  c.style.backgroundPosition=ui.tx+'px '+ui.ty+'px';
  const step=22*clamp(ui.zoom,.65,1.6);
  c.style.backgroundSize=step+'px '+step+'px';
  $('#zoomlevel').textContent=Math.round(ui.zoom*100)+'%';
}
function zoomBy(z,x,y){
  const c=$('#canvas');if(!c)return;
  x=x??c.clientWidth/2;y=y??c.clientHeight/2;
  const next=clamp(z,.10,2.5);
  ui.tx=x-(x-ui.tx)*next/ui.zoom;ui.ty=y-(y-ui.ty)*next/ui.zoom;ui.zoom=next;ui.autofit=false;transformGraph();
}
function screenPoint(x,y){
  const r=$('#canvas').getBoundingClientRect();
  return {x:(x-r.left-ui.tx)/ui.zoom,y:(y-r.top-ui.ty)/ui.zoom};
}
function setTool(t,reset=true){
  ui.tool=t;if(reset)ui.connection=null;
  const c=$('#canvas');if(!c)return;
  c.dataset.tool=t;
  $$('.floatbar .ib[data-tool]').forEach(el=>el.classList.toggle('active',el.dataset.tool===t));
  const hint=$('#toolhint');hint.hidden=t==='select'||t==='pan';
  hint.textContent=t==='memo'?'点击空白区域添加便签 · Esc 取消':ui.connection?'选择目标节点 · Esc 取消':'选择起点，或拖动端口连线';
  markSelection();
}
function addEdge(a,b,p1,p2){
  if(!a||!b||a===b)return;
  const found=board().edges.find(e=>e.from===a&&e.to===b);
  if(found){setTool('select');focusEdge(found.id);return;}
  const e={id:key('e'),from:a,to:b,type:'flow',label:''};
  if(p1)e.port1=p1;
  if(p2)e.port2=p2;
  mutate(()=>board().edges.push(e),false);
  setTool('select');drawWires();overviewBar();focusEdge(e.id);
  $('#details [data-bind="label"]')?.focus();
}
function connectTo(target,port){
  if(ui.connection){
    if(ui.connection.id!==target)addEdge(ui.connection.id,target,ui.connection.side,port);
    else setTool('select');
  }else{
    ui.connection={id:target,side:port};setTool('connect',false);
  }
}
function pointerStart(e){
  if(drag||e.button>1||e.target.closest('button,.floatbar,#emptyBoard,#legend'))return;
  const c=$('#canvas'),p=screenPoint(e.clientX,e.clientY);
  const el=e.target.closest('[data-node]'),wire=e.target.closest('[data-wire]'),port=e.target.closest('[data-port]');
  const isPan=spaceHeld||ui.tool==='pan'||e.button===1;
  if(!isPan&&wire){focusEdge(wire.dataset.wire);return;}
  if(!isPan&&ui.tool==='memo'&&!el){createMemo(p);return;}
  e.preventDefault();closeMenu();
  const id=!isPan&&el?.dataset.node, ob=id&&node(id);
  let kind=!id?'pan':port||ui.tool==='connect'?'line':'node';
  drag={kind,id,ptr:e.pointerId,start:p,cx:e.clientX,cy:e.clientY,ox:ob?.x??ui.tx,oy:ob?.y??ui.ty,port:plotSide(port?.dataset.port),click:!isPan,view:c};
  c.setPointerCapture(e.pointerId);
}
function pointerMove(e){
  if(!drag||drag.ptr!==e.pointerId)return;
  const d=drag,dx=e.clientX-d.cx,dy=e.clientY-d.cy;
  if(!d.moved&&Math.hypot(dx,dy)<4)return;
  if(!d.moved){
    d.moved=true;
    d.view.classList.add('moving');
    if(d.kind==='node'){
      checkpoint();ui.selected=d.id;ui.edge=null;markSelection();$idNode(d.id).classList.add('dragging');
    }
  }
  if(d.kind==='pan'){
    ui.tx=d.ox+dx;ui.ty=d.oy+dy;ui.autofit=false;transformGraph();
  }else if(d.kind==='node'){
    const ob=node(d.id),step=e.altKey?1:4;
    const x=Math.round((d.ox+(ui.vertical?dy:dx)/ui.zoom)/step)*step,y=Math.round((d.oy+(ui.vertical?dx:dy)/ui.zoom)/step)*step;
    ob.x=x;ob.y=y;ui.autofit=false;
    const el=$idNode(d.id);
    el.style.left=plotPoint(ob).x+'px';el.style.top=plotPoint(ob).y+'px';drawWires();
  }else{
    const p=screenPoint(e.clientX,e.clientY);
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-node]');
    $$('#nodes .drop').forEach(n=>n.classList.remove('drop'));
    if(target&&target.dataset.node!==d.id)target.classList.add('drop');
    $('#transient').innerHTML=`<svg width="1" height="1" overflow="visible"><path d="M${d.start.x} ${d.start.y}L${p.x} ${p.y}" stroke="#5368ec" stroke-width="2.5" stroke-dasharray="5 4"/><circle cx="${p.x}" cy="${p.y}" r="5" fill="#5368ec"/></svg>`;
  }
}
function pointerEnd(e){
  if(!drag||drag.ptr!==e.pointerId)return;
  const d=drag;drag=null;
  d.view.classList.remove('moving');
  if(d.view.hasPointerCapture(e.pointerId))d.view.releasePointerCapture(e.pointerId);
  if(!$('#canvas'))return;
  $('#transient').innerHTML='';
  $$('#nodes .drop,#nodes .dragging').forEach(n=>n.classList.remove('drop','dragging'));
  if(d.kind==='node'){
    if(d.moved)saveSoon();
    if(!d.moved||!smallScreen())focusNode(d.id);
  }else if(e.type==='pointercancel')return;
  else if(d.kind==='line'){
    if(!d.moved){connectTo(d.id,d.port);return;}
    const dest=document.elementFromPoint(e.clientX,e.clientY);
    const id=dest?.closest('[data-node]')?.dataset.node;
    if(id&&id!==d.id)addEdge(d.id,id,d.port,plotSide(dest?.closest('[data-port]')?.dataset.port));
    else setTool('select');
  }else if(!d.moved&&d.click&&e.detail<2){
    if(ui.connection)setTool('select');
    else if(ui.inspector!=='closed')showBoardInfo();
  }
}
document.addEventListener('pointermove',pointerMove);
document.addEventListener('pointerup',pointerEnd);
document.addEventListener('pointercancel',pointerEnd);
function insertNode(id,x,y){
  const n={id:key(),item:id,x:Math.round(x),y:Math.round(y),qty:1,subtitle:'',notes:''};
  board().nodes.push(n);return n;
}
function spaceFor(pos){
  const b=board();
  if(!b.nodes.length)return {x:0,y:0};
  if(pos)return plotPoint({x:pos.x-NODE_W/2,y:pos.y-NODE_H/2});
  const {x,y}=bounds();
  const cols=Math.max(3,Math.ceil(Math.sqrt(b.nodes.length+1)));
  for(let i=0;i<=b.nodes.length*6;i++){
    let l=x+(i%cols)*278,t=y+Math.floor(i/cols)*292;
    if(b.nodes.every(n=>Math.abs(n.x-l)>NODE_W+10||Math.abs(n.y-t)>NODE_H+10))return {x:l,y:t};
  }
  return {x,y:y+bounds().h+100};
}
function addItem(id,pos,oldNode){
  if(!base(id))return;
  const {x,y}=spaceFor(pos);
  closeDialog();closeMenu();
  checkpoint();
  const n=insertNode(id,x,y);
  if(oldNode)Object.assign(n,{qty:oldNode.qty,notes:oldNode.notes,subtitle:oldNode.subtitle});
  openBoard(project.active,n.id);
  saveSoon();
}
function createMemo(pos){
  const rec={id:key('idea:'),name:'新便签',kind:'设计笔记',sub:'便签',summary:'',stage:0,symbol:'sticky-note'};
  const {x,y}=spaceFor(pos);
  checkpoint();project.ideas.push(rec);const n=insertNode(rec.id,x,y);
  openBoard(project.active,n.id);saveSoon();
  $('#details [data-bind="name"]')?.select();
}
function removeNode(id){
  if(!node(id))return;
  mutate(()=>{
    const b=board();b.nodes=b.nodes.filter(n=>n.id!==id);b.edges=b.edges.filter(e=>e.from!==id&&e.to!==id);
    resetSelection();ui.inspector='board';
  });
  notify('已从画布移除，可撤销');
}
function deleteEdge(id){
  mutate(()=>{board().edges=board().edges.filter(e=>e.id!==id);resetSelection();ui.inspector='board';});
}
function arrange(){
  if(!board().nodes.length)return;
  const b=board(),cols=Math.max(2,Math.ceil(Math.sqrt(b.nodes.length*1.25)));
  checkpoint();
  const left=new Set(b.nodes.map(n=>n.id)),sorted=[];
  function visit(id){if(!left.delete(id))return;sorted.push(node(id));b.edges.filter(e=>e.from===id).forEach(e=>visit(e.to));}
  b.nodes.filter(n=>!b.edges.some(e=>e.to===n.id)).forEach(n=>visit(n.id));
  for(const id of left)visit(id);
  sorted.forEach((n,i)=>{const row=Math.floor(i/cols);n.x=(row%2?cols-i%cols-1:i%cols)*278;n.y=row*276;});
  for(const e of b.edges){delete e.port1;delete e.port2;}
  saveSoon();render(true);
}


/* Turn a catalog entry into a new editable diagram. Ingredient nodes are
   references, so an intermediate device won't be counted as a second load. */
function planFor(o){
  const tech=isResearch(o);
  const ingredients=tech?o.materials:o.recipe;
  const named=(ingredients||[]).filter(x=>x.id&&x.id!==o.id&&base(x.id));
  const manual=(ingredients||[]).filter(x=>!named.includes(x));
  const title=tech?'研究':ingredients?.length?'配方':'关联';
  const left=named.map(m=>({id:m.id,relation:'× '+m.amount,note:tech?'研究材料':'制作材料',type:'flow'}));
  const right=[],used=new Set([o.id,...named.map(x=>x.id)]);
  function include(list,id,relation,out=false){
    if(!base(id)||used.has(id))return;
    used.add(id);list.push({id,relation,note:relation,out,type:'note'});
  }
  if(tech){
    for(const id of o.pre||[])include(right,id,'前置研究');
    for(const id of o.unlocks||[])include(right,id,'解锁',true);
  }else if(ingredients?.length){
    for(const id of o.links||[])if(id.startsWith('tech:'))include(right,id,'解锁条件');
    if(o.product)include(right,o.product,'产出',true);
  }else{
    for(const id of o.products||[])include(right,id,'产出',true);
    for(const id of o.links||[])include(left.length<=right.length?left:right,id,'关联',left.length>right.length);
  }
  if(!left.length&&!right.length)return null;
  return {title,left,right,tech,manual};
}
function makePlan(id) {
  const o=item(id),plan=planFor(o);
  if(!plan)return notify('请先关联图鉴条目或添加材料');
  const {title,left,right,tech,manual}=plan;
  const summary=['以「'+nonempty(o.name)+'」为中心，按当前'+title+'生成。连线记录生成时的条件，可独立调整。'];
  if(o.recipe?.length)summary.push('每次制作产量为 '+(o.give||1)+'。');
  if(manual.length)summary.push('未关联图鉴的材料有 '+manual.map(x=>x.name+' × '+x.amount).join('、')+'。');
  const layout={id:key('b'),name:nonempty(o.name)+' · '+title,glyph:tech?'network':'workflow',
    color:tech?'#26a38a':'#5465ec',summary:summary.join(''),nodes:[],edges:[]};
  const root={id:key(),item:id,x:0,y:0,qty:1,notes:'',subtitle:tech?'研究项目':''};
  layout.nodes.push(root);
  function column(parts,dir){
    parts.forEach(({id,relation,note,out,type},i)=>{
      const n={id:key(),item:id,x:348*dir,y:228*(i-(parts.length-1)/2),qty:1,notes:'',subtitle:note,role:'reference'};
      layout.nodes.push(n);
      const e={id:key('e'),from:out?root.id:n.id,to:out?n.id:root.id,label:relation,type};
      e.port1=dir*(out?1:-1)>0?'right':'left';
      e.port2=e.port1==='right'?'left':'right';
      layout.edges.push(e);
    });
  }
  column(left,-1);column(right,1);
  checkpoint();project.boards.unshift(layout);openBoard(layout.id,smallScreen()?null:root.id);saveSoon();
  notify('已创建'+title+'画布，参考节点不计入用电与材料');
}
