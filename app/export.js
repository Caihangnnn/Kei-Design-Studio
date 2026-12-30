'use strict';
function markdown(b=board()){
  const stats0=stats(b),lines=['# '+b.name,'',b.summary,'','> 凯伊 · 工业革命版 '+meta.branch+' '+meta.version+' / '+meta.revision+'  ·  '+new Date().toLocaleDateString('zh-CN'),'',
    '## 画布概览','',
    '- 节点 '+b.nodes.length+' 个，连接 '+b.edges.length+' 条',
    '- 已知用电 '+prettyPower(stats0.input)+'，发电 '+prettyPower(stats0.output)+'（按额定值汇总）',
    '- 新构思 '+stats0.plans+' 项，其中 '+stats0.unknown+' 项未设置功率。图中方案均为设计稿。','',
    '## 流程',''];
  const nodeName=id=>{const n=b.nodes.find(n=>n.id===id);return n.title||display(n.item);};
  for(const e of b.edges)lines.push('- '+nodeName(e.from)+' → '+nodeName(e.to)+' 〔'+flows[e.type][0]+'〕 '+e.label+(e.notes?' · '+e.notes:''));
  if(stats0.mats.length){
    lines.push('','## 直接制作材料','');
    for(const m of stats0.mats)lines.push('- '+m.name+' × '+m.amount);
  }
  if(stats0.research.length){
    lines.push('','## 研究材料','');
    for(const m of stats0.research)lines.push('- '+m.name+' × '+m.amount);
  }
  lines.push('','## 节点设计','');
  for(const [i,n] of b.nodes.entries()){
    const o=item(n.item);
    lines.push('### '+(i+1)+'. '+nodeName(n.id)+' × '+n.qty,'',
      '〔'+origin(o)[0]+'〕 '+o.kind+' · `'+o.id+'`','',o.summary||'','');
    if(n.role==='reference')lines.push('- 仅作参考，不计入功率和材料汇总。');
    if(n.title)lines.push('- 对应条目：'+o.name);
    if(isIdea(o.id)||edited(o.id))lines.push('- 进度：'+stages[o.stage||0]);
    if(o.tier)lines.push('- 科技等级：'+o.tier);
    if(o.power!=null)lines.push('- '+(o.power<0?'发电':'用电')+'：'+prettyPower(Math.abs(o.power)));
    if(n.subtitle)lines.push('- 副标题：'+n.subtitle);
    if(n.notes)lines.push('- 节点备注：'+n.notes);
    if(o.notes)lines.push('- 设计笔记：'+o.notes);
    if(o.tags?.length)lines.push('- 标签：'+o.tags.join('、'));
    for(const [k,v] of Object.entries(o.extra||{}))lines.push('- '+k+'：'+v);
    for(const field of ['recipe','materials'])if(o[field]?.length)lines.push('- '+(field==='recipe'?'制作':'研究')+'材料：'+o[field].map(m=>m.name+' × '+m.amount).join('、'));
    if(o.products?.length)lines.push('- 产出材料：'+o.products.map(k=>display(k)+'（'+(o.outcomes?.[k]||'待定')+'）').join('、'));
    if(o.pre?.length)lines.push('- 前置研究：'+o.pre.map(display).join('、'));
    if(o.unlocks?.length)lines.push('- 解锁内容：'+o.unlocks.map(display).join('、'));
    if(o.links?.length)lines.push('- 关联：'+o.links.map(display).join('、'));
    if(o.src?.length)lines.push('- 来源：'+o.src.map(k=>'`'+k+'`').join('、'));
    lines.push('');
  }
  downloadFile(b.name+'.md',lines.join('\n'),'text/markdown');
}
function paramMarkdown(){
  const lines=['# 凯伊 · 参数修改记录','','模组 '+meta.version+' · '+meta.revision,''];
  for(const [k,v] of Object.entries(project.parameters)){
    const p=collection.params.find(p=>p.id===k);
    lines.push('- '+(p?.name||k)+'  `'+k+'`：'+(p?.value||'—')+' → '+v);
  }
  if(!Object.keys(project.parameters).length){notify('还没有修改过数值参数');return;}
  downloadFile('参数修改记录.md',lines.join('\n'),'text/markdown');
}
function embedSources(){
  if(window.KEI_EMBEDS)return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script');tag.src='data/embeds.js?v=3b31796';tag.onload=resolve;tag.onerror=()=>reject(new Error('图片索引缺失，请先同步资料'));document.head.append(tag);
  });
}
function shortText(text,limit){
  let n=0,s='';
  for(const char of String(text??'')){n+=char.charCodeAt(0)<128?.55:1;if(n>limit)return s+'…';s+=char;}
  return s;
}
function designSvg(b=board()){
  const g=bounds(b),W=Math.max(520,g.w+112),H=g.h+206,s=stats(b);
  const text=(x,y,str,size=14,color='#24324b',anchor='middle',bold=500)=>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${color}" font-weight="${bold}">${h(str)}</text>`;
  function shape(o,x,y,w,force){
    let src=force||artPath(o,true);
    if(src&&!src.startsWith('data:'))src=window.KEI_EMBEDS[src];
    if(src&&/^data:image\/(?:png|webp|jpeg|svg\+xml);base64,/.test(src))return `<image x="${x-w/2}" y="${y-w/2}" width="${w}" height="${w}" href="${src}" preserveAspectRatio="xMidYMid meet"/>`;
    return `<g transform="translate(${x-w*.33} ${y-w*.33}) scale(${w*.66/24})" stroke-width="1.6" stroke="#5666dc" stroke-linecap="round" stroke-linejoin="round" fill="none">${Object.hasOwn(GLYPHS,iconName(o))?GLYPHS[iconName(o)]:GLYPHS.box}</g>`;
  }
  const nodes=b.nodes.map(n=>{
    const o=item(n.item),isMemo=o.kind==='设计笔记';
    const products=(o.products||[]).slice(0,3);
    const pic=isBundle(o)&&products.length&&!o.custom&&!o.useSymbol?products.map((id,i)=>shape(item(id),91+(i-(products.length-1)/2)*50,80,products.length>1?53:82)).join(''):
      shape(o,91,76,86,n.item==='dst:spiderden'&&!o.custom&&!o.useSymbol?collection.icons.spidereggsack:null);
    const fill=isMemo?'#fff9d9':'#ffffff',tag=origin(o)[0];
    const lines=String(o.summary||'').match(/.{1,11}/gu)?.slice(0,4)||[];
    return `<g transform="translate(${n.x} ${n.y})"><rect width="${NODE_W}" height="${NODE_H}" rx="15" y="4" fill="#e4e8f3"/>
      <rect width="${NODE_W}" height="${NODE_H}" rx="15" fill="${fill}" stroke="#d7deed"/>
      ${text(14,23,tag,12,isIdea(o.id)?'#bc7615':'#5165b7','start',600)}${n.qty>1?text(165,23,'×'+n.qty,12,'#526076','end'):''}
      ${isMemo?text(91,55,shortText(o.name,9),16,'#232e48','middle',700)+lines.map((s,i)=>text(15,79+i*20,s,13,'#686449','start')).join(''):
       pic+text(91,137,shortText(n.title||o.name,9),16,'#222d47','middle',700)+text(91,159,shortText(nodeCaption(n,o),12),13,'#68758d')}
    </g>`;
  }).join('');
  const list=wireData(b);
  const labs=list.map(({e,g})=>{
    const title=shortText(e.label||flows[e.type][0],6),w=Math.min(94,Math.max(62,title.length*12+15));
    return `<rect x="${g.px-w/2}" y="${g.py-12}" width="${w}" height="24" rx="8" stroke="#dde3f0" fill="white"/>`+text(g.px,g.py+4,title,12,flows[e.type][1]);
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Microsoft YaHei UI,Microsoft YaHei,Noto Sans SC,sans-serif">
  <defs><pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1" fill="#d9dfed"/></pattern></defs>
  <rect width="100%" height="100%" fill="#f5f7fc"/><rect width="100%" height="100%" fill="url(#dots)"/>
  ${text(42,42,shortText(b.name,Math.floor((W-80)/26)),25,'#172541','start',700)}
  ${text(42,72,b.nodes.length+' 个节点   /   '+b.edges.length+' 条连接   /   预计负载 '+prettyPower(s.input)+'   /   发电 '+prettyPower(s.output),14,'#5c6a87','start')}
  <g transform="translate(${(W-g.w)/2-g.x} ${116-g.y})">${wireSVG(list)}${nodes}${labs}</g>
  ${text(42,H-32,'凯伊设计室     /     KEI DESIGN STUDIO',13,'#5364d5','start',700)}
  ${text(W-42,H-32,meta.branch+' · '+meta.version,13,'#697690','end')}</svg>`;
}
async function exportImage(svgOnly=false){
  if(!board().nodes.length){notify('请先添加节点');return;}
  await embedSources();
  const xml=designSvg(),name=board().name;
  if(svgOnly){downloadFile(name+'.svg',xml,'image/svg+xml');return;}
  const src=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}));
  try{
    const im=new Image();im.src=src;await im.decode();
    const scale=Math.min(2,8192/Math.max(im.width,im.height),Math.sqrt(22000000/(im.width*im.height)));
    const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.width*scale));cv.height=Math.max(1,Math.round(im.height*scale));
    const ctx=cv.getContext('2d');ctx.scale(scale,scale);ctx.drawImage(im,0,0);
    const png=await new Promise(resolve=>cv.toBlob(resolve,'image/png'));
    if(!png)throw Error('无法生成 PNG');
    downloadFile(name+'.png',png,'image/png');
  }catch{
    downloadFile(name+'.svg',xml,'image/svg+xml');notify('当前浏览器无法生成 PNG，已导出矢量图。');
  }finally{URL.revokeObjectURL(src);}
}

