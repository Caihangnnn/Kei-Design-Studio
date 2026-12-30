'use strict';
// Keep community data separate from the editable project until explicit import.
const galleryRoot='https://caihangnnn.github.io/Tendou-Kei-Wiki/data/';
let previewData=null, galleryRequest=0;
function galleryPage(){
  return `<section class="page">${pageHead('群友投稿','群管理员审核通过的设计稿。预览和下载不会改动你的工作区。',
    button('gallery-review','file-json','核对投稿码','soft')+button('gallery-refresh','history','刷新','soft')+button('gallery-submit','upload','我要投稿','primary'))}
    <div id="galleryList" aria-live="polite"></div></section>`;
}
async function galleryJSON(path){
  const res=await fetch(galleryRoot+path,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('投稿数据暂不可用');
  return res.json();
}
async function loadGallery(){
  const list=$('#galleryList'),request=++galleryRequest;
  list.innerHTML='<p class="explain">正在读取群友投稿…</p>';
  try{
    const rows=await galleryJSON('kei-designs.json');
    if(request!==galleryRequest)return;
    if(!Array.isArray(rows))throw Error();
    list.innerHTML=rows.length?`<div class="design-filters">
      ${searchBox('gallerySearch','','搜索编号、标题、简介或回复')}
      <select class="in" aria-label="稿件状态" id="galleryStatus">${['全部进度','已收录','已计划','处理中','已采纳','不予采纳'].map(s=>'<option>'+s+'</option>').join('')}</select>
      <span id="galleryCount">共 ${rows.length} 份</span></div><div class="design-grid">${rows.map(r=>{
      if(!Number.isSafeInteger(r.id)||r.id<1||!/^\d{4}-\d\d-\d\d$/.test(r.date))throw Error();
      return `<article class="design-entry">
        <div class="design-meta"><span>设计稿 #${r.id}</span><b>${h(r.status||'已收录')}</b><time>${h(r.date)}</time></div>
        <h2>${h(r.title)}</h2><p>${h(r.summary||'未填写简介')}</p>
        ${r.reply?`<blockquote>开发者回复 · ${h(r.reply)}</blockquote>`:''}
        <small>${h(r.boards)} 张画布 · ${h(r.nodes)} 个节点 · ${h(r.ideas)} 条构思</small>
        <div class="button-set">${button('gallery-preview','workflow','预览','primary',idAttr(r.id))}${button('gallery-download','download','下载 JSON','soft',idAttr(r.id))}</div>
      </article>`;
    }).join('')}</div>`:empty('shapes','暂时还没有公开投稿','选择「我要投稿」，把你的第一份设计交给小鲸。');
    if(rows.length){
      const search=$('#gallerySearch'),status=$('#galleryStatus'),cards=$$('.design-entry',list);
      function filterDesigns(){
        let count=0;
        rows.forEach((r,i)=>{
          const matched=(!status.selectedIndex||status.value===(r.status||'已收录'))&&
            norm(['#'+r.id,r.title,r.summary,r.reply].join(' ')).includes(norm(search.value));
          cards[i].hidden=!matched;
          if(matched)count++;
        });
        $('#galleryCount').textContent=count?'共 '+count+' 份':'没有匹配的投稿';
      }
      search.oninput=filterDesigns;status.onchange=filterDesigns;
    }
  }catch{
    if(request===galleryRequest)list.innerHTML=empty('circle-alert','暂时无法读取投稿','请检查网络，或稍后刷新。你仍可继续编辑本地画布。',button('gallery-refresh','history','重新加载','soft'));
  }
}
async function readDesign(id){
  if(!/^[1-9]\d*$/.test(id))throw Error('编号无效');
  const data=await galleryJSON('kei-designs/'+id+'.json');
  if(data.format!=='kei-studio')throw Error('设计稿格式无效');
  validate(data.project);
  return data;
}
async function saveDesign(id){
  try{downloadFile('凯伊设计稿-'+id+'.json',JSON.stringify(await readDesign(id),null,2));}
  catch{notify('下载失败，请稍后刷新重试','bad');}
}
async function previewDesign(id){
  const list=$('#galleryList');
  try{
    const data=await readDesign(id);
    if(!list.isConnected)return;
    previewData=data;
    const p=data.project, ideas=new Map(p.ideas.map(o=>[o.id,o]));
    showDialog('设计稿 #'+id,`<p class="explain">只读预览 · ${p.boards.length} 张画布 · ${p.ideas.length} 条构思</p>
      <div class="design-preview">${p.boards.map(b=>`<h4>${h(b.name)}</h4><p>${h(b.summary)}</p>${designDiagram(b,p,ideas)}
        <small>${b.edges.length} 条连线 · ${b.nodes.map(n=>h(n.title||p.changes[n.item]?.name||ideas.get(n.item)?.name||originals.get(n.item)?.name||n.item)+' × '+n.qty).join('、')||'空画布'}</small>`).join('')}</div>
      <div class="button-set">${button('gallery-download','download','下载 JSON','soft',idAttr(id))}${button('gallery-import','upload','载入工作区…','primary')}</div>`,{cls:'gallery-modal'});
  }catch{notify('设计稿暂不可用或格式不兼容，请刷新后再试','bad');}
}
// Include only records reachable from the selected board in the quick export.
function submissionProject(){
  const b=board(), ids=new Set(b.nodes.map(n=>n.item));
  const ideas=new Map(project.ideas.map(o=>[o.id,o]));
  for(const id of ids){
    const o=ideas.get(id)||project.changes[id];
    if(!o)continue;
    for(const k of ['links','products','unlocks','pre'])for(const ref of o[k]||[])ids.add(ref);
    for(const k of ['recipe','materials'])for(const m of o[k]||[])if(m.id)ids.add(m.id);
    for(const ref of Object.keys(o.outcomes||{}))ids.add(ref);
  }
  return {format:'kei-studio',project:{schema:1,active:b.id,boards:[b],stars:[],parameters:{},
    ideas:project.ideas.filter(o=>ids.has(o.id)),changes:Object.fromEntries(Object.entries(project.changes).filter(([id])=>ids.has(id)))}};
}
function exportSubmission(){
  const data=JSON.stringify(submissionProject());
  if(new Blob([data]).size>900*1024)return notify('超过小鲸的 900 KiB 投稿上限，请精简图片后再导出。完整存档请用「备份为 JSON」。','bad',6500);
  downloadFile('凯伊投稿-'+board().name.slice(0,60)+'-'+stamp()+'.json',data);
  notify('已导出当前画布 JSON。请检查隐私信息，再回复群文件并 @小鲸 发送「投稿」。','',6000);
}
function submissionDialog(){
  showDialog('向小鲸投稿',`<h4>${h(board().name)}</h4>
    <p class="explain">下方只导出当前画布和关联记录。若要分享整个工作区，可用「导出 → 备份为 JSON」。审核通过后文件将公开并保留在 Git 历史中，请先清除私人备注、图片和联系方式。</p>
    <p class="explain">在绑定的 QQ 群发送 JSON（最多 900 KiB），回复该文件并 @小鲸 发送「投稿 kei」。若 QQ 未转发文件，改用投稿码，按顺序逐条 @小鲸 发送。发送「查稿 kei 编号」查看进度。</p>
    <div class="button-set">${button('gallery-export','download','导出设计稿 JSON','primary')}${button('gallery-code','copy','生成投稿码','soft')}</div>
    <div id="codeParts"></div>`);
}
async function submissionCode(){
  const target=$('#codeParts');
  if(!window.CompressionStream)return notify('此浏览器不支持压缩，请使用 JSON 文件');
  const blob=new Blob([JSON.stringify(submissionProject())]);
  if(blob.size>900*1024)return notify('画布过大，请先精简图片','bad');
  const bytes=new Uint8Array(await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  if(bytes.length>14400)return notify('投稿码过长，请使用 JSON 文件','bad');
  const chunks=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').match(/.{1,800}/g);
  const tag=crypto.getRandomValues(new Uint32Array(1))[0].toString(16);
  target.innerHTML='<p class="explain">请在 10 分钟内发送完毕，每次复制一条。</p><div class="button-set">'+chunks.map((s,i)=>
    button('gallery-copy','copy',`第 ${i+1}/${chunks.length} 条`,'soft',`data-code="投稿 kei ${tag} ${i+1}/${chunks.length} ${s}"`)).join('')+'</div>';
}
async function copyCodePart(el){
  try{await navigator.clipboard.writeText(el.dataset.code);el.textContent='已复制 '+el.textContent.replace('已复制 ','');}
  catch{
    const area=document.createElement('textarea');area.className='in';area.readOnly=true;area.value=el.dataset.code;
    $('#codeParts textarea')?.remove();$('#codeParts').append(area);area.select();
  }
}

// The editor reads from the current project. For a read-only preview resolve names
// and images against the submission instead, without swapping the active project.
function designDiagram(b,p,ideas){
  if(!b.nodes.length||b.nodes.length>80)return '';
  const xs=b.nodes.map(n=>n.x),ys=b.nodes.map(n=>n.y);
  const x=Math.min(...xs)-22,y=Math.min(...ys)-22;
  const w=Math.max(...xs)+NODE_W+22-x,ht=Math.max(...ys)+NODE_H+22-y;
  const edges=wireData(b).map(({e,g})=>`<path d="${g.path}" stroke="${flows[e.type][1]}" stroke-width="5" fill="none" stroke-linecap="round"><title>${h(e.label)}</title></path>
    <circle cx="${g.X}" cy="${g.Y}" r="7" fill="${flows[e.type][1]}"/>`).join('');
  const nodes=b.nodes.map(n=>{
    const o={...originals.get(n.item),...ideas.get(n.item),...p.changes[n.item]};
    const name=n.title||o.name||n.item,src=artPath(o);
    const short=Array.from(name).slice(0,7).join('')+(Array.from(name).length>7?'…':'');
    return `<g transform="translate(${n.x} ${n.y})">
      <title>${h(name)}</title><rect width="${NODE_W}" height="${NODE_H}" rx="20" fill="white" stroke="#cfd7ed" stroke-width="3"/>
      ${validImg(src)&&!src.startsWith('data:')?`<image x="54" y="16" width="74" height="74" href="${h(src)}"/>`:
        `<circle cx="91" cy="53" r="31" fill="#edf0ff"/><text x="91" y="64" font-size="32" fill="#5563df">${h(Array.from(name)[0])}</text>`}
      <text x="91" y="121" font-size="21" font-weight="600" fill="#20283e">${h(short)}</text>
      <text x="91" y="153" font-size="19" fill="#536078">× ${n.qty}</text></g>`;
  }).join('');
  return `<svg class="design-map" text-anchor="middle" role="img" aria-label="${h(b.name)}流程图" viewBox="${x} ${y} ${w} ${ht}">${edges}${nodes}</svg>`;
}

function reviewCode(){
  showDialog('核对投稿码',`<p class="explain">将同一份投稿的全部「投稿 kei …」指令逐行粘贴。仅在本机解码并下载原稿，不会更改工作区。审核前请核对所有画布、备注及图片。</p>
    <textarea id="reviewInput" class="in" rows="6" maxlength="22000" aria-label="投稿码"></textarea>
    <div class="button-set">${button('gallery-decode','download','还原 JSON','primary')}</div>`);
}
async function decodeCode(){
  try{
    const commands=$('#reviewInput').value.trim().split(/\r?\n/);
    const chunks=[];
    let key;
    for(const cmd of commands){
      const m=cmd.trim().match(/^投稿 kei ([0-9a-f]{1,8}) (\d{1,2})\/(\d{1,2}) ([A-Za-z0-9_=-]{1,800})$/);
      if(!m||commands.length>24||Number(m[3])!==commands.length||+m[2]!==chunks.length+1||(key&&key!==m[1]))throw Error();
      key=m[1];chunks.push(m[4]);
    }
    const zip=Uint8Array.from(atob(chunks.join('').replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    const stream=new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'));
    const reader=stream.getReader(),parts=[];
    let size=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>900*1024){await reader.cancel();throw Error();}
      parts.push(value);
    }
    const text=await new Blob(parts).text();
    const data=JSON.parse(text);
    if(data.format!=='kei-studio')throw Error();
    validate(data.project);
    downloadFile('待核对-'+key+'.json',text);
  }catch{notify('请检查投稿码是否完整、顺序正确，并使用支持解压的浏览器。','bad');}
}
