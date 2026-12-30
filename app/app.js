'use strict';
function render(fit=false){
  closeMenu();boardObserver?.disconnect();
  const main=$('#main'),old=main.dataset.mode===ui.mode;
  const scroll=old?$('.page',main)?.scrollTop:0;
  renderRail();renderTop();
  main.dataset.mode=ui.mode;
  document.title=(ui.mode==='board'?board().name:modes[ui.mode][1])+' · 凯伊设计室';
  main.innerHTML=({board:graphHTML,catalog:library,ideas:ideasPage,tech:techPage,params:paramsPage,files:filesPage,gallery:galleryPage})[ui.mode]();
  renderDetails();
  if(ui.mode==='board')graphMount(fit||!old);
  if(ui.mode==='gallery')loadGallery();
  if(ui.mode==='files'){fileList();previewFile();}
  if(ui.mode==='params')showParams();
  refreshLists();
  if(scroll&&$('.page',main))$('.page',main).scrollTop=scroll;
}
function smallScreen(){return innerWidth<1080;}
function setRail(on){
  ui.rail=on;document.body.classList.toggle('with-rail',on);
}
function navigate(mode){
  closeDialog();resetSelection();ui.mode=mode;
  if(smallScreen())setRail(false);
  if(mode==='board'&&innerWidth>=1150&&board().nodes.length===0)ui.inspector='board';
  render(true);
}
function openBoard(id,nid){
  const next=project.boards.find(b=>b.id===id);if(!next)return;
  const changedId=project.active!==id;
  project.active=id;
  closeDialog();resetSelection();ui.mode='board';
  if(smallScreen())setRail(false);
  if(nid&&node(nid)){ui.selected=nid;ui.inspector='item';}
  else if(!next.nodes.length&&innerWidth>1000)ui.inspector='board';
  render(true);if(changedId)saveSoon();
}
function showBoardInfo(){
  resetSelection();ui.inspector='board';setTool('select');renderDetails();
}
function hideInspector(){
  resetSelection();updateSelectionRows(null);renderDetails();
  if(ui.mode==='board')setTool('select');
}
function showFile(path,line=0,word=''){
  if(!sourceMap.has(path))return;
  const file=sourceText[path]||'';
  ui.fileQ='';ui.textSearch=false;ui.fileType='全部';ui.codeQ=word&&file.toLowerCase().includes(word.toLowerCase())?word:'';
  ui.file=path;ui.line=+line||0;ui.match=0;navigate('files');
}
function openLibraryItem(id){
  const v=item(id);
  if(isIdea(id)&&!isBundle(v)){ui.ideaQ='';navigate('ideas');}
  else if(id.startsWith('tech:')){ui.techQ='';ui.techTier=0;navigate('tech');}
  else {ui.scope=isSource(v)?'原版':isIdea(id)?'全部':'模组';ui.kind='全部';ui.sub='';ui.q='';ui.limit=1000;navigate('catalog');}
  openRecord(id);
  $('#main .sel')?.scrollIntoView({block:'center'});
}
function editorRefresh(){
  renderDetails(true);refreshLists();if(currentId())refreshCard(currentId());
}
function doEdit(fn){mutate(fn,false);editorRefresh();}
function removeIdea(id){
  const count=placeCount(id),v=item(id);
  confirmAction('删除构思',`删除「${v.name}」及其画布节点和连线？当前有 ${count} 个画布使用它，删除后可以撤销。`,'删除',()=>{
    mutate(()=>{
      for(const b of project.boards){
        const removed=b.nodes.filter(n=>n.item===id).map(n=>n.id);
        b.nodes=b.nodes.filter(n=>n.item!==id);b.edges=b.edges.filter(e=>!removed.includes(e.from)&&!removed.includes(e.to));
      }
      project.ideas=project.ideas.filter(o=>o.id!==id);project.stars=project.stars.filter(k=>k!==id);
      for(const o of [...project.ideas,...Object.values(project.changes)]){
        for(const field of ['links','products','pre','unlocks'])if(o[field])o[field]=o[field].filter(k=>k!==id);
        if(o.outcomes)delete o.outcomes[id];
        for(const key of ['recipe','materials'])for(const x of o[key]||[])if(x.id===id)delete x.id;
      }
      resetSelection();
    });
  });
}
async function copyString(s) {
  try{await navigator.clipboard.writeText(s);notify('已复制');}catch{
    showDialog('复制内容',`<textarea class="in" rows="2">${h(s)}</textarea>`);$('textarea',dialog).select();
  }
}
function handleFailures(e){console.error(e);notify(e.message||'操作失败','bad',6000);}
async function act(action,el){
  const param=el.dataset||{},id=param.id,cur=currentId(),b=board();
  if(!['board-switch','idea-menu','node-menu','board-menu','export-menu'].includes(action))closeMenu();
  switch(action) {
    case 'nav':return navigate(id);
    case 'toggle-rail':return setRail(!ui.rail);
    case 'board':return openBoard(id);
    case 'jump-board':return openBoard(id,project.boards.find(x=>x.id===id)?.nodes.find(x=>x.item===param.item)?.id);
    case 'board-switch':return openMenu(el,project.boards.map(row=>menuLine('board',row.glyph,row.name,idAttr(row.id),row===b?ico('check',15):'')).join('')+'<hr>'+menuLine('new-board','plus','新建画布')+menuLine('board-settings','settings-2','画布设置'));
    case 'board-menu':return boardMenu(el,id);
    case 'board-settings':return boardEditor(id||b.id);
    case 'new-board':return boardEditor();
    case 'make-plan':return makePlan(id||cur);
    case 'copy-board':{
      const cloneB=clone(project.boards.find(x=>x.id===id));
      if(!cloneB)return;
      cloneB.name+=' · 副本';cloneB.id=key('b');checkpoint();project.boards.unshift(cloneB);openBoard(cloneB.id);saveSoon();break;
    }
    case 'delete-board':{
      if(project.boards.length===1)return notify('请至少保留一张画布');
      const name=project.boards.find(r=>r.id===id)?.name;
      return confirmAction('删除画布','删除「'+name+'」中的节点与连线？图鉴和构思仍会保留。','删除',()=>{
        checkpoint();project.boards=project.boards.filter(x=>x.id!==id);
        openBoard(project.active===id?project.boards[0].id:project.active);saveSoon();
      });
    }
    case 'project':return projectDialog();
    case 'sync':{
      el.disabled=true;el.textContent='正在读取本机模组…';
      try{await saveNow();if(changed||saving||blocked)throw Error('请先保存工作区');
        await request('/studio/rebuild',{});location.reload();
      }catch(e){el.disabled=false;el.textContent='重试同步';throw e;}break;
    }
    case 'backups':return backupsDialog();
    case 'load-revision':return importProject(await request('/studio/history/'+encodeURIComponent(id)));
    case 'export-menu':return openMenu(el,
      '<div class="menu-label">当前画布</div>'+menuLine('gallery-export','file-json','投稿设计稿 JSON')+
      menuLine('png','image','导出 PNG 图片')+menuLine('svg','shapes','导出 SVG 矢量图')+menuLine('markdown','file-text','文字说明 Markdown')+
      '<hr><div class="menu-label">整个工作区</div>'+menuLine('backup','file-json','备份为 JSON')+menuLine('import','upload','载入 JSON')+menuLine('project','database','保存与历史备份'),'right');
    case 'backup':return backup();
    case 'markdown':return markdown();
    case 'png':return exportImage();
    case 'svg':return exportImage(true);
    case 'param-markdown':return paramMarkdown();
    case 'import':return $('#openProject').click();
    case 'close-dialog':return closeDialog();
    case 'gallery-refresh':return loadGallery();
    case 'gallery-review':return reviewCode();
    case 'gallery-decode':return decodeCode();
    case 'gallery-submit':return submissionDialog();
    case 'gallery-export':return exportSubmission();
    case 'gallery-code':return submissionCode();
    case 'gallery-copy':return copyCodePart(el);
    case 'gallery-preview':return previewDesign(id);
    case 'gallery-download':return saveDesign(id);
    case 'gallery-import':return importProject(previewData);
    case 'help':return help();
    case 'search':return globalSearch();
    case 'undo':return undo();
    case 'redo':return undo(true);
    case 'add':return openPicker();
    case 'memo':return createMemo();
    case 'overview':return showBoardInfo();
    case 'tool':return setTool(param.tool);
    case 'fit':return fitGraph();
    case 'zin':return zoomBy(ui.zoom*1.15);
    case 'zout':return zoomBy(ui.zoom/1.15);
    case 'zoom':return zoomBy(1);
    case 'zen':{
      if(!ui.zen){ui.zen={rail:ui.rail,inspector:ui.inspector};setRail(false);ui.inspector='closed';}
      else{setRail(ui.zen.rail);ui.inspector=ui.zen.inspector;ui.zen=null;}
      renderDetails();fitGraph();break;
    }
    case 'arrange':return arrange();
    case 'focus':return focusNode(id);
    case 'edge':return focusEdge(id);
    case 'node-menu':{const r=el.getBoundingClientRect();return nodeMenu(id,r.left,r.bottom);}
    case 'remove-node':return removeNode(id||ui.selected);
    case 'dup-node':{const n=node(id||ui.selected);if(n)addItem(n.item,null,n);break;}
    case 'connect-here':{
      const n=node(id||ui.selected);if(n){ui.connection={id:n.id};setTool('connect',false);if(innerWidth<=900){ui.inspector='closed';renderDetails();}}
      break;
    }
    case 'flow':return mutate(()=>{edge().type=id;});
    case 'reverse':return mutate(()=>{const e=edge();[e.from,e.to]=[e.to,e.from];[e.port1,e.port2]=[e.port2,e.port1];});
    case 'delete-edge':return deleteEdge(ui.edge);
    case 'close-detail':return hideInspector();
    case 'tab':ui.detailTab=id;return renderDetails();
    case 'idea-menu':{
      const v=item(id),plan=planFor(v);
      return openMenu(el,menuLine('copy-item','copy-plus','复制为新构思',idAttr(id))+
        menuLine('to-board','workflow','加入当前画布',idAttr(id))+
        (plan?menuLine('make-plan','network','生成'+plan.title+'画布',idAttr(id)):'')+
        menuLine('copy-id','copy','复制标识',idAttr(id))+
        (isIdea(id)?'<hr>'+menuLine('delete-idea','trash-2','删除构思',idAttr(id)+' class="danger"'):edited(id)?'<hr>'+menuLine('restore-item','rotate-ccw','还原模组资料',idAttr(id)):'')
      ,'right');
    }
    case 'star':{
      mutate(()=>{if(starred(id))project.stars=project.stars.filter(x=>x!==id);else project.stars.push(id);},false);
      el.setAttribute('aria-pressed',String(starred(id)));refreshLists();if(currentId()===id)renderDetails(true);break;
    }
    case 'edit-art':return artDialog();
    case 'symbol':return setArt(null,id);
    case 'upload-image':return $('#openImage').click();
    case 'choose-art':return setArt(collection.icons[id]);
    case 'reset-art':return setArt(null);
    case 'new-idea':return newIdea({stage:Number(param.stage||0)});
    case 'copy-item':return newIdea({from:id||cur,add:ui.mode==='board'});
    case 'delete-idea':return removeIdea(id||cur);
    case 'restore-item':{
      const target=id||cur;
      return confirmAction('还原资料','舍弃「'+display(target)+'」的自定义修改？画布实例和连线会保留。','还原',()=>mutate(()=>{
        delete project.changes[target];if(ui.mode==='ideas')resetSelection();
      }));
    }
    case 'associate':return openPicker(null,param.field||'links');
    case 'material':return openPicker(null,param.field);
    case 'manual-material':return pickItem(null);
    case 'unlink':{
      const field=param.field||'links';
      return doEdit(()=>{
        changeProp(cur,field,(item(cur)[field]||[]).filter(x=>x!==id));
        if(field==='products'&&item(cur).outcomes){
          const v={...item(cur).outcomes};delete v[id];changeProp(cur,'outcomes',v);
        }
      });
    }
    case 'remove-mat':return doEdit(()=>changeProp(cur,param.field,item(cur)[param.field].filter((v,i)=>i!==Number(param.ix))));
    case 'prop':{
      const extra={...item(cur).extra};
      let name='新属性',seq=1;
      while(Object.hasOwn(extra,name))name='新属性 '+(++seq);
      extra[name]='';doEdit(()=>changeProp(cur,'extra',extra));$$('[data-kv="k"]',$('#details')).at(-1)?.select();break;
    }
    case 'remove-prop':return doEdit(()=>changeProp(cur,'extra',Object.fromEntries(Object.entries(item(cur).extra).filter((v,i)=>i!==Number(param.ix)))));
    case 'item':return openRecord(id,isResearch(item(id))&&ui.mode==='tech'?'links':'base');
    case 'related':return openLibraryItem(id);
    case 'to-board':return addItem(id);
    case 'new-here':return newIdea({name:ui.pickerQ,add:true,pos:ui.pickPos});
    case 'pick-tab':{
      ui.pickerKind=id;ui.pickLimit=50;
      $$('#pick-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.id===id));fillPicker();$('#picker-list').scrollTop=0;break;
    }
    case 'pick-item':return pickItem(id);
    case 'more-pick':ui.pickLimit+=60;return fillPicker();
    case 'pick-open':return openLibraryItem(id);
    case 'pick-param':ui.paramQ=id;ui.paramOnly=false;return navigate('params');
    case 'scope':ui.scope=id;ui.kind='全部';ui.sub='';ui.limit=56;hideInspector();return render();
    case 'kind':ui.kind=id;ui.sub='';ui.limit=56;return showLib();
    case 'more-records':ui.limit+=80;return showLib();
    case 'grid':case 'rows':ui.grid=action==='grid';return render();
    case 'clear-library':Object.assign(ui,{q:'',scope:'全部',kind:'全部',sub:'',sort:'默认'});return render();
    case 'tech-tier':ui.techTier=Number(id);return render();
    case 'param-reset':mutate(()=>delete project.parameters[id],false);showParams();$('#numChanged').textContent=Object.keys(project.parameters).length;break;
    case 'source':return showFile(param.file,param.line,param.word);
    case 'file':{
      ui.file=param.file;ui.line=0;ui.codeQ=ui.textSearch?ui.fileQ:'';ui.match=0;
      $$('#filelist button').forEach(v=>v.classList.toggle('active',v.dataset.file===ui.file));previewFile();break;
    }
    case 'prev-match':ui.match--;return showCode();
    case 'next-match':ui.match++;return showCode();
    case 'copy-path':return copyString(param.file);
    case 'copy-id':return copyString(id);
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]');
  if(el){act(el.dataset.do,el).catch(handleFailures);return;}
  const hit=e.target.closest('[data-edge]');if(hit){focusEdge(hit.dataset.edge);return;}
  if(!e.target.closest('#float'))closeMenu();
});
document.addEventListener('pointerdown',e=>{
  if(menuOpen&&!e.target.closest('#float')&&!menuAnchor?.contains?.(e.target))closeMenu();
  if(smallScreen()&&ui.rail&&!e.target.closest('#rail,[data-do="toggle-rail"]')&&!dialog.open){setRail(false);}
},true);
document.addEventListener('input',e=>{
  const el=e.target,v=el.value;
  if(el.matches('select,input[type=file],input[type=checkbox],input[type=radio]'))return;
  switch(el.id){
    case 'pickerQ':ui.pickerQ=v;ui.pickLimit=50;fillPicker();$('#picker-list').scrollTop=0;break;
    case 'iconQ':fillArt(v);break;
    case 'globalQ':fillGlobal(v);break;
    case 'libQ':ui.q=v;ui.limit=56;showLib();break;
    case 'ideaQ':ui.ideaQ=v;refreshIdeas();break;
    case 'techQ':ui.techQ=v;showTech();break;
    case 'paramQ':ui.paramQ=v;showParams();break;
    case 'fileQ':ui.fileQ=v;fileList();break;
    case 'codeQ':ui.codeQ=v;ui.match=0;ui.line=0;showCode();break;
    default:updateField(el);
  }
});
document.addEventListener('focusout',e=>finishInput(e.target));
document.addEventListener('change',async e=>{
  const el=e.target;
  switch(el.id){
    case 'libSub':ui.sub=el.value;ui.limit=56;showLib();break;
    case 'sort':ui.sort=el.value;showLib();break;
    case 'fileType':ui.fileType=el.value;fileList();break;
    case 'fullText':ui.textSearch=el.checked;fileList();break;
    case 'paramOnly':ui.paramOnly=el.checked;showParams();break;
    case 'openProject':{
      const file=el.files[0];el.value='';if(!file)return;
      try{if(file.size>16*1024*1024)throw Error();importProject(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));}
      catch{notify('请选择 16 MB 以内的设计室 JSON 文件','bad');}break;
    }
    case 'openImage':{const file=el.files[0];el.value='';await loadImage(file);break;}
    default:if(el.tagName==='SELECT')updateField(el);
  }
});
document.addEventListener('dragstart',e=>{
  const card=e.target.closest('.idea-card');if(!card)return;
  e.dataTransfer.setData('application/x-kei-id',card.dataset.id);e.dataTransfer.effectAllowed='move';
});
document.addEventListener('dragover',e=>{
  const lane=e.target.closest('.lane');
  if(!lane||!e.dataTransfer.types.includes('application/x-kei-id'))return;
  e.preventDefault();$$('.lane').forEach(el=>el.classList.toggle('drop-target',el===lane));
});
document.addEventListener('dragend',()=>$$('.lane').forEach(el=>el.classList.remove('drop-target')));
document.addEventListener('drop',e=>{
  const lane=e.target.closest('.lane');if(!lane)return;
  e.preventDefault();
  const id=e.dataTransfer.getData('application/x-kei-id');if(!base(id))return;
  mutate(()=>changeProp(id,'stage',Number(lane.dataset.lane)));
});
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229)return;
  const ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(dialog.open){
    if(k==='enter'&&e.target.matches('#pickerQ,#globalQ,#iconQ')){
      e.preventDefault();$('.choice-list button,#art-library button',dialog)?.click();
    }
    return;
  }
  if(k==='escape'){
    if(menuOpen)return closeMenu();
    if(isEditable(e.target))return e.target.blur();
    if(ui.zen)return act('zen',{dataset:{}});
    if(ui.tool!=='select')return setTool('select');
    if(smallScreen()&&ui.rail)return setRail(false);
    return hideInspector();
  }
  if(ctrl&&k==='k'){e.preventDefault();globalSearch();return;}
  if(ctrl&&k==='s'){e.preventDefault();saveSoon();saveNow();return;}
  if(isEditable(e.target)){
    if(e.target.id==='codeQ'&&k==='enter'){ui.match+=e.shiftKey?-1:1;showCode();}
    if(k==='enter'&&e.target.tagName==='INPUT')e.target.blur();
    return;
  }
  if(ctrl&&['z','y'].includes(k)){e.preventDefault();undo(k==='y'||e.shiftKey);return;}
  if(k==='enter'&&e.target.matches('[data-do]')&&e.target.tagName!=='BUTTON'){e.preventDefault();e.target.click();return;}
  if(k==='enter'&&e.target.dataset.node){focusNode(e.target.dataset.node);return;}
  if(ui.mode!=='board'||drag)return;
  if(ctrl&&k==='d'&&node()){e.preventDefault();addItem(node().item,null,node());return;}
  if(ctrl||e.altKey)return;
  if(k===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();spaceHeld=true;$('#canvas').classList.add('held');}
  if(k==='a')openPicker();
  if(k==='n')setTool('memo');
  if(k==='c')setTool('connect');
  if(k==='v')setTool('select');
  if(k==='h')setTool('pan');
  if(k==='f')fitGraph();
  if(k==='delete'||k==='backspace'){e.preventDefault();if(ui.edge)deleteEdge(ui.edge);else if(node())removeNode(ui.selected);}
});
function releaseKey(){spaceHeld=false;$('#canvas')?.classList.remove('held');}
window.addEventListener('keyup',e=>{if(e.key===' ')releaseKey()});
window.addEventListener('blur',releaseKey);
window.addEventListener('resize',closeMenu);
const narrowMedia=matchMedia('(max-width:1079px)');
let desktopRail=true;
narrowMedia.addEventListener('change',e=>{
  if(!project)return;
  if(e.matches){
    desktopRail=ui.rail;setRail(false);
    if(!dialog.open&&ui.mode==='board')hideInspector();
  }else setRail(desktopRail);
});
async function init(){
  try{
    await startStorage();
    upgradeStudioSensor(project);
    const initial=board().nodes.find(n=>n.item==='kei_sensor_creature'||n.item==='idea:sensor')||board().nodes[0];
    if(innerWidth>=1080){ui.selected=initial?.id;ui.inspector=initial?'item':'board';}
    if(location.hash==='#gallery')navigate('gallery');else render(true);
    if(remote)setInterval(()=>fetch('/studio/ping',{cache:'no-store'}).catch(()=>{}),40000);
  }catch(e){
    console.error(e);
    $('#main').innerHTML=empty('circle-alert','工作区读取失败',e.message);
    if(lastLocal)$('#main .empty .row').innerHTML='<button class="btn" id="rescue">下载原始存档</button>';
    if($('#rescue'))$('#rescue').onclick=()=>downloadFile('原始存档.json',lastLocal);
  }
}
init();

