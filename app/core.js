'use strict';
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=(name,size=18,cls='')=>`<svg class="ico ${cls}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${Object.hasOwn(GLYPHS,name)?GLYPHS[name]:GLYPHS.box}</svg>`;
const iconBtn=(action,glyph,title,extra='',size=18)=>`<button type="button" class="ib" data-do="${action}" title="${h(title)}" aria-label="${h(title)}" ${extra}>${ico(glyph,size)}</button>`;
const button=(action,glyph,title,style='',extra='')=>`<button type="button" class="btn ${style}" data-do="${action}" ${extra}>${glyph?ico(glyph,16):''}${h(title)}</button>`;
const fieldOpt=(val,label,sel)=>`<option value="${h(val)}"${String(val)===String(sel)?' selected':''}>${h(label)}</option>`;
const glyphs=['workflow','bug','wheat','zap','flower-2','piggy-bank','shield','sprout','flask-conical','box','paw-print','cpu','lightbulb','bot','factory','radar','disc-3','battery','leaf','crosshair','network','notebook-pen','target','gem','sun','rocket','pickaxe','book-open','egg','fish','cog','package','flag','milk','heart','bird'];
const colors=['#5465ec','#7462d8','#26a38a','#579ad9','#d97885','#d69b38','#57a46f','#cf7248','#76859e'];
const kinds={
 '工业设备':'factory','电力系统':'zap','信号自动化':'circuit-board','农业与基因':'sprout','协议':'disc-3','物品与材料':'package','角色与成长':'sparkles','无人机':'bot','巨兽记录':'swords','矿物样本':'gem','外观':'palette','科技研究':'flask-conical','交互动作':'mouse-pointer-2','模组设置':'sliders-horizontal','原版参照':'paw-print','产物组合':'boxes','生物':'rabbit','设计笔记':'sticky-note','其他':'shapes'
};
const modes={board:['workflow','设计画布'],ideas:['lightbulb','构思看板'],catalog:['boxes','内容图鉴'],tech:['network','科技研究'],params:['sliders-horizontal','数值参数'],files:['folder-open','项目文件'],gallery:['shapes','群友投稿']};
const stages=['灵感','设计中','待验证','已定稿'];
const flows={flow:['物资流','#6574dd'],signal:['控制信号','#159b85'],power:['电力','#e49733'],note:['关联','#909bad']};
const collection=window.KEI_DATA, meta=collection.meta, sourceText=window.KEI_SOURCES;
const originals=new Map(collection.items.map(v=>[v.id,v]));
const sourceMap=new Map(collection.files.map(x=>[x.file,x]));
const lsKey='kei.studio.project.v1';
const clone=x=>structuredClone(x);
const key=(prefix='n')=>prefix+Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4);
const norm=s=>String(s??'').toLowerCase().replace(/[\s._\-·/]/g,'');
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const nonempty=(s,fallback='未命名')=>String(s??'').trim()||fallback;
const idAttr=id=>'data-id="'+h(id)+'"';
const prettyPower=x=>Math.round(x*100)/100+' W';
const safeColor=x=>/^#[0-9a-f]{6}$/i.test(x)?x:colors[0];
const isEditable=el=>el?.matches('input,textarea,select,[contenteditable=true]');
const prettyDate=t=>new Date(t).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const validImg=s=>typeof s==='string'&&(/^(?:media|app)\/[A-Za-z0-9_.\-/]+\.(?:svg|webp|png|jpg)$/.test(s)&&!s.includes('..')||/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(s));
const isResearch=o=>o.id.startsWith('tech:')||o.kind==='科技研究';
const isBundle=o=>o.kind==='产物组合';
const isIdea=id=>String(id).startsWith('idea:');
const imgTag=(p,alt='',attrs='')=>validImg(p)?`<img draggable="false" src="${h(p)}" alt="${h(alt)}" ${attrs}>`:'';
const fileArt=s=>s?.image?imgTag(s.image):ico('file-code');
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
let project,errState=null;
const ui={
 mode:'board', selected:null, edge:null, record:null, inspector:'item', detailTab:'base',
 rail:innerWidth>=1080, tx:0,ty:0,zoom:1,tool:'select', connection:null,graphBox:null,
 q:'', kind:'全部',sub:'', scope:'模组', grid:true,sort:'默认',starsOnly:false, limit:56,
 techQ:'',techTier:0,techSel:null,ideaQ:'',paramQ:'',paramOnly:false,
 fileQ:'', fileType:'全部', file:'README.md',line:0, match:0, codeQ:'',textSearch:false,
 searchType:'all',pickerQ:'',pickerKind:'常用',pickTarget:null, saved:false
};
const board=()=>project.boards.find(x=>x.id===project.active)||project.boards[0];
const node=(id=ui.selected)=>board()?.nodes.find(n=>n.id===id);
const edge=(id=ui.edge)=>board()?.edges.find(n=>n.id===id);
const idea=id=>project.ideas.find(i=>i.id===id);
const base=id=>originals.get(id)||idea(id);
const item=id=>{
  const b=base(id);
  if(!b)return {id,name:'未收录 · '+id,kind:'其他',sub:'来源已变更',summary:'原资料已更新，可在设计稿中保留该条目。',...project.changes[id]};
  return {...b,...project.changes[id]};
};
const allItems=()=>[...project.ideas,...collection.items].map(b=>({...b,...project.changes[b.id]}));
const edited=id=>Object.hasOwn(project.changes,id);
const starred=id=>project.stars.includes(id);
const placeCount=id=>project.boards.filter(b=>b.nodes.some(n=>n.item===id)).length;
const display=id=>item(id).name||'未命名';
const iconName=o=>o.symbol||kinds[o.kind]||'box';
const isSource=o=>o.kind==='原版参照'||o.id.startsWith('dst:');
function origin(o) {
  if(isBundle(o))return ['产物','violet','boxes'];
  if(isIdea(o.id))return ['构思','amber','lightbulb'];
  if(edited(o.id))return ['已改','amber','pencil'];
  if(isSource(o))return ['原版','leaf','leaf'];
  return ['模组','blue','box'];
}
function sourceChip(o,withIcon=false){
  const [text,tone,icon]=origin(o);
  return `<span class="chip ${tone}">${withIcon?ico(icon,12):''}${text}</span>`;
}
function artPath(o,large=false,animated=false){
  if(o.custom)return o.custom;
  if(o.useSymbol)return '';
  if(animated&&!reduceMotion.matches&&o.anim)return o.anim;
  return large?(o.still||o.icon):(o.icon||o.still);
}
function art(o,size=40,large=false,animate=false) {
  if(!o.custom&&!o.useSymbol&&isBundle(o)&&o.products?.length)return `<span class="bundle-art">${o.products.slice(0,3).map(id=>(imgTag(artPath(item(id)),display(id))||ico(iconName(item(id)),26))).join('')}</span>`;
  const pic=artPath(o,large,animate);
  return imgTag(pic,'',large?'':'loading="lazy"')||ico(iconName(o),size);
}
function originMatch(o,q){
  if(!q.trim())return true;
  const txt=norm([o.name,o.id,o.kind,o.sub,o.summary,o.notes,...o.tags||[],...o.aliases||[],...Object.values(o.extra||{}),...[...(o.recipe||[]),...(o.materials||[])].map(x=>x.name),...(o.products||[]).map(display)].join(' '));
  return q.trim().split(/\s+/).every(s=>txt.includes(norm(s)));
}
const score=(o,q)=>{let s=norm(q),v=norm(o.name);return s===v||norm(o.id)===s?0:v.startsWith(s)?1:v.includes(s)?2:norm(o.id).includes(s)?3:4};
function findRecords(list,q) {
  if(!q.trim())return list;
  return list.filter(o=>originMatch(o,q)).sort((a,b)=>score(a,q)-score(b,q));
}
function stats(b=board()){
  const mats=new Map(),research=new Map();let input=0,output=0,unknown=0,plans=0;
  function collect(rows,list,times){
    for(const m of list||[]){
      const k=m.id||m.name,amt=Number(m.amount);
      if(!rows.has(k))rows.set(k,{...m,amount:0});
      const row=rows.get(k);
      if(String(m.amount).trim()&&Number.isFinite(amt)&&typeof row.amount==='number')row.amount+=amt*times;
      else row.amount='动态';
    }
  }
  b.nodes.forEach(n=>{
    if(n.role==='reference')return;
    let r=item(n.item),qty=n.qty||1;
    if(isIdea(r.id)&&!isBundle(r)&&r.kind!=='设计笔记'){plans++;if(r.power==null)unknown++;}
    if(r.power>0)input+=qty*r.power;
    if(r.power<0)output-=qty*r.power;
    collect(mats,r.recipe,Math.ceil(qty/Math.max(1,Number(r.give)||1)));
    collect(research,r.materials,qty);
  });
  return {input,output,plans,unknown,mats:[...mats.values()],research:[...research.values()]};
}
function notify(message,type='ok',ms=2700) {
  const bar=document.createElement('div');
  bar.className='toast '+type;bar.innerHTML=ico(type==='bad'?'circle-alert':'circle-check',17)+h(message);
  (dialog.open?($('.modal-content',dialog)||dialog):$('#notices')).append(bar);setTimeout(()=>bar.remove(),ms);
}
function downloadFile(name,data,mime='application/json'){
  const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:mime+';charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=name.replace(/[\\/:*?"<>|]/g,'-');a.click();
  setTimeout(()=>URL.revokeObjectURL(url),15000);
}
function stamp(){return new Date().toLocaleDateString('sv-SE')+'-'+new Date().toTimeString().slice(0,8).replaceAll(':','')}
function backup(){
  downloadFile('凯伊设计室-'+stamp()+'.json',JSON.stringify({format:'kei-studio',exported:new Date().toISOString(),source:{version:meta.version,revision:meta.revision},project},null,2));
}
function validate(p) {
  const assert=(ok,msg='文件结构不符合凯伊设计室格式')=>{if(!ok)throw new Error(msg)};
  function walk(x,d=0){
    assert(d<18);
    if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){
      assert(!['__proto__','prototype','constructor'].includes(k));
      walk(v,d+1);
    }
  }
  const obj=x=>!!x&&!Array.isArray(x)&&typeof x==='object';
  const str=x=>typeof x==='string';
  const value=x=>str(x)||Number.isFinite(x)||typeof x==='boolean';
  const strings=(x,keys)=>keys.every(k=>x[k]==null||str(x[k]));
  const isid=x=>str(x)&&/^[A-Za-z0-9_.:@-]{1,180}$/.test(x)&&!Object.hasOwn(Object.prototype,x)&&x!=='prototype';
  const uniq=arr=>Array.isArray(arr)&&arr.every(x=>obj(x)&&isid(x.id))&&new Set(arr.map(x=>x.id)).size===arr.length;
  walk(p);
  assert(p?.schema===1&&uniq(p.boards)&&p.boards.length&&uniq(p.ideas)&&obj(p.changes)&&obj(p.parameters)&&Array.isArray(p.stars)&&p.stars.every(isid));
  assert(p.boards.some(b=>b.id===p.active));
  for(const b of p.boards){
    assert(str(b.name)&&uniq(b.nodes)&&uniq(b.edges)&&str(b.summary)&&strings(b,['color','glyph']));
    const ids=new Set(b.nodes.map(n=>n.id));
    for(const n of b.nodes)assert(isid(n.item)&&Number.isFinite(n.x)&&Number.isFinite(n.y)&&Math.abs(n.x)<1e7&&Math.abs(n.y)<1e7&&Number.isInteger(n.qty)&&n.qty>=1&&n.qty<=9999&&strings(n,['title','subtitle','notes'])&&[undefined,'active','reference'].includes(n.role));
    for(const e of b.edges)assert(ids.has(e.from)&&ids.has(e.to)&&e.from!==e.to&&str(e.type)&&Object.hasOwn(flows,e.type)&&str(e.label)&&strings(e,['notes'])&&[e.port1,e.port2].every(side=>[undefined,null,'left','right','top','bottom'].includes(side)));
  }
  for(const o of p.ideas)assert(isIdea(o.id)&&str(o.name)&&str(o.kind));
  for(const [id,v] of Object.entries(p.changes))assert(isid(id)&&obj(v)&&!('id' in v));
  for(const [k,v] of Object.entries(p.parameters))assert(isid(k)&&str(v));
  for(const o of [...p.ideas,...Object.values(p.changes)]){
    for(const k of ['name','kind','notes','sub','symbol','summary','product'])if(k in o)assert(str(o[k]));
    for(const k of ['links','products','unlocks','pre'])if(k in o)assert(Array.isArray(o[k])&&o[k].every(isid));
    for(const k of ['tags','aliases','src'])if(k in o)assert(Array.isArray(o[k])&&o[k].every(str));
    for(const k of ['useSymbol','bundle'])if(k in o)assert(typeof o[k]==='boolean');
    if(o.tier!=null)assert(Number.isInteger(o.tier)&&o.tier>=0&&o.tier<=4);
    if(o.give!=null)assert(Number.isFinite(o.give)&&o.give>=1&&o.give<=9999);
    for(const k of ['recipe','materials'])if(k in o)assert(Array.isArray(o[k])&&o[k].every(m=>obj(m)&&str(m.name)&&value(m.amount)&&(!m.id||isid(m.id))));
    if(o.extra!=null)assert(obj(o.extra)&&Object.values(o.extra).every(value));
    if(o.outcomes!=null)assert(obj(o.outcomes)&&Object.entries(o.outcomes).every(([key,v])=>isid(key)&&str(v)));
    for(const k of ['custom','icon','anim','still'])if(o[k]!=null)assert(validImg(o[k]));
    if(o.stage!=null)assert(Number.isInteger(o.stage)&&o.stage>=0&&o.stage<stages.length);
    if(o.power!=null)assert(Number.isFinite(o.power));
  }
  return p;
}
const disk=location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname);
let remote=false,token='',revision='',saving=false,changed=false,writeTimer=null,blocked=false;
let before=[],after=[],editing=null,lastLocal=null,remembered=false;
function saveFlag(text,flag=''){
  ui.saveText=text;ui.saveFlag=flag;
  const el=$('#saving');
  if(el){el.className='save-state '+flag;el.innerHTML=ico(flag==='bad'?'circle-alert':flag==='busy'?'refresh-cw':'cloud-check',16)+'<span>'+h(text)+'</span>';}
}
async function request(url,data){
  const res=await fetch(url,{method:data===undefined?'GET':'POST',cache:'no-store',headers:data===undefined?{}:{'Content-Type':'application/json','X-Studio-Token':token},body:data===undefined?undefined:JSON.stringify(data)});
  if(res.status===409){blocked=true;throw Error('其他窗口已更新，请先导出备份，再重新加载。');}
  if(!res.ok)throw Error((await res.text()).slice(0,180)||'无法读写工作区');
  return res.json();
}
async function startStorage(){
  if(disk){
    const r=await fetch('/studio/state',{cache:'no-store'}).catch(()=>null);
    if(!r)throw Error('本地服务未响应。请重新双击「打开设计室.cmd」继续。');
    if(r.ok&&r.headers.get('Content-Type')?.includes('application/json')){
      const info=await r.json();
      if(info.studio===1){
        remote=true;token=info.token;revision=info.revision;
        project=info.project?validate(info.project):makeStudioProject();
        saveFlag('本地已保存');if(!info.project)saveSoon();
        return;
      }
    } else if(r&&r.status>=500)throw Error('工作区文件无法读取，原文件没有被覆盖。请检查 workspace 中的设计文件和备份。');
  }
  try {lastLocal=localStorage.getItem(lsKey);}catch{blocked=true;}
  project=lastLocal?validate(JSON.parse(lastLocal)):makeStudioProject();
  saveFlag(blocked?'仅本次会话':'浏览器保存',blocked?'bad':'');
  if(blocked)notify('浏览器禁用了本地保存，请及时导出 JSON 备份。','bad',8000);
}
function saveSoon(){
  markActionHistory();changed=true;
  if(blocked){saveFlag('请导出备份','bad');return;}
  if(!remote)return saveNow();
  saveFlag('正在保存','busy');
  clearTimeout(writeTimer);writeTimer=setTimeout(saveNow,240);
}
async function saveNow(){
  clearTimeout(writeTimer);
  if(saving||!changed||blocked)return;
  changed=false;saving=true;
  let ok=false;
  try{
    if(remote){
      const r=await request('/studio/save',{project,revision});
      revision=r.revision;
    }else{
      if(localStorage.getItem(lsKey)!==lastLocal){
        blocked=true;throw Error('项目已在其它标签页变更，请先导出备份，再重新加载。');
      }
      const text=JSON.stringify(project);
      localStorage.setItem(lsKey,text);lastLocal=text;
    }
    ok=true;
    saveFlag(remote?'本地已保存':'浏览器已保存');
  }catch(e){
    if(remote&&e.name==='TypeError')e=Error('本地服务未响应，请先导出 JSON 备份，再重新双击「打开设计室.cmd」。');
    changed=true;saveFlag('未保存','bad');notify(e.name==='QuotaExceededError'?'本地空间不足，请导出 JSON 并使用磁盘模式。':e.message,'bad',6600);
  }finally{
    saving=false;
    if(changed&&ok)saveSoon();
  }
}
window.addEventListener('beforeunload',e=>{if(changed||saving){e.preventDefault();e.returnValue=true;}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&changed)saveNow()});
function checkpoint(group=null){
  if(group&&editing===group)return;
  before.push(JSON.stringify(project));
  if(before.length>50)before.shift();
  while(before.length>2&&before.reduce((a,b)=>a+b.length,0)>24e6)before.shift();
  editing=group;after=[];
}
function mutate(fn,redraw=true){
  checkpoint();fn();saveSoon();
  if(redraw)render();
}
function undo(redo=false){
  const a=redo?after:before,b=redo?before:after;
  if(!a.length)return;
  const prior=project.active;
  b.push(JSON.stringify(project));project=JSON.parse(a.pop());editing=null;
  if(!node()||ui.mode==='board'&&prior!==project.active){ui.selected=null;ui.inspector='board';}
  if(!edge())ui.edge=null;
  if(ui.record&&!base(ui.record))ui.record=null;
  ui.connection=null;saveSoon();render(prior!==project.active);notify(redo?'已重做':'已撤销');
}
function changeProp(id,k,v){
  if(isIdea(id)&&idea(id))idea(id)[k]=v;
  else {
    const changes=project.changes[id]??={};
    if(JSON.stringify(originals.get(id)?.[k])===JSON.stringify(v))delete changes[k];
    else changes[k]=v;
    if(!Object.keys(changes).length)delete project.changes[id];
  }
}
function resetSelection(){
  Object.assign(ui,{selected:null,edge:null,record:null,inspector:'closed',detailTab:'base',tool:'select',connection:null});
}
function focusNode(id){
  Object.assign(ui,{selected:id,edge:null,record:null,inspector:'item',detailTab:'base'});
  markSelection();renderDetails();
}
function focusEdge(id){
  Object.assign(ui,{selected:null,edge:id,record:null,inspector:'edge',detailTab:'base'});
  markSelection();renderDetails();
}
function currentId(){
  return ui.record || (ui.mode==='board'?node()?.item:null);
}

