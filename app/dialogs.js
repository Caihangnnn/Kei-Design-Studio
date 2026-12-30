'use strict';
const dialog=$('#modal');
let submitDialog=null, lastDialog=null,menuOpen=false,menuAnchor=null;
function closeMenu(){
  $('#float').innerHTML='';menuOpen=false;menuAnchor=null;
}
function openMenu(at,html,side='left'){
  if(menuAnchor===at){closeMenu();return;}
  closeMenu();
  const r=at.getBoundingClientRect?at.getBoundingClientRect():at;
  const menu=document.createElement('div');menu.className='pop';menu.innerHTML=html;
  $('#float').append(menu);
  const w=menu.offsetWidth,ht=menu.offsetHeight;
  menu.style.left=clamp((side==='right'?r.right-w:r.left),10,innerWidth-w-10)+'px';
  menu.style.top=clamp(r.bottom+6+ht>innerHeight-8?r.top-ht-6:r.bottom+6,8,innerHeight-ht-8)+'px';
  menuAnchor=at;menuOpen=true;
}
function nodeMenu(id,x,y){
  openMenu({left:x,right:x,bottom:y,top:y},menuLine('focus','settings-2','编辑节点',idAttr(id))+menuLine('dup-node','copy','复制节点',idAttr(id))+
    menuLine('connect-here','cable','从此处连线',idAttr(id))+'<hr>'+menuLine('remove-node','trash-2','移出画布',idAttr(id)+' class="danger"'));
}
function boardMenu(el,id){
  openMenu(el,menuLine('board-settings','pencil','编辑画布',idAttr(id))+menuLine('copy-board','copy-plus','复制画布',idAttr(id))+menuLine('delete-board','trash-2','删除画布',idAttr(id)+' class="danger"'));
}
function showDialog(title,html,opts={}){
  closeMenu();
  dialog.className=opts.cls||'';
  dialog.innerHTML=`<form id="modal-form" autocomplete="off"><div class="modal-title"><h2>${h(title)}</h2>${iconBtn('close-dialog','x','关闭')}</div>
    <div class="modal-content">${html}</div>
    ${opts.ok?`<div class="modal-actions">${button('close-dialog','','取消','soft')}<button type="submit" class="btn ${opts.danger?'red-btn':'primary'}">${h(opts.ok)}</button></div>`:''}
  </form>`;
  submitDialog=opts.submit||null;lastDialog=opts.page;
  if(!dialog.open)dialog.showModal();
  const input=$(opts.focus||'input:not([type="hidden"]), textarea',dialog);
  if(input){input.focus({preventScroll:true});if(input.type==='text')input.select();}
  $('.modal-content',dialog).scrollTop=0;
}
function closeDialog(){if(dialog.open)dialog.close();submitDialog=null;lastDialog=null;}
function confirmAction(title,msg,ok,cb,danger=true){
  showDialog(title,'<p class="confirm">'+h(msg)+'</p>',{ok,danger,submit:()=>{closeDialog();cb();}});
}
dialog.addEventListener('submit',e=>{e.preventDefault();if(submitDialog)submitDialog(new FormData(e.target));});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});
dialog.addEventListener('cancel',()=>{lastDialog=null;submitDialog=null;});
function boardEditor(id){
  const b=project.boards.find(b=>b.id===id);
  const label=b?b.name:'';
  showDialog(b?'画布设置':'新建画布',
    detailField('画布名称',`<input name="name" class="in" required maxlength="60" placeholder="例如 伏特羊自动化牧场" value="${h(label)}">`)+
    detailField('设计目标',`<textarea name="summary" class="in" rows="3" placeholder="记录要解决的问题和预期产物…">${h(b?.summary)}</textarea>`)+
    detailField('标记',`<div class="symbol-list">${glyphs.slice(0,18).map(g=>`<label><input type="radio" name="glyph" value="${g}" ${g===(b?.glyph||'workflow')?'checked':''}><span>${ico(g,19)}</span></label>`).join('')}</div>`)+
    `<div class="palette">${colors.map(c=>`<label style="--swatch:${c}"><input type="radio" name="color" value="${c}" ${c===(b?.color||colors[0])?'checked':''}><span>${ico('check',14)}</span></label>`).join('')}</div>`+
    (!b?detailField('起始内容',`<select name="template" class="in"><option value="">空白画布</option>${project.boards.map(row=>fieldOpt(row.id,'复制「'+row.name+'」')).join('')}</select>`):''),
    {ok:b?'保存设置':'创建画布',submit:fd=>{
      const name=fd.get('name').trim();
      if(!name){notify('请填写画布名称','bad');return;}
      const patch={name,summary:fd.get('summary'),color:fd.get('color')||colors[0],glyph:fd.get('glyph')||'workflow'};
      checkpoint();closeDialog();
      if(b){Object.assign(b,patch);render();}
      else {
        const source=project.boards.find(row=>row.id===fd.get('template'));
        const next={...clone(source||{nodes:[],edges:[]}),id:key('b'),...patch};
        project.boards.unshift(next);openBoard(next.id);
      }
      saveSoon();
    }});
}
function newIdea(opts={}){
  const from=opts.from&&item(opts.from);
  const type=from?.kind||'工业设备';
  const templates=[['工业设备','工业设备','factory'],['信号自动化','信号自动化','circuit-board'],['协议','协议','disc-3'],['生物','生物','paw-print'],['物品与材料','物品与材料','box'],['设计笔记','自由便签','sticky-note']];
  showDialog(from?'复制为新构思':'新建构思',
    detailField('名称',`<input class="in" name="name" required maxlength="85" value="${h(from?from.name+' · 副本':opts.name||'')}" placeholder="例如 蜘蛛巢稳定器">`)+
    detailField('分类',`<select class="in" name="kind" id="ideaKind">${[...templates.map(t=>t[0]),...Object.keys(kinds).filter(k=>!templates.some(t=>t[0]===k))].map(k=>fieldOpt(k,k,type)).join('')}</select>`)+
    detailField('构想',`<textarea name="summary" class="in" rows="3" placeholder="要实现什么？如何触发？">${h(from?.summary)}</textarea>`)+
    '<label class="inline-label"><input type="checkbox" name="add" '+(opts.add?'checked':'')+'>同时放入「'+h(board().name)+'」</label>',
    {ok:'创建构思',submit:fd=>{
      const name=fd.get('name').trim();if(!name){notify('请填写名称','bad');return;}
      const kind=fd.get('kind');
      const idea={id:key('idea:'),name,kind,sub:from?.sub||'自定义构思',symbol:from?.symbol||kinds[kind],summary:fd.get('summary'),stage:opts.stage||0,notes:'',links:[]};
      if(from){
        for(const k of ['tier','tags','icon','anim','still','custom','power','extra','recipe','materials','give','links','notes','products','bundle','outcomes','pre','unlocks','useSymbol'])if(from[k]!=null)idea[k]=clone(from[k]);
        idea.links=[...new Set([from.id,...idea.links])];
      }
      checkpoint();project.ideas.unshift(idea);closeDialog();
      if(fd.get('add')){
        const {x,y}=spaceFor(opts.pos);const n=insertNode(idea.id,x,y);
        openBoard(project.active,n.id);
      }else{
        resetSelection();ui.mode='ideas';ui.ideaQ='';ui.record=idea.id;ui.inspector='item';render();
        $('.idea-card.sel')?.scrollIntoView({block:'nearest'});
      }
      saveSoon();notify('已创建「'+name+'」');
    }});
}
function pickRows(list,action,limit=48){
  return list.slice(0,limit).map(o=>`<button type="button" class="pick-item" data-do="${action}" ${idAttr(o.id)}>${itemThumb(o)}
    <span class="grow"><b>${h(nonempty(o.name))}</b><small>${h(o.sub||o.kind)}${o.power!=null?' · '+prettyPower(Math.abs(o.power)):''}</small></span>${sourceChip(o)}${ico(action==='pick-open'?'chevron-right':'plus',16)}</button>`).join('');
}
function openPicker(pos=null,target='board'){
  ui.pickTarget=target;ui.pickerQ='';ui.pickerKind=target==='board'?'常用':'全部';ui.pickPos=pos;ui.pickLimit=50;
  const main=target==='board',material=['recipe','materials'].includes(target);
  const list=['常用','构思','模组','原版','收藏','全部'];
  const heading=main?'添加节点':material?'添加材料':({products:'添加产出材料',pre:'添加前置研究',unlocks:'添加解锁内容'})[target]||'关联条目';
  showDialog(heading,`<div class="picker-head">${searchBox('pickerQ','','搜索图鉴、构思、原版物品或 ID')}
  ${main?button('new-here','plus','新建构思','primary'):material?button('manual-material','plus','手填材料'):''}</div>
   <div id="pick-tabs">${optionTabs('pick-tab',list.map(k=>[k,k]),ui.pickerKind,'tabbar')}</div>
   <div id="picker-list" class="choice-list"></div>`,{cls:'picker',page:'picker',focus:'#pickerQ'});
  fillPicker();
}
function fillPicker(){
  const q=ui.pickerQ,k=ui.pickerKind;
  let list=allItems();
  if(k==='常用'&&!q){
    const ids=[...project.stars,...board().nodes.map(n=>n.item),'kei_generator_wood','kei_smartbattery','kei_sensor_time','kei_meat_lure','kei_pulse_tower','kei_em_turret','krr_depot','idea:feed','idea:station','idea:gate'];
    list=Array.from(new Set(ids)).filter(base).map(item);
  }else if(k==='收藏')list=list.filter(o=>starred(o.id));
  else if(k==='模组')list=list.filter(o=>!isSource(o)&&!isIdea(o.id));
  else if(k==='原版')list=list.filter(isSource);
  else if(k==='构思')list=list.filter(o=>isIdea(o.id));
  if(ui.pickTarget!=='board')list=list.filter(o=>o.id!==currentId());
  if(ui.pickTarget==='pre')list=list.filter(isResearch);
  if(['links','products','pre','unlocks'].includes(ui.pickTarget)){
    const existing=item(currentId())[ui.pickTarget]||[];
    list=list.filter(o=>!existing.includes(o.id));
    if(ui.pickTarget==='products')list=list.filter(o=>!isBundle(o));
  }
  list=findRecords(list,q);
  const root=$('#picker-list');
  root.innerHTML=pickRows(list,'pick-item',ui.pickLimit)+(list.length>ui.pickLimit?button('more-pick','chevron-down','加载更多','add-line'):'')||empty('search','没有找到条目','试试其他分类，或直接新建构思。');
}
function pickItem(id){
  const target=ui.pickTarget,owner=currentId();closeDialog();
  if(target==='board')return addItem(id,ui.pickPos);
  const o=item(owner);
  if(target==='pre'){
    const seen=new Set(),queue=[id];
    while(queue.length){
      const k=queue.pop();
      if(seen.has(k))continue;
      if(k===owner)return notify('这项研究已经依赖当前条目，不能互为前置。','bad');
      seen.add(k);queue.push(...(item(k).pre||[]));
    }
  }
  if(['links','products','pre','unlocks'].includes(target)){
    mutate(()=>changeProp(owner,target,[...new Set([...(o[target]||[]),id])]),false);
  }else{
    const parts=clone(o[target]||[]);let m=parts.find(x=>x.id===id&&id);
    if(m&&Number.isFinite(Number(m.amount)))m.amount=+m.amount+1;
    else parts.push({id:id||'',name:id?display(id):'',amount:1});
    mutate(()=>changeProp(owner,target,parts),false);
  }
  editorRefresh();
  if(!id)$$('[data-mat="name"]',$('#details')).at(-1)?.focus();
}
function globalSearch(){
  showDialog('全局搜索',searchBox('globalQ','','查找画布、条目、参数或文件')+'<div class="choice-list global-list" id="global-list"></div>',{cls:'picker',page:'global',focus:'#globalQ'});
  fillGlobal('');
}
function fillGlobal(q){
  const text=norm(q),b=project.boards.filter(b=>norm(b.name).includes(text));
  const params=text?collection.params.filter(p=>norm(p.id+p.name).includes(text)):[];
  const files=text?collection.files.filter(f=>norm(f.file).includes(text)):[];
  const list=q?findRecords(allItems(),q):[...new Set([...project.stars,...board().nodes.map(n=>n.item)])].filter(base).map(item);
  const section=(t,html)=>html?'<h4>'+t+'</h4>'+html:'';
  $('#global-list').innerHTML=section('画布',b.slice(0,8).map(b=>menuLine('board',b.glyph,b.name,idAttr(b.id))).join(''))+
    section(text?'匹配条目':'收藏与当前节点',pickRows(list,'pick-open',16))+
    section('数值参数',params.slice(0,6).map(p=>menuLine('pick-param','sliders-horizontal',p.name,idAttr(p.id))).join(''))+
    section('项目文件',files.slice(0,8).map(f=>menuLine('source','file-code',f.file,'data-file="'+h(f.file)+'"')).join(''))||empty('search','未找到匹配项','试试更短的关键词。');
}
function artDialog(){
  const id=currentId(),o=item(id);
  showDialog('更换图标',`<div class="art-current">${art(o,45,true)}<div>${button('upload-image','image-up','选择本地图片','primary')}${o.custom||o.symbol?button('reset-art','rotate-ccw','恢复默认','soft'):''}<p>支持 PNG、JPG、WebP，缩放后保存在设计稿内。</p></div></div>
    <h4>设计图标</h4><div class="art-buttons">${glyphs.map(g=>iconBtn('symbol',g,g,idAttr(g),22)).join('')}</div>
    <h4>项目与原版图标</h4>${searchBox('iconQ','','搜索图标名称或 ID')}<div id="art-library"></div>`,{cls:'picker',page:'art'});
  fillArt('');
}
function fillArt(q){
  const txt=norm(q),names=new Map();
  for(const o of collection.items)if(o.icon)names.set(o.icon,(names.get(o.icon)||'')+' '+o.name);
  const icons=Object.entries(collection.icons).filter(([k,p])=>norm(k+(names.get(p)||'')).includes(txt));
  $('#art-library').innerHTML=icons.map(([k,p])=>`<button data-do="choose-art" type="button" ${idAttr(k)} title="${h(k)}">${imgTag(p,k,'loading="lazy"')}</button>`).join('')||'<p>没有找到图标</p>';
}
function setArt(custom,symbol){
  const id=currentId();if(!id)return;
  checkpoint();closeDialog();
  if(custom||symbol){
    changeProp(id,'custom',custom||null);
    changeProp(id,'symbol',symbol||'');
    changeProp(id,'useSymbol',!!symbol);
  }else{
    if(idea(id)){delete idea(id).custom;delete idea(id).useSymbol;idea(id).symbol=kinds[idea(id).kind]||'box';}
    else for(const k of ['custom','symbol','useSymbol'])changeProp(id,k,undefined);
  }
  refreshCard(id);renderDetails();refreshLists();saveSoon();
}
async function loadImage(file){
  if(!file)return;
  try{
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10000000)throw Error('请选择 10 MB 以内的 PNG、JPG 或 WebP。');
    const bitmap=await createImageBitmap(file);
    const cv=document.createElement('canvas'),f=Math.min(1,384/Math.max(bitmap.width,bitmap.height));
    cv.width=Math.max(1,Math.round(bitmap.width*f));cv.height=Math.max(1,Math.round(bitmap.height*f));
    cv.getContext('2d').drawImage(bitmap,0,0,cv.width,cv.height);bitmap.close();
    const src=cv.toDataURL('image/webp',.9);
    if(JSON.stringify(project).length+src.length>(remote?11500000:4400000))throw Error('图片过多，请先备份并清理不再使用的图标。');
    setArt(src);
  }catch(e){notify(e.message,'bad');}
}
function importProject(data){
  try{
    const next=upgradeStudioSensor(validate(data.project||data));
    confirmAction('载入设计稿',`将载入 ${next.boards.length} 个画布、${next.ideas.length} 条自定义记录，并替换当前工作区。会先下载当前内容的 JSON 备份，载入后也可撤销。`,'备份并载入',()=>{
      backup();checkpoint();project=next;openBoard(next.active);saveSoon();notify('已载入设计稿');
    },false);
  }catch(e){notify('无法载入：'+e.message,'bad',6200);}
}
async function projectDialog(){
  showDialog('工作区与备份',`<div class="project-banner"><img src="app/mark.svg" alt=""><div><b>凯伊 · 工业革命版</b>
   <p>${h(meta.branch)} · v${h(meta.version)} · ${h(meta.revision)}${meta.dirty?' ＋ 工作区':''}</p></div></div>
  <div class="summary-numbers">${[[meta.recipes,'配方与交易'],[meta.protocols,'协议'],[meta.tech,'研究节点'],[meta.files,'项目文件']].map(([x,k])=>'<div><strong>'+x+'</strong>'+k+'</div>').join('')}</div>
  <h4>设计稿保存</h4><p class="explain">${remote?'磁盘模式 · 自动写入 workspace/design.json。编辑前按需备份，每五分钟最多一份，保留最近 40 份。':location.protocol==='file:'?'浏览器模式 · 自动保存到此浏览器，清理网站数据会丢失。建议导出 JSON 备份。要将进度存入文件夹，使用「打开设计室.cmd」启动后导入该备份。两种模式独立保存。':'浏览器模式 · 自动保存到当前浏览器，清理网站数据或更换设备会丢失。建议定期导出 JSON 备份，跨设备可使用「载入 JSON」继续编辑。'}</p>
  <div class="button-set">${button('backup','download','备份 JSON','primary')}${button('import','upload','载入 JSON')}${remote?button('backups','history','历史备份'):''}</div>
  <h4>同步项目资料</h4>
  <p class="explain">快照生成于 ${h(meta.generated.replace('T',' '))}。资料读取自相邻的工业革命版目录，使用默认配置。同步只更新资料和素材，保留设计稿及修改记录。</p>
  ${remote?button('sync','refresh-cw','重新读取模组','full'):location.protocol==='file:'?'<p class="explain">双击「同步模组资料.cmd」后刷新本页。</p>':'<p class="explain">当前为静态网页快照，数据更新请等待站点重新发布。</p>'}
  <p class="footnote">本地设计工具 · 源码与素材按原项目许可使用。未载入发布配置与 Git 内部数据。图鉴中的设备渲染来自本机 Wiki，条目和图集以当前模组为准。</p>`,{page:'project'});
}
async function backupsDialog(){
  const entries=await request('/studio/history');
  showDialog('磁盘备份',`<p class="explain">选择一个历史版本，确认后载入。</p><div class="choice-list">${entries.map(r=>menuLine('load-revision','history',prettyDate(r.time)+' · '+(r.size/1024).toFixed(0)+' KB',idAttr(r.name),ico('chevron-right',15))).join('')||'<p class="small-empty">还没有历史备份</p>'}</div>`,{page:'backups'});
}
function help(){
  showDialog('使用指南',`<div class="help-tips">${[
    ['workflow','从一条生产线开始','在左侧切换画布，或用「我的画布」旁的加号新建。示例画布都是可改的方案，素材标签区分原版、模组和构思。'],
    ['mouse-pointer-2','搭建与连线','拖动卡片移动，拖动空白区域平移，滚轮缩放。拖动卡片边缘的圆点到另一张卡片可连线。点击连线标签修改方向、类型和说明。'],
    ['pencil','编辑与复用','在属性面板直接修改设计。名称、说明和功率由所有引用该条目的画布共享；“实例”里的数量、别名和备注只对当前节点生效。'],
    ['boxes','查资料','图鉴支持名称、材料和 ID 搜索。打开原资料查看配方与源码。用加号把条目加入当前画布。'],
    ['network','复用配方和研究','在条目的“关联”中生成画布。连线保留生成时的用量，参考节点不会重复计入。制作材料和研究材料分开统计。'],
    ['boxes','设计掉落物','新建构思时选择“产物组合”，逐项添加产物和数量或概率。前三种材料会自动组合为图标。'],
    ['lightbulb','追踪进度','在构思看板拖动卡片，或在属性面板设置进度。修改模组条目只产生设计副本。'],
    ['download','保存和交接','点顶部保存状态查看保存位置。投稿请选「导出 → 投稿设计稿 JSON」。Markdown 仅供阅读，「备份为 JSON」包含整个工作区。']
  ].map(([g,t,v])=>`<section>${ico(g,19)}<div><b>${t}</b><p>${v}</p></div></section>`).join('')}</div>
  <div class="shortcuts">${[['Ctrl K','搜索'],['Ctrl Z / Y','撤销 / 重做'],['A','添加节点'],['N','便签'],['C','连线'],['V / H','选择 / 平移'],['F','适应画布'],['Delete','移除选中'],['Esc','退出当前操作'],['Ctrl D','复制选中']].map(([k,t])=>'<span><kbd>'+k+'</kbd>'+t+'</span>').join('')}</div>`,{cls:'guide'});
}

