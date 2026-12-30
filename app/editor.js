'use strict';
const detailField=(label,content,extra='')=>`<div class="field"><div class="field-title"><span>${h(label)}</span>${extra}</div>${content}</div>`;
const inp=(name,val,placeholder='',attrs='')=>`<input class="in" data-bind="${name}" aria-label="${h(placeholder||name)}" placeholder="${h(placeholder)}" value="${h(val)}" ${attrs}>`;
function area(k,v,text,rows=3){return `<textarea data-bind="${k}" class="in" aria-label="${h(text)}" rows="${rows}" placeholder="${h(text)}">${h(v)}</textarea>`;}
function linkedEntry(id,description='',actions='') {
  const o=item(id);
  return `<div class="relation"><button class="row grow" data-do="related" ${idAttr(id)}>${itemThumb(o)}<span><strong>${h(nonempty(o.name))}</strong><small>${h(description||o.sub||o.kind)}</small></span></button>${actions||iconBtn('related','chevron-right','查看条目',idAttr(id),15)}</div>`;
}
function approval(o){
  return `<label class="state stage-select st${o.stage||0}"><select data-bind="stage" aria-label="构思进度">${stages.map((s,i)=>fieldOpt(i,s,o.stage||0)).join('')}</select>${ico('chevron-down',12)}</label>`;
}
function extraFields(o) {
  const values=Object.entries(o.extra||{});
  const rows=values.map(([k,v],i)=>
    `<div class="kv-edit"><input data-kv="k" data-ix="${i}" aria-label="属性名 ${i+1}" title="${h(k)}" value="${h(k)}">
    ${String(v).length>26?`<textarea rows="${Math.min(5,Math.ceil(String(v).length/14))}" data-kv="v" aria-label="${h(k)}" data-ix="${i}">${h(v)}</textarea>`:
      `<input data-kv="v" data-ix="${i}" aria-label="${h(k)}" value="${h(v)}">`}
     ${iconBtn('remove-prop','x','移除属性','data-ix="'+i+'"',13)}</div>`
  ).join('');
  return `<section class="fieldset attributes"><h4>自定义属性 ${iconBtn('prop','plus','添加属性','',16)}</h4>
    ${rows||'<button class="add-line" data-do="prop">'+ico('plus',14)+'添加属性</button>'}</section>`;
}
function recipeRows(o,field='recipe'){
  const title=field==='recipe'?'制作材料':'研究材料';
  return `<section class="fieldset"><h4>${title}${iconBtn('material','plus','添加'+title,'data-field="'+field+'"',16)}</h4>
    ${(o[field]||[]).map((m,i)=>`<div class="ingredient">${m.id&&base(m.id)?`<button data-do="related" ${idAttr(m.id)} title="查看${h(m.name)}">${itemThumb(item(m.id))}</button>`:'<span class="mini-art">'+ico('box',16)+'</span>'}
      <input aria-label="材料名" data-mat="name" data-field="${field}" data-ix="${i}" value="${h(m.name)}" placeholder="材料名称">
      <span>×</span><input aria-label="所需数量" class="num" data-mat="amount" data-field="${field}" data-ix="${i}" value="${h(m.amount)}">
      ${iconBtn('remove-mat','x','移除材料','data-field="'+field+'" data-ix="'+i+'"',14)}</div>`).join('')||
    `<button class="add-line" data-do="material" data-field="${field}">${ico('plus',14)}添加材料</button>`}
    ${field==='recipe'&&o.recipe?.length?`<label class="give">每次产量${inp('give',o.give??1,'每次产量','type="number" min="1" max="9999"')}</label>`:''}</section>`;
}
function productRows(o){
  const products=o.products||[];
  return `<section class="fieldset"><h4>产出材料 ${iconBtn('associate','plus','添加产出材料','data-field="products"',16)}</h4>
    ${products.map(id=>`<div class="ingredient">
      <button data-do="related" ${idAttr(id)}>${itemThumb(item(id))}</button>
      <button class="product-label" data-do="related" ${idAttr(id)} title="${h(display(id))}">${h(display(id))}</button>
      <input class="outcome" aria-label="${h(display(id))}产量或概率" data-bind="outcome" data-item="${h(id)}" placeholder="数量 / 概率" value="${h(o.outcomes?.[id])}">
      ${iconBtn('unlink','x','移除材料',idAttr(id)+' data-field="products"',14)}</div>`).join('')}
      ${button('associate','plus','添加产出材料','add-line','data-field="products"')}</section>`;
}
function itemMain(o){
  const props=o.kind!=='设计笔记';
  const power=o.power??'',status=isIdea(o.id)||edited(o.id);
  return `<div class="detail-form">
    ${!isIdea(o.id)?`<div class="tip">${ico(edited(o.id)?'pencil':'copy',14)}
      ${edited(o.id)?'设计副本已修改，原资料已保留。':'编辑会生成设计副本，不改动模组。'}
      ${edited(o.id)?'<button data-do="restore-item">还原</button>':''}</div>`:''}
    ${detailField(props?'功能描述':'便签内容',area('summary',o.summary,props?'写下它的用途和触发条件…':'记录想法…',props?3:7))}
    ${isBundle(o)?productRows(o):''}
    ${props?`<div class="paired">
      ${detailField('分类',`<select class="in" data-bind="kind" aria-label="分类">${Object.keys(kinds).map(k=>fieldOpt(k,k,o.kind)).join('')}</select>`)}
      ${detailField('科技等级',`<select class="in" data-bind="tier" aria-label="科技等级">${['未指定','一阶科技','二阶科技','三阶科技','四阶科技'].map((k,i)=>fieldOpt(i,k,o.tier||0)).join('')}</select>`)}
    </div>
    <div class="paired">
    ${detailField('用电类型',`<select class="in" data-bind="energy" aria-label="用电类型">${fieldOpt('use',power===0?'不耗电':'耗电',power<0?'out':'use')}${fieldOpt('out','发电',power<0?'out':'use')}</select>`)}
    ${detailField('额定功率',`<div class="unit">${inp('power',power===''?'':Math.abs(power),'未设定','type="number" min="0" step="any"')}<span>W</span></div>`)}
    </div>`:''}
    ${props?extraFields(o):''}
    ${detailField('设计笔记',area('notes',o.notes,'记录调整理由、边界条件和测试结果…',3))}
    ${props&&!isBundle(o)?recipeRows(o,isResearch(o)?'materials':'recipe'):''}
    ${detailField('标签',inp('tags',(o.tags||[]).join('，'),'用逗号分隔标签'))}
    ${!status?'':`<div class="minor-line">${button('copy-item','copy-plus','复制为新构思','text-btn')}${isIdea(o.id)?button('delete-idea','trash-2','删除构思','text-btn danger'):''}</div>`}
  </div>`;
}
function itemLinks(o,n) {
  const plan=planFor(o);
  const b=board(),lines=n?b.edges.filter(e=>e.from===n.id||e.to===n.id):[];
  const unlocks=o.unlocks||[],pre=o.pre||[],products=o.products||[];
  const direct=[...(o.recipe||[]),...(o.materials||[])];
  const links=(o.links||[]).filter(k=>!(unlocks.includes(k)||pre.includes(k)||products.includes(k)||direct.some(m=>k===m.id)));
  const mentions=project.boards.filter(b=>b.nodes.some(v=>v.item===o.id));
  const refs=allItems().filter(v=>v.id!==o.id&&(v.pre?.includes(o.id)||v.unlocks?.includes(o.id)||v.products?.includes(o.id)||v.links?.includes(o.id)||v.recipe?.some(m=>m.id===o.id)||v.materials?.some(m=>m.id===o.id))&&!links.includes(v.id)&&!pre.includes(v.id)&&!unlocks.includes(v.id));
  function changeGroup(label,list,key){
    return `<section class="fieldset"><h4>${label} ${iconBtn('associate','plus','添加'+label,'data-field="'+key+'"',16)}</h4>
      ${list.map(k=>linkedEntry(k,'',iconBtn('unlink','x','移除'+label,idAttr(k)+' data-field="'+key+'"',15))).join('')||
         button('associate','plus','添加'+label,'add-line','data-field="'+key+'"')}</section>`;
  }
  function group(label,list){
    return list.length?`<section class="fieldset"><h4>${label} <small>${list.length}</small></h4>${list.map(id=>linkedEntry(id)).join('')}</section>`:'';
  }
  return `<div class="detail-form">
  ${plan?button('make-plan','network','生成'+plan.title+'画布','full',idAttr(o.id)):''}
  ${n?`<section class="fieldset"><h4>当前画布的连接${iconBtn('connect-here','plus','从这里连线')}</h4>${lines.map(e=>{
    const target=e.from===n.id?e.to:e.from;
    return `<button class="edge-jump" data-do="edge" ${idAttr(e.id)}><span style="color:${flows[e.type][1]}">${ico(e.from===n.id?'arrow-right':'arrow-left',17)}</span>
    <strong>${h(display(node(target).item))}</strong><small>${h(e.label||flows[e.type][0])}</small>${ico('chevron-right',15)}</button>`;
  }).join('')||'<p class="small-empty">还没有连线</p>'}</section>`:''}
  ${direct.length?`<section class="fieldset"><h4>${isResearch(o)?'研究材料':'制作材料'} ${iconBtn('tab','pencil','编辑材料',idAttr('base'),14)}</h4>
  ${direct.map(m=>m.id&&base(m.id)?linkedEntry(m.id,'× '+m.amount):'<div class="kv-read"><span>'+h(m.name)+'</span><span>× '+h(m.amount)+'</span></div>').join('')}</section>`:''}
  ${isResearch(o)?changeGroup('前置研究',pre,'pre')+changeGroup('解锁内容',unlocks,'unlocks'):''}
  ${isBundle(o)?group('产出材料',products):''}
  <section class="fieldset"><h4>关联条目${iconBtn('associate','plus','添加关联')}</h4>
  ${links.map(id=>linkedEntry(id,'',iconBtn('unlink','x','移除关联',idAttr(id),14))).join('')||
    button('associate','plus','添加关联','add-line')}</section>
  ${group('引用它的条目',refs.map(v=>v.id))}
  ${mentions.length?`<section class="fieldset"><h4>所在画布</h4>${mentions.map(b=>menuLine('jump-board',b.glyph,b.name,idAttr(b.id)+' data-item="'+h(o.id)+'"',ico('chevron-right',14))).join('')}</section>`:''}
  </div>`;
}
function itemSource(o){
  const r=originals.get(o.id);
  if(!r)return '';
  const other=Object.entries(r.flavor||{});
  const cells={...r.extra};
  if(r.power!=null)cells[r.power<0?'发电功率':'用电功率']=prettyPower(Math.abs(r.power));
  if(r.tier)cells['科技等级']=r.tier;
  if(r.aliases?.length)cells['关联标识']=r.aliases.join('、');
  return `<div class="detail-form raw">
    <div class="id-card"><code>${h(r.id)}</code>${iconBtn('copy-id','copy','复制标识',idAttr(r.id),15)}</div>
    <div class="original-art">${art(r,62,true,true)}</div>
    <section><h4>${h(r.name)}</h4><p>${h(r.summary||r.sub)}</p></section>
    ${Object.entries(cells).map(([k,v])=>`<div class="kv-read"><span>${h(k)}</span><span>${h(v)}</span></div>`).join('')}
    ${['recipe','materials'].map(k=>r[k]?.length?`<section class="fieldset"><h4>${k==='recipe'?'制作配方':'研究材料'}</h4>${r[k].map(m=>'<div class="kv-read"><span>'+h(m.name)+'</span><span>× '+h(m.amount)+'</span></div>').join('')}</section>`:'').join('')}
    ${other.map(([k,rows])=>`<details><summary>${h(k)}检查文本</summary>${Object.entries(rows).map(([kk,v])=>'<p><small>'+h(kk)+'</small><br>'+h(v)+'</p>').join('')}</details>`).join('')}
    ${r.src?.length?`<section class="fieldset"><h4>关联源码</h4>${r.src.map(f=>menuLine('source','file-code',f,'data-file="'+h(f)+'" data-word="'+h(r.id.replace(/^(tech|skin|option|action|growth):/,'').split('@')[0])+'"',ico('chevron-right',14))).join('')}</section>`:''}
  </div>`;
}
function instanceForm(n) {
  return `<div class="detail-form">
   <div class="tip">${ico('info',15)}以下设置仅影响此画布中的这个节点。</div>
   ${detailField('节点标题',inp('title',n.title,display(n.item),'maxlength="64"'))}
   ${detailField('副标题',inp('subtitle',n.subtitle,'默认显示功率或类别','maxlength="40"'))}
   ${detailField('数量',inp('qty',n.qty,'数量','type="number" min="1" max="9999"'))}
   ${detailField('统计方式',`<select class="in" data-bind="role" aria-label="统计方式">${fieldOpt('active','计入用电和材料',n.role||'active')}${fieldOpt('reference','仅作参考',n.role)}</select>`)}
   ${detailField('节点备注',area('instanceNotes',n.notes,'记录这台设备的具体设置…',5))}
   ${button('dup-node','copy','复制节点','full',idAttr(n.id))}
   ${button('remove-node','trash-2','从本画布移除','full danger',idAttr(n.id))}
  </div>`;
}
function makeItemDetails(o,n){
  const type=n?'节点属性':'条目详情',tabs=[['base','设计'],['links','关联']];
  if(n)tabs.push(['instance','实例']);
  if(originals.has(o.id))tabs.push(['source','原资料']);
  if(!tabs.some(t=>t[0]===ui.detailTab))ui.detailTab='base';
  const mode=ui.detailTab;
  return `<div class="detail-head"><strong>${type}</strong><div class="row">
      ${iconBtn('star','star','收藏',idAttr(o.id)+' aria-pressed="'+starred(o.id)+'"',17)}
      ${iconBtn('idea-menu','ellipsis','更多操作',idAttr(o.id))}
      ${iconBtn('close-detail','x','收起属性面板')}</div></div>
    <div class="detail-title">
      <button class="editor-thumb" data-do="edit-art" title="更换图标或导入图片">${art(o,32,true)}<span>${ico('pencil',13)}</span></button>
      <div class="grow"><input class="record-name" data-bind="name" aria-label="条目名称" title="${h(o.name)}" maxlength="85" placeholder="未命名条目" value="${h(o.name)}">
      <div class="row meta-row">${isIdea(o.id)&&!isBundle(o)||edited(o.id)?approval(o):sourceChip(o)}<span>${h(o.sub||o.kind)}</span></div></div>
    </div>
    ${optionTabs('tab',tabs,mode,'editor-tabs')}
    <div class="detail-scroll">${mode==='links'?itemLinks(o,n):mode==='source'?itemSource(o):mode==='instance'&&n?instanceForm(n):itemMain(o)}</div>
    <div class="detail-foot">${n?button('connect-here','cable','连线','soft')+button('remove-node','trash-2','移出画布','soft',idAttr(n.id)):
      button('to-board','plus','加入当前画布','primary full',idAttr(o.id))}</div>`;
}
function boardDetails(){
  const b=board(),s=stats(b);
  return `<div class="detail-head"><strong>画布概览</strong>${iconBtn('close-detail','x','收起概览')}</div>
  <div class="detail-scroll"><div class="detail-form">
   ${detailField('画布名称',inp('boardName',b.name,'未命名画布','maxlength="60"'))}
   ${detailField('设计目标',area('boardSummary',b.summary,'这条生产线要解决什么问题？',4))}
   <div class="metric-pair"><div><small>用电合计</small><b id="w-in">${prettyPower(s.input)}</b></div><div><small>发电合计</small><b>${prettyPower(s.output)}</b></div></div>
   <p class="explain">按已填的额定值估算。排除参考节点、动态负载和站外设备。${s.unknown?'另有 '+s.unknown+' 个构思未设置功率。':''}</p>
   <section class="fieldset"><h4>节点清单 <small>${b.nodes.length} 个节点 · ${b.edges.length} 条连接</small></h4>
    ${b.nodes.map(n=>`<button class="edge-jump" data-do="focus" ${idAttr(n.id)}>${itemThumb(item(n.item))}<strong>${h(n.title||display(n.item))}</strong><small>${n.role==='reference'?'参考':'× '+n.qty}</small>${ico('chevron-right',14)}</button>`).join('')}
   </section>
   <section class="fieldset"><h4>制作材料汇总</h4>
   ${s.mats.map(m=>`<div class="kv-read"><span>${h(m.name)}</span><span>× ${h(m.amount)}</span></div>`).join('')||'<p class="small-empty">没有已填写的配方</p>'}
   <p class="explain">按直接配方和每次产量汇总，不展开中间材料。</p></section>
   ${s.research.length?`<section class="fieldset"><h4>研究材料汇总</h4>
   ${s.research.map(m=>`<div class="kv-read"><span>${h(m.name)}</span><span>× ${h(m.amount)}</span></div>`).join('')}</section>`:''}
  </div></div>
  <div class="detail-foot">${button('board-settings','settings-2','设置')}${button('gallery-export','file-json','导出设计稿 JSON','primary')}</div>`;
}
function edgeDetails(e){
  const b=board();
  const target=(k,text)=>detailField(text,`<select class="in" data-bind="${k}" aria-label="${text}">${b.nodes.map(n=>fieldOpt(n.id,n.title||display(n.item),e[k])).join('')}</select>`);
  return `<div class="detail-head"><strong>连线属性</strong>${iconBtn('close-detail','x','收起属性面板')}</div>
   <div class="detail-scroll"><div class="detail-form">
    <div class="edge-preview" style="--ink:${flows[e.type][1]}">${itemThumb(item(node(e.from).item))}${ico('move-right',30)}${itemThumb(item(node(e.to).item))}</div>
    ${detailField('连线说明',inp('label',e.label,'例如 进入范围','maxlength="56"'))}
    ${detailField('连接类型','<div class="flow-picker">'+Object.entries(flows).map(([k,[text,color]])=>`<button class="${e.type===k?'active':''}" data-do="flow" ${idAttr(k)} style="--ink:${color}"><i></i>${text}</button>`).join('')+'</div>')}
    ${target('from','起点')}${target('to','终点')}
    ${button('reverse','arrow-right-left','交换方向','full')}
    ${detailField('备注',area('edgeNotes',e.notes,'记录传输规则、频率或触发条件…',4))}
   </div></div><div class="detail-foot">${button('delete-edge','trash-2','删除连线','full danger')}</div>`;
}
function renderDetails(keep=false){
  const d=$('#details'),scroll=keep?$('.detail-scroll',d)?.scrollTop||0:0;
  let str='';
  if(ui.inspector==='item'&&currentId())str=makeItemDetails(item(currentId()),ui.mode==='board'&&node()?.item===currentId()?node():null);
  else if(ui.inspector==='board'&&ui.mode==='board')str=boardDetails();
  else if(ui.inspector==='edge'&&edge())str=edgeDetails(edge());
  d.hidden=!str;
  d.innerHTML=str;
  if(str)$('.detail-scroll',d).scrollTop=scroll;
  document.body.classList.toggle('has-details',!d.hidden);
  if(ui.mode==='board')markSelection();
}
function updateSelectionRows(id){
  if(ui.mode==='catalog'||ui.mode==='ideas'||ui.mode==='tech'){
    $$('#main [data-do="item"]').forEach(el=>el.classList.toggle('sel',el.dataset.id===id));
  }
}
function openRecord(id,tab='base'){
  if(!base(id))return;
  if(ui.mode==='board'){
    ui.selected=board().nodes.find(n=>n.item===id)?.id||null;ui.edge=null;
  }
  ui.record=id;ui.inspector='item';ui.detailTab=tab;
  if(ui.mode==='tech')showTech();else updateSelectionRows(id);renderDetails();
}
function markActionHistory(){
  const undoBtn=$('[data-do="undo"]'),redoBtn=$('[data-do="redo"]');
  if(undoBtn)undoBtn.disabled=!before.length;
  if(redoBtn)redoBtn.disabled=!after.length;
  if($('#ideaCount'))$('#ideaCount').textContent=designList().length;
}
function refreshLists(){
  if(ui.mode==='catalog')showLib();
  else if(ui.mode==='ideas')refreshIdeas();
  else if(ui.mode==='tech')showTech();
}
function updateField(el) {
  const id=currentId(),k=el.dataset.bind,v=el.value,idx=Number(el.dataset.ix);
  if(!el.matches('[data-bind],[data-param],[data-kv],[data-mat]'))return;
  if(el.type==='number'&&(!el.validity.valid||!Number.isFinite(Number(v))))return;
  if(el.dataset.kv==='k')return; // validate names when committed
  if((k==='to'||k==='from')&&edge()&&edge()[k==='to'?'from':'to']===v){
    el.value=edge()[k];notify('起点和终点需要不同','bad');return;
  }
  checkpoint(el);
  if(el.dataset.param){
    const pid=el.dataset.param,orig=collection.params.find(r=>r.id===pid);
    if(v===orig.value||!v.trim())delete project.parameters[pid];else project.parameters[pid]=v;
    el.closest('.param-row').classList.toggle('changed',!!project.parameters[pid]);
    $('#numChanged').textContent=Object.keys(project.parameters).length;
  } else if(k==='boardName'||k==='boardSummary'){
    board()[k==='boardName'?'name':'summary']=v;
    if(k==='boardName'){renderRail();$('#topName').textContent=nonempty(v);}
  } else if(ui.inspector==='edge'){
    const e=edge();e[k==='edgeNotes'?'notes':k]=v;
    if(k==='from'||k==='to'){delete e.port1;delete e.port2;}
    drawWires();if(el.tagName==='SELECT')renderDetails(true);
  } else if(id){
    const o=item(id);
    if(el.dataset.kv){
      let extra={...o.extra};
      extra[Object.keys(extra)[idx]]=v;
      changeProp(id,'extra',extra);
    }else if(el.dataset.mat){
      const key=el.dataset.field, list=clone(o[key]);
      const m=list[idx];
      if(el.dataset.mat==='name'){m.name=v;if(m.id&&v!==base(m.id)?.name)delete m.id;}
      else m.amount=/^[0-9]+(?:\.[0-9]+)?$/.test(v)?Number(v):v;
      changeProp(id,key,list);
    }else if(['title','subtitle','qty','role','instanceNotes'].includes(k)&&node()){
      node()[k==='instanceNotes'?'notes':k]=k==='qty'?clamp(Math.trunc(Number(v)),1,9999):v;
    }else if(k==='power'||k==='energy'){
      const input=$('#details [data-bind="power"]'),direction=$('#details [data-bind="energy"]');
      direction.options[0].textContent=input.value!==''&&Number(input.value)===0?'不耗电':'耗电';
      changeProp(id,'power',input.value===''?null:(direction.value==='out'?-1:1)*Number(input.value));
    }else if(k==='outcome'){
      const values={...o.outcomes};
      if(v.trim())values[el.dataset.item]=v;else delete values[el.dataset.item];
      changeProp(id,'outcomes',values);
    }else if(k==='tags'){
      changeProp(id,k,[...new Set(v.split(/[,，、]/).map(t=>t.trim()).filter(Boolean))]);
    }else changeProp(id,k,['tier','give','stage'].includes(k)?Number(v):v);
    refreshCard(id);
    if(k==='stage')el.closest('.state').className='state stage-select st'+v;
    if(k==='stage'||k==='kind'||k==='tier')refreshLists();
    if(k==='kind')renderDetails(true);
    if(!isIdea(id)){
      const tip=$('#details .tip'),meta=$('#details .meta-row'),v=item(id);
      if(meta&&!!$('.stage-select',meta)!==edited(id))
        meta.innerHTML=(edited(id)?approval(v):sourceChip(v))+'<span>'+h(v.sub||v.kind)+'</span>';
      if(tip&&ui.detailTab==='base'){
        if(edited(id)&&!$('[data-do="restore-item"]',tip))tip.innerHTML=ico('pencil',14)+'已保存为设计副本。<button data-do="restore-item">还原</button>';
        else if(!edited(id))tip.innerHTML=ico('copy',14)+'编辑会生成设计副本，不改动模组。';
      }
    }
  }
  markActionHistory();saveSoon();
}
// A focusout can occur between pointerdown and click. Keep the destination
// card in the DOM until its click has been dispatched.
let pressingList=false,pendingListRefresh=false;
document.addEventListener('pointerdown',e=>{pressingList=!!e.target.closest('#main')},true);
function releaseList(){
  pressingList=false;
  if(pendingListRefresh){pendingListRefresh=false;setTimeout(refreshLists,0);}
}
document.addEventListener('pointerup',releaseList,true);
document.addEventListener('pointercancel',releaseList,true);
window.addEventListener('blur',releaseList);
function finishInput(el){
  editing=null;
  if(el.dataset.kv==='k'&&currentId()){
    const id=currentId(),entries=Object.entries(item(id).extra||{}),idx=+el.dataset.ix;
    if(!entries[idx])return;
    const title=el.value.trim(),old=entries[idx][0];
    if(title===old)return;
    if(!title||['__proto__','prototype','constructor'].includes(title)||entries.some(row=>row[0]===title)){
      el.value=old;notify('属性名需要非空且不重复','bad');return;
    }
    entries[idx][0]=title;mutate(()=>changeProp(id,'extra',Object.fromEntries(entries)),false);
    markActionHistory();
  }
  if(el.matches('[data-bind],[data-mat],[data-kv]')&&ui.mode!=='board'){
    if(pressingList)pendingListRefresh=true;else refreshLists();
  }
}

