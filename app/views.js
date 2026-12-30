'use strict';
function menuLine(action,glyph,title,params='',end='') {
  return `<button data-do="${action}" ${params}>${ico(glyph,16)}<span>${h(title)}</span>${end}</button>`;
}
function railHTML(){
  const recent=project.boards.map(b=>`<div class="board-choice ${ui.mode==='board'&&b.id===project.active?'chosen':''}">
    <button data-do="board" ${idAttr(b.id)} title="${h(b.name)}"><span class="board-dot" style="--dot:${safeColor(b.color)}">${ico(b.glyph,16)}</span><span>${h(nonempty(b.name))}</span></button>
    ${iconBtn('board-menu','ellipsis','画布操作',idAttr(b.id),16)}</div>`).join('');
  return `<div class="brand"><img src="app/mark.svg" width="38" height="38" alt=""><div><strong>凯伊设计室</strong><small>KEI DESIGN STUDIO</small></div>${iconBtn('toggle-rail','x','收起侧栏','data-mobile=""')}</div>
    <div class="rail-content"><div class="rail-kicker">工作空间</div>
    <nav class="rail-nav">${Object.entries(modes).map(([k,[icon,title]])=>`<button class="${ui.mode===k?'current':''}" data-do="nav" ${idAttr(k)}>
      ${ico(icon,18)}<span>${title}</span>${k==='ideas'?'<small id="ideaCount">'+designList().length+'</small>':''}</button>`).join('')}</nav>
    <div class="rail-rule"></div>
    <div class="rail-kicker with-btn">我的画布${iconBtn('new-board','plus','新建画布', '',16)}</div>
    <div id="boardList">${recent}</div></div>
    <div class="rail-foot"><button class="studio-info" data-do="project" title="版本、备份与资料同步">
      <div class="side-art"><span></span>${imgTag(collection.icons.portrait_kei)}</div>
      <div class="mod-name"><b>工业革命版</b><span>${h(meta.branch==='beta'?'Beta':'Release')} · v${h(meta.version)}</span></div>
      ${ico('settings',17)}</button>
      <button data-do="help" class="help-link">${ico('circle-help',16)}<span>使用指南</span>${ico('keyboard',16)}</button>
    </div>`;
}
function renderRail(){
  const el=$('#rail'),prev=$('.rail-content',el)?.scrollTop||0;el.innerHTML=railHTML();
  $('.rail-content',el).scrollTop=prev;
  document.body.classList.toggle('with-rail',ui.rail);
}
function renderTop(){
  const b=board(),isBoard=ui.mode==='board';
  $('#top').innerHTML=`<div class="row crumbs">
    ${iconBtn('toggle-rail','panel-left','展开或收起侧栏','',19)}
    <span class="sep"></span>
    ${isBoard?`<span class="path-label">设计画布</span>${ico('chevron-right',14,'path-arrow')}
      <button class="crumb-title" data-do="board-switch"><strong id="topName">${h(nonempty(b.name))}</strong>${ico('chevron-down',15)}</button>`:
      `<strong>${modes[ui.mode][1]}</strong>`}
      <button id="saving" data-do="project" title="本地保存、备份与恢复"></button>
    </div>
    <div class="row controls">
      <button class="find-top" data-do="search" title="全局搜索 (Ctrl + K)">${ico('search',17)}<span>搜索</span><kbd>Ctrl K</kbd></button>
      <div class="history row">${iconBtn('undo','undo-2','撤销 (Ctrl + Z)',before.length?'':'disabled')}${iconBtn('redo','redo-2','重做 (Ctrl + Y)',after.length?'':'disabled')}</div>
      <span class="sep"></span>
      ${button('export-menu','download','导出','soft top-export','title="导出与备份"')}
      ${isBoard?button('add','plus','添加节点','primary','title="添加节点 (A)"'):button('new-idea','plus','新建构思','primary')}
    </div>`;
  saveFlag(ui.saveText,ui.saveFlag);
}
function pageHead(title,info,extra=''){
  return `<div class="page-head"><div><h1>${h(title)}</h1><p>${h(info)}</p></div><div class="row">${extra}</div></div>`;
}
function empty(icon,title,text,actions=''){
  return `<div class="empty"><div class="empty-icon">${ico(icon,26)}</div><h3>${h(title)}</h3><p>${h(text)}</p><div class="row">${actions}</div></div>`;
}
function searchBox(id,value,hint,opts='') {
  return `<label class="searchbox">${ico('search',17)}<input id="${id}" type="search" value="${h(value)}" placeholder="${h(hint)}" aria-label="${h(hint)}" autocomplete="off" ${opts}></label>`;
}
function optionTabs(action,rows,selected,cls='tabbar'){
  return `<div class="${cls}">${rows.map(([k,title,count,icon])=>`<button data-do="${action}" ${idAttr(k)} class="${k===selected?'active':''}">${icon?ico(icon,15):''}${h(title)}${count!=null?'<small>'+count+'</small>':''}</button>`).join('')}</div>`;
}
function itemThumb(o,cls='mini-art'){
  return `<span class="${cls}">${art(o,24)}</span>`;
}
function cardInfo(o){
  return [o.power!=null?(o.power<0?'发电 ':'')+prettyPower(Math.abs(o.power)):'',o.tier?o.tier+' 阶':'',o.recipe?'配方':''].filter(Boolean).join(' · ');
}
function cardHTML(o,mode='grid'){
  const title=h(nonempty(o.name));
  const badge=isIdea(o.id)&&!isBundle(o)?`<span class="state st${o.stage||0}">${stages[o.stage||0]}</span>`:edited(o.id)?sourceChip(o):'';
  const id=idAttr(o.id), plus=iconBtn('to-board','plus','加入当前画布',id,16);
  const fav=iconBtn('star','star',starred(o.id)?'取消收藏':'收藏',id+' aria-pressed="'+starred(o.id)+'"',16);
  if(mode==='row')return `<div class="lib-row ${ui.record===o.id?'sel':''}" data-do="item" ${id} tabindex="0">
    ${itemThumb(o)}<div class="grow"><strong>${title}</strong><small>${h(o.id)}</small></div>${badge}
    <div class="rowtype">${h(o.sub)}</div><small>${h(cardInfo(o))}</small>${fav}${plus}</div>`;
  return `<article tabindex="0" class="lib-card ${ui.record===o.id?'sel':''}" data-do="item" ${id}>
    <div class="lib-picture">${badge||`<span class="lib-type">${h(o.sub)}</span>`}${fav}<div>${art(o,43,true)}</div></div>
    <div class="lib-copy"><strong title="${title}">${title}</strong><p title="${h(o.summary||o.id)}">${h(o.summary||o.id)}</p>
    <div class="row"><small>${h(cardInfo(o)||o.kind)}</small>${plus}</div></div></article>`;
}
const libModes=['模组','全部','原版','收藏','已修改'];
function library(){
  const cnt=collection.items.filter(x=>x.kind!=='原版参照').length;
  return `<section class="page library">
   ${pageHead('内容图鉴',`收录 ${cnt} 条模组资料，${meta.recipes} 条制作与交易配方。选中条目可编辑设计副本。`)}
   <div class="lib-tools row">
   ${searchBox('libQ',ui.q,'搜索名称、效果、材料或 Prefab')}
   ${optionTabs('scope',libModes.map(s=>[s,s]),ui.scope,'seg scopes')}
   <div class="seg icon-seg">${iconBtn('grid','layout-grid','卡片视图','aria-pressed="'+ui.grid+'"',16)}${iconBtn('rows','list','列表视图','aria-pressed="'+!ui.grid+'"',16)}</div></div>
   <div id="libFilters"></div><div id="libResults"></div>
  </section>`;
}
function libList(){
  return allItems().filter(o=>ui.scope==='全部'||(ui.scope==='模组'&&!isSource(o)&&!isIdea(o.id))||(ui.scope==='原版'&&isSource(o))||(ui.scope==='收藏'&&starred(o.id))||(ui.scope==='已修改'&&edited(o.id)));
}
function showLib(){
  const results=$('#libResults');if(!results)return;
  const list=libList(),counts=new Map();
  for(const v of list)counts.set(v.kind,(counts.get(v.kind)||0)+1);
  if(!counts.has(ui.kind))ui.kind='全部';
  const filters=[['全部','全部',list.length],...Object.keys(kinds).filter(k=>counts.has(k)).map(k=>[k,k,counts.get(k)])];
  const domain=list.filter(x=>ui.kind==='全部'||ui.kind===x.kind);
  const sub=Array.from(new Set(domain.map(o=>o.sub).filter(Boolean)));
  if(!sub.includes(ui.sub))ui.sub='';
  const visible=findRecords(domain.filter(o=>!ui.sub||o.sub===ui.sub),ui.q);
  if(ui.sort==='名称')visible.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  if(ui.sort==='功率')visible.sort((a,b)=>Math.abs(b.power||0)-Math.abs(a.power||0));
  if(ui.sort==='阶级')visible.sort((a,b)=>(a.tier||9)-(b.tier||9));
  $('#libFilters').innerHTML=(filters.length>2?optionTabs('kind',filters,ui.kind,'chips'):'')+
    `<div class="lib-count"><span>共 <b>${visible.length}</b> 条</span>
    ${ui.kind!=='全部'&&sub.length>1?`<select id="libSub" aria-label="子分类">${fieldOpt('','所有子类',ui.sub)}${sub.map(k=>fieldOpt(k,k,ui.sub)).join('')}</select>`:''}
    <select id="sort" aria-label="排序">${['默认','名称','功率','阶级'].map(k=>fieldOpt(k,k+'排序',ui.sort)).join('')}</select></div>`;
  results.innerHTML=visible.length?`<div class="${ui.grid?'library-grid':'library-table'}">${visible.slice(0,ui.limit).map(o=>cardHTML(o,ui.grid?'grid':'row')).join('')}</div>
    ${visible.length>ui.limit?'<div class="more">'+button('more-records','chevron-down','继续显示（剩余 '+(visible.length-ui.limit)+' 条）')+'</div>':''}`:
    empty('search','没有匹配条目',ui.scope==='收藏'?'点亮条目上的星标即可收藏。':'尝试切换来源、清空分类或减少关键词。',button('clear-library','rotate-ccw','重置筛选'));
}
function designList(){
  return [...project.ideas.filter(o=>!o.bundle||!o.id.endsWith('-out')),...Object.keys(project.changes).map(item)];
}
function ideasPage(){
  return `<section class="page ideas-page">
  ${pageHead('构思看板','拖动卡片调整进度。对现有条目的修改也会出现在这里。',searchBox('ideaQ',ui.ideaQ,'搜索构思'))}
  <div class="kanban" id="ideasList"></div></section>`;
}
function refreshIdeas(){
  const root=$('#ideasList');if(!root)return;
  const arr=findRecords(designList(),ui.ideaQ);
  root.innerHTML=stages.map((name,i)=>{
    const list=arr.filter(o=>(o.stage||0)===i);
    return `<section class="lane st${i}" data-lane="${i}"><header><span class="state st${i}">${name}</span><b>${list.length}</b>${iconBtn('new-idea','plus','添加到'+name,'data-stage="'+i+'"',16)}</header>
    <div class="lane-list">${list.map(o=>`<article class="idea-card ${ui.record===o.id?'sel':''}" draggable="true" data-do="item" ${idAttr(o.id)} tabindex="0">
    <div class="row">${itemThumb(o)}<strong>${h(nonempty(o.name))}</strong>${iconBtn('idea-menu','ellipsis','构思操作',idAttr(o.id),15)}</div>
    <p>${h(o.summary||o.notes||'尚未填写说明')}</p>
    <div class="row"><small>${h(o.kind)}${edited(o.id)?' · 副本':''}</small>${placeCount(o.id)?`<span title="所在画布">${ico('workflow',13)}${placeCount(o.id)}</span>`:''}${iconBtn('to-board','plus','加入当前画布',idAttr(o.id),15)}</div></article>`).join('')}
    <button class="add-idea" data-do="new-idea" data-stage="${i}">${ico('plus',15)} 添加构思</button></div>
    </section>`;
  }).join('');
}
function techPage(){
  const data=allItems().filter(isResearch);
  return `<section class="page tech-page">
  ${pageHead('科技研究',meta.tech+' 个模组节点 · 选择科技查看前置、解锁内容和研究材料',searchBox('techQ',ui.techQ,'搜索科技或研究材料'))}
  <div id="techFilters"></div>
  <div id="techList"></div></section>`;
}
function showTech(){
  const root=$('#techList');if(!root)return;
  const data=allItems().filter(isResearch);
  const tiers=[1,2,3,4];if(data.some(o=>!o.tier))tiers.push(5);
  if(!tiers.includes(ui.techTier))ui.techTier=0;
  $('#techFilters').innerHTML=optionTabs('tech-tier',[[0,'全部',data.length],...tiers.map(t=>[t,['','一阶','二阶','三阶','四阶','未分阶'][t],data.filter(o=>(o.tier||5)===t).length])],ui.techTier,'chips tech-filter');
  const deps=new Set([...(ui.record?item(ui.record).pre||[]:[]),...data.filter(o=>o.pre?.includes(ui.record)).map(o=>o.id)]);
  root.innerHTML=tiers.map(tier=>{
    if(ui.techTier&&tier!==ui.techTier)return '';
    const rows=data.filter(o=>(o.tier||5)===tier&&(originMatch(o,ui.techQ)||o.materials?.some(m=>norm(m.name).includes(norm(ui.techQ)))));
    if(!rows.length)return '';
    const station=tier===5?{id:'undecided',name:'未分阶研究',kind:'科技研究'}:item(['','kei_research_center','kei_research_center2','kei_research_space','kei_material_research_centre'][tier]);
    return `<section class="tech-lane"><div class="tier-card"><em>${tier===5?'—':'0'+tier}</em>${itemThumb(station)}<div><strong>${h(station.name)}</strong><small>${station.power?prettyPower(station.power)+' · ':''}${rows.length} 项研究</small></div></div>
    <div class="tech-grid">${rows.map(o=>`<button class="tech-card ${ui.record===o.id?'sel':deps.has(o.id)?'related':''}" data-do="item" ${idAttr(o.id)}>${itemThumb(o)}<div><strong>${h(nonempty(o.name))}</strong><small>${o.extra?.初始解锁==='是'?'初始解锁':h(o.extra?.研究用时||'研究')}${o.pre?.length?' · '+o.pre.length+' 前置':''}</small></div>${ico('chevron-right',14)}</button>`).join('')}</div></section>`;
  }).join('')||empty('search','未找到科技','试试名称或配方材料。');
}
function paramsPage(){
  return `<section class="page params-page">${pageHead('数值参数',meta.parameters+' 个配置常量 · 设计值单独保存，可随时与源码默认值比较。',button('param-markdown','download','导出变更'))}
  <div class="row param-filter">${searchBox('paramQ',ui.paramQ,'搜索参数名或说明，例如 蜘蛛、DAMAGE、功耗')}
  <label class="inline-label"><input type="checkbox" id="paramOnly" ${ui.paramOnly?'checked':''}>只看修改 <b id="numChanged">${Object.keys(project.parameters).length}</b></label></div>
  <div class="param-wrap"><div class="param-header"><span>参数 / 源码标识</span><span>默认值</span><span>设计值</span><span>操作</span></div><div id="paramsList"></div></div></section>`;
}
function showParams(){
  const root=$('#paramsList');if(!root)return;
  const visible=collection.params.filter(r=>(!ui.paramOnly||Object.hasOwn(project.parameters,r.id))&&norm(r.name+r.id).includes(norm(ui.paramQ)));
  root.innerHTML=visible.map(r=>{
    const current=project.parameters[r.id]??r.value;
    let editor=r.type==='bool'?`<select data-param="${r.id}" aria-label="${r.id}">${['是','否'].map(k=>fieldOpt(k,k,current)).join('')}</select>`:
      `<input data-param="${r.id}" aria-label="${r.id}" type="${r.type==='number'?'number':'text'}" step="any" value="${h(current)}">`;
    return `<div class="param-row ${current!==r.value?'changed':''}"><div><strong>${h(r.name)}</strong><code>${h(r.id)}</code></div>
      <span title="${h(r.value)}">${h(r.value)}</span>${editor}<div class="row">${iconBtn('param-reset','rotate-ccw','恢复默认值',idAttr(r.id),15)}${iconBtn('source','code','查看来源','data-file="scripts/kei/config.lua" data-line="'+(r.line||1)+'"',16)}</div></div>`;
  }).join('')||empty('sliders-horizontal','没有匹配参数','修改筛选条件再试。');
}
const fileTypes={'全部':()=>true,'脚本':x=>x.ext==='lua','图集':x=>['tex','xml'].includes(x.ext),'动画':x=>x.ext==='zip','文档':x=>['txt','md'].includes(x.ext),'其他':x=>!['lua','tex','xml','zip','txt','md'].includes(x.ext)};
function filesPage(){
  return `<section class="files-page"><div class="files-tree">
   <h3>文件索引<small>${meta.files}</small></h3>${searchBox('fileQ',ui.fileQ,'查找文件或内容')}
   <div class="file-controls"><select id="fileType" aria-label="文件类型">${Object.keys(fileTypes).map(k=>fieldOpt(k,k,ui.fileType)).join('')}</select>
   <label><input id="fullText" type="checkbox" ${ui.textSearch?'checked':''}>全文</label></div>
   <div id="filelist"></div></div><div id="preview"></div></section>`;
}
function fileList(){
  const el=$('#filelist');if(!el)return;
  const word=ui.fileQ.toLowerCase().trim();
  const files=collection.files.filter(f=>fileTypes[ui.fileType](f)&&(!word||f.file.toLowerCase().includes(word)||ui.textSearch&&sourceText[f.file]?.toLowerCase().includes(word)));
  const groups={};
  for(const s of files){const folder=s.file.includes('/')?s.file.slice(0,s.file.lastIndexOf('/')):'根目录';(groups[folder]??=[]).push(s);}
  el.innerHTML=Object.entries(groups).map(([name,arr])=>`<details ${arr.some(x=>x.file===ui.file)||word||ui.fileType!=='全部'||name==='根目录'?'open':''}>
    <summary>${ico('chevron-right',13)}${ico('folder',15)}<span>${h(name)}</span><small>${arr.length}</small></summary>
    ${arr.map(f=>`<button class="${f.file===ui.file?'active':''}" data-do="file" data-file="${h(f.file)}" title="${h(f.file)}">${ico(f.ext==='zip'?'file-archive':f.ext==='tex'?'file-image':f.ext==='lua'?'file-code':'file-text',14)}${h(f.file.split('/').pop())}</button>`).join('')}</details>`).join('')||'<div class="small-empty">未找到匹配文件</div>';
}
function previewFile(){
  const root=$('#preview');if(!root)return;
  const f=sourceMap.get(ui.file)||sourceMap.get('README.md');
  const code=sourceText[f.file],path=f.file;
  root.innerHTML=`<div class="file-path"><div><b>${h(path.split('/').pop())}</b><span>${h(path)} · ${(f.size/1024).toFixed(1)} KB${f.lines?' · '+f.lines+' 行':''}</span></div>
    ${iconBtn('copy-path','copy','复制相对路径','data-file="'+h(path)+'"',16)}</div>
    ${code?`<div class="code-bar">${searchBox('codeQ',ui.codeQ,'在本文件中查找')}<small id="match-count"></small>${iconBtn('prev-match','chevron-up','上一个')}${iconBtn('next-match','chevron-down','下一个')}</div><div class="code-area" tabindex="0"><pre id="lines"></pre></div>`:
    `<div class="file-image">${f.image?imgTag(f.image,path):'<div class="empty-icon">'+ico(f.ext==='zip'?'clapperboard':'file-box',36)+'</div>'}
     ${f.dims?'<p>原始尺寸 '+h(f.dims)+'</p>':''}
     ${f.clips?.length?'<h3>动画片段 · '+f.clips.length+'</h3><div class="clip-list">'+f.clips.map(k=>'<code>'+h(k)+'</code>').join('')+'</div>':''}
     ${!f.image&&!f.clips?.length?'<p>此文件仅提供路径与大小。</p>':''}</div>`}`;
  if(code)showCode();
  $('#filelist .active')?.scrollIntoView({block:'nearest'});
}
function showCode(){
  const lines=$('#lines');if(!lines)return;
  let q=ui.codeQ.toLowerCase();
  const matches=[];
  const text=sourceText[ui.file].split('\n').map((s,i)=>{
    let off=q?s.toLowerCase().indexOf(q):-1;
    if(off>=0)matches.push(i+1);
    let content=off<0?h(s):h(s.slice(0,off))+'<mark>'+h(s.slice(off,off+q.length))+'</mark>'+h(s.slice(off+q.length));
    return '<span class="code-line'+(s.trim().startsWith('--')?' comment':'')+'" data-n="'+(i+1)+'">'+content+'</span>';
  });
  ui.match=(ui.match+matches.length)%Math.max(matches.length,1);
  $('#match-count').textContent=q?(matches.length?ui.match+1:0)+' / '+matches.length:'';
  lines.innerHTML=text.join('');
  const selected=matches[ui.match]||ui.line;
  const highlight=$('.code-line[data-n="'+selected+'"]',lines);
  if(highlight){highlight.classList.add('highlight');highlight.scrollIntoView({block:'center',inline:'nearest'});}
}

