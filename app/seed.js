/* Suggested layouts. These values describe ideas only, never world state. */
'use strict';
window.makeStudioProject = function () {
  const ideas=[], boards=[];
  const draft=(id,name,kind,symbol,summary,power,extra={},links=[],stage=0,notes='')=>{
    const record={id:'idea:'+id,name,kind,sub:'生物工业',symbol,summary,extra,links,stage,notes};
    if(power!==null)record.power=power;
    ideas.push(record);
    return record.id;
  };
  const sensor=window.KEI_DATA.items.some(o=>o.id==='kei_sensor_creature')?'kei_sensor_creature':'idea:sensor';
  // Read-only catalogs built from an older release may not have this prefab yet.
  if (sensor==='idea:sensor') {
    ideas.push({id:'idea:sensor',name:'生物传感器',kind:'信号自动化',sub:'生物工业',
      icon:'app/sensor.svg',symbol:'scan-line',power:0,stage:1,
      summary:'独立检测附近生物，通过信号线控制设备。',extra:{'检测半径':'2 格地皮','触发数量':'≥ 1','复位数量':'≤ 0'}});
  }
  const feed=draft('feed','自动投食器','工业设备','wheat','按设定对象、数量和间隔投放食物。收到停止信号时立即暂停。',30,
    {'投喂间隔':'5 秒','单次上限':'4 份'},['kei_pig_crank','kei_bunny_treadle','dst:monstermeat'],1,'沿用健身房的饮食筛选逻辑。目标中途离开，未使用的食物留在槽内。');
  const gate=draft('gate','电磁围栏','工业设备','fence','按物种或状态筛选通过的生物。默认放行玩家和随从。',20,
    {'计费单位':'每段','断电行为':'待讨论'},['kei_logic_wires_item','kei_sensor_time'],1);
  const collect=draft('collect','物资收集器','工业设备','package-open','定点收集地面掉落物，装入内部库存。与拾遗号的移动归箱能力对照测试。',80,
    {'筛选':'白名单','满仓':'停止收集'},['krr_depot','krr_rover'],0,'先测试现有拾遗号能否完成任务，再决定是否需要独立设备。');
  const station=draft('station','生物采集站','工业设备','hand-heart','通过更换模块完成非致死采集，检查目标状态并记录冷却。',100,
    {'模式':'剪毛 / 采乳'},['kei_salt_lure','kei_sensor_time'],0,'禁止跨围栏和重复采集。');
  const butch=draft('butcher','自动屠宰机','工业设备','axe','仅处理进入指定区域的白名单生物，保留原版掉落方式。',250,
    {'保护对象':'幼体、宠物和友方','数量下限':'按物种配置'},[gate,sensor,'growth:zoologist'],0,'保留繁殖种群。待验证设备击杀的归属，再决定是否触发「动物学家」的额外掉落判定。');
  const grow=draft('grow','生物培育仓','农业与基因','egg','消耗饲料和电力，加速指定幼体成长。',200,{'断电':'暂停培育'},[feed]);
  draft('scare','生物驱逐器','工业设备','radio-tower','用定向信号引导野生生物离开敏感区域。',50,{},[gate]);
  draft('den','巢穴诱导器','工业设备','radar','模拟巢穴受到惊扰的条件，引导巢穴中的野生生物出现。',100,{},['dst:spiderden','kei_meat_lure']);
  draft('stop','蜘蛛巢抑制器','工业设备','shield','在持续供电时尝试抑制三级蜘蛛巢转化。',null,{'风险':'断电后演化的处理方式'},['dst:spiderden','kei_combat_data_cd_spiderqueen']);
  draft('process','生物质处理器','工业设备','recycle','把刷区多余的生物材料加工为肥料或燃料。',150,{},['dst:poop','kei_generator_wood']);
  const shave=draft('shave','智能剪毛站','工业设备','scissors','夜间识别熟睡且有毛的成年牛，自动剪毛。',100,{'时段':'夜晚','排除':'已驯养的牛'},[station,'dst:beefalo','dst:beefalowool']);
  const coil=draft('coil','高压感应线圈','电力系统','zap','消耗电网电力，尝试让附近伏特羊带电。',null,{'风险':'过载和误伤'},['dst:lightninggoat']);
  const milk=draft('milk','绝缘挤奶机','工业设备','milk','采集带电的羊奶后解除带电状态，按个体记录冷却。',null,{'冷却':'待实测'},[station,coil,'dst:goatmilk']);
  const honey=draft('honey','自动摇蜜机','工业设备','cylinder','采收达到目标储量的蜂箱，避免空转。',null,{'最低库存':'待设定'},['dst:beebox','dst:honey']);
  const calm=draft('calm','蜂群镇静器','工业设备','flower-2','在采蜜期间降低蜂群攻击性，作业结束后关机。',null,{},['dst:bee',honey]);
  draft('pollen','人工授粉器','农业与基因','flower','给蜜蜂提供额外采蜜点，探索变异花卉与作物生产的联动。',null,{},['kei_genetic_analysis_station','dst:bee']);
  draft('warm','恒温蜂房','农业与基因','thermometer-sun','通过局部加热维持适宜活动的环境。',null,{},['kei_sensor_temperature','kei_space_heater']);
  const lure=draft('decoy','全息猎物模拟器','工业设备','crosshair','模拟活动中的猎物，尝试让正在搜索目标的猎犬远离营地。',null,{},['kei_meat_lure','dst:hound']);
  const light=draft('eco','生态光照塔','农业与基因','sun','在花圃提供适宜蝴蝶活动的环境。',null,{},['kei_sun_lamp','dst:butterfly']);
  const net=draft('net','自动捕虫装置','工业设备','bug','在捕获活体和收集掉落物两种模式间切换。',null,{'模式':'捕获 / 采集'},['dst:butterfly','dst:butterflywings']);
  draft('term','生物控制终端','信号自动化','monitor-cog','插入群系协议，为同类生物的分流、采集和巢穴监测提供控制条件。',null,{},[sensor,gate,grow,'kei_combat_data_cd_mole','kei_combat_data_cd_spider']);
  draft('clean','牧场清洁机器人','工业设备','bot','扩展拾遗号的牧场工作模式，把粪肥送到指定农业区。',null,{},['krr_rover','dst:poop']);

  // A six-card flow reads clockwise. The graph is just a starting point.
  function line(id,name,glyph,color,summary,parts,edges,outputs) {
    const cells=[[0,0],[278,0],[556,0],[556,292],[278,292],[0,292]];
    const nodes=parts.map(([item,subtitle,notes],i)=>({
      id:'n'+i,item,x:cells[i][0],y:cells[i][1],subtitle:subtitle||'',notes:notes||'',qty:1
    }));
    if(outputs) {
      const [main,...rest]=outputs;
      const item=draft(id+'-out',main,'产物组合','package','产出种类、数量和概率可在下方逐项调整，实际掉落需要实测。',null);
      Object.assign(ideas.at(-1),{bundle:true,products:rest});
      nodes[5].item=item;nodes[5].subtitle='';
    }
    boards.push({id,name,glyph,color,summary,nodes,
      edges:edges.map(([label,type],i)=>({id:'e'+i,from:'n'+i,to:'n'+(i+1),label,type:type||'flow'}))});
  }
  line('spiders','蜘蛛养殖场','bug','#7462d8','保留蜘蛛巢，利用肉饵引导蜘蛛。设定数量阈值后再启动炮塔，最后由拾遗号归箱。',
    [['dst:spiderden','野生种群'],['kei_meat_lure'],[sensor,'检测蜘蛛','仅野生生物，物种 spider，半径 5 格地皮。达到 10 只时发绿，降至 3 只时发红。只需接信号线到电磁炮塔。'],['kei_em_turret'],['krr_rover','自动归箱','需配套拾遗充电站。充电站暂未接入此图，未计入功耗。'],['','3 种材料']],
    [['引出蜘蛛'],['进入范围'],['≥ 10 只','signal'],['拾取掉落'],['分类入箱']],
    ['材料产出','dst:silk','dst:spidergland','dst:monstermeat']);
  line('pigs','猪人牧场','piggy-bank','#d97885','将蜘蛛刷区的怪物肉转给猪人。变身后再分流，避免误伤普通猪人。',
    [['dst:monstermeat','蜘蛛刷区'],[feed],['dst:pigman','投喂 4 份'],[sensor,'检测疯猪','物种 werepig，达到 1 只发绿，归零发红。'],[butch],['','2 种材料']],
    [['输入饲料'],['投喂'],['统计数量'],['允许处理','signal'],['收集掉落']],['猪人产物','dst:pigskin','dst:meat']);
  line('herd','皮弗娄牛牧场','wheat','#c68c3e','将牛群集中到安全区域，避免采集驯化牛。仅在夜晚进行剪毛。',
    [['kei_salt_lure'],['dst:beefalo','成年牛群'],[sensor,'统计野生牛','仅野生生物，物种 beefalo。剪毛设备需自行判断睡眠状态。'],[shave],['krr_rover','自动归箱'],['','2 种材料']],
    [['聚集牛群'],['统计牛群'],['允许剪毛','signal'],['拾取'],['归箱']],['牧场产物','dst:beefalowool','dst:poop']);
  line('goats','伏特羊牧场','zap','#d69b38','为每只羊记录电荷与挤奶冷却，避免重复利用同一状态。',
    [['kei_salt_lure'],['dst:lightninggoat','野生羊群'],[coil],[sensor,'统计伏特羊','物种 lightninggoat。挤奶设备需自行判断带电状态。'],[milk],['dst:goatmilk','冷藏储存']],
    [['聚集羊群'],['进入线圈'],['统计羊群'],['允许挤奶','signal'],['采集']]);
  line('honey','蜜蜂生态园','flower-2','#26a38a','在蜂群和采蜜设备之间加入安全控制。观察蜂箱可采状态和镇静器的有效范围。',
    [['dst:bee','采蜜'],['dst:beebox','库存'],[sensor,'监测蜂群','物种 bee，检测范围内的活体蜜蜂。'],[calm],[honey],['dst:honey','储存']],
    [['回巢'],['监测'],['触发','signal'],['允许采蜜','signal'],['收获']]);
  line('hounds','猎犬防区','shield','#567adb','猎犬丘附近设置诱导区。脉冲电塔负责麻痹，电磁炮塔负责攻击，另行考虑灭火。',
    [['dst:houndmound','猎犬来源'],[lure],['kei_pulse_tower'],['kei_em_turret'],['krr_rover','自动归箱'],['','3 种材料']],
    [['引导'],['进入防区'],['麻痹掩护','signal'],['拾取'],['入库']],['猎犬产物','dst:houndstooth','dst:redgem','dst:bluegem']);
  line('butterflies','蝴蝶生态园','sprout','#57a46f','白天为花圃照明，保留部分活体补种。黄油按原有掉落概率计算。',
    [['kei_sensor_light','环境照度'],[light],['dst:butterfly','蝴蝶'],[net],['krr_rover','自动归箱'],['','2 种材料']],
    [['控制光照','signal'],['吸引'],['捕捉'],['拾取'],['收集']],['花圃产物','dst:butterflywings','dst:butter']);
  return {schema:1,boards,ideas,changes:{},parameters:{},stars:[],active:'spiders'};
};

// Replace only the original sample. Keep user-defined sensors, their fields,
// board geometry, node overrides and edited connections intact.
window.upgradeStudioSensor = function(p) {
  const old='idea:sensor', id='kei_sensor_creature';
  const o=p.ideas.find(i=>i.id===old);
  if(!o || !window.KEI_DATA.items.some(i=>i.id===id) || p.changes[old] ||
     o.name!=='生物传感器'||o.icon!=='app/sensor.svg'||o.power!==10||o.tier!==2||o.stage!==1||
     o.summary!=='检测范围内的指定生物。数量达到阈值时，向相连设备发送启动信号。'||
     o.notes!=='只统计野生目标，排除玩家随从和已驯服生物。数量回落到复位阈值再关闭，避免频繁启停。'||
     JSON.stringify(o.extra)!==JSON.stringify({'检测半径':'5 块地皮','触发阈值':'≥ 10 只','复位阈值':'≤ 3 只'})||
     o.links?.join()!=='kei_sensor_cycle,kei_logic_wires_item,kei_combat_data_cd_spider'||
     o.tags?.join()!=='生物工业,自动化'||o.kind!=='信号自动化'||o.sub!=='生物工业'||
     o.symbol!=='scan-line'||Object.keys(o).some(k=>!['id','name','kind','sub','symbol','summary','extra','links','stage','notes','power','icon','tier','tags'].includes(k)))return p;
  const samples=makeStudioProject().boards;
  const previous={
    spiders:['检测蜘蛛','筛选蜘蛛，数量 ≥ 10 时开启电磁炮塔，≤ 3 时暂停。'],
    pigs:['筛选疯猪','本场只检测疯猪。','状态检测'],
    herd:['检查状态','','检测睡眠'],goats:['检查带电','','带电状态'],honey:['监测蜂群','']
  };
  for(const b of p.boards){
    const sample=samples.find(v=>v.id===b.id);
    for(const n of b.nodes.filter(v=>v.item===old)){
      n.item=id;
      const ref=sample?.nodes.find(v=>v.id===n.id&&v.item===id);
      if(!ref)continue;
      const [subtitle,notes,label]=previous[b.id];
      if(n.subtitle===subtitle)n.subtitle=ref.subtitle;
      if(n.notes===notes)n.notes=ref.notes;
      const e=b.edges.find(v=>v.to===n.id&&v.label===label&&v.type===(b.id==='goats'?'power':'flow'));
      const fresh=sample.edges.find(v=>v.id===e?.id&&v.from===e?.from&&v.to===n.id);
      if(fresh){e.label=fresh.label;e.type=fresh.type}
    }
  }
  p.ideas=p.ideas.filter(v=>v.id!==old);
  const swap=v=>v===old?id:v;
  p.stars=p.stars.map(swap);
  for(const v of [...p.ideas,...Object.values(p.changes)]){
    for(const key of ['links','pre','unlocks','products'])if(v[key])v[key]=v[key].map(swap);
    for(const part of [...v.recipe||[],...v.materials||[]])if(part.id===old)part.id=id;
    if(v.product===old)v.product=id;
    if(v.outcomes&&Object.hasOwn(v.outcomes,old)){v.outcomes[id]=v.outcomes[old];delete v.outcomes[old]}
  }
  return p;
};
