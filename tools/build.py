"""Rebuild the local, read-only industrial catalog from the sibling checkout.
Run from any directory. Only the studio's data/ and media/ are written.
"""
from __future__ import annotations
import collections, datetime, io, json, os, re, shutil, struct, subprocess, sys, zipfile
from pathlib import Path
from xml.etree import ElementTree as XML
from PIL import Image
from labels import parameter_label
from mechanics import append_mechanics
from drone_icons import drone_icons
from control_previews import render_control
from functools import lru_cache

HOME = Path(__file__).resolve().parents[1]
MOD = Path(os.environ.get('KEI_MOD_DIR') or HOME.parent / 'Tendou-Kei-Industrial-Revolution')
WIKI = Path(os.environ.get('KEI_WIKI_ASSETS') or HOME.parent / 'Tendou-Kei-Wiki' / 'assets')
GAME = Path(os.environ.get('KEI_DST_DATA') or r"E:\SteamLibrary\steamapps\common\Don't Starve Together\data")
REF = Path(os.environ.get('KEI_DST_REF') or r'E:\DST\Reference\scripts')
OUT = HOME / 'media'
DATA = HOME / 'data'
NO_WINDOW = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
def read(p):
    return Path(p).read_text('utf-8-sig',errors='replace')
def cmd(*args):
    return subprocess.check_output(args,cwd=MOD,creationflags=NO_WINDOW,timeout=40).decode('utf-8-sig').strip()
def write_js(path, variable, data):
    f = path.with_suffix('.new')
    try:
        f.write_text('window.'+variable+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False)+';\n',encoding='utf8')
        os.replace(f,path)
    finally:
        f.unlink(missing_ok=True)
def stem(value):
    return str(value or '').removesuffix('.tex').lower()
def unique(items):
    return list(dict.fromkeys(x for x in items if x))
def clean(d):
    return {k:v for k,v in d.items() if v is not None and v not in ('',[],{})}
def value(v):
    if type(v) is bool:return '是' if v else '否'
    if isinstance(v,dict):return ' · '.join(k+' '+value(x) for k,x in v.items())
    if isinstance(v,list):return '、'.join(map(value,v))
    return str(v) if v!=None else ''
def first(*items):
    return next((v for v in items if v), '')
def safe_id(s):
    return re.sub(r'[^A-Za-z0-9._-]+','_',s)[:160]
def tex(buf):
    if buf[:4]!=b'KTEX':raise ValueError('Not a KTEX texture')
    info = int.from_bytes(buf[4:8], 'little')
    typ, levels = (info>>4)&31, (info>>13)&31
    w,h=struct.unpack_from('<HH',buf,8)
    data=buf[8+levels*10:]
    if typ==4:
        img=Image.frombytes('RGBA',(w,h),data,'raw','RGBA',0,-1)
    elif typ in [0,1,2]:
        img=Image.frombytes('RGBA',(w,h),data,'bcn',typ+1).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    else:raise ValueError('Unsupported pixel format '+str(typ))
    # The GPU uses premultiplied alpha. PNG viewers expect straight alpha.
    return Image.frombytes('RGBa',img.size,img.tobytes()).convert('RGBA')
def sprite(atlas,el):
    lo,hi,bot,top=[float(el.get(k)) for k in ('u1','u2','v1','v2')]
    w,h=atlas.size
    return atlas.crop((round(w*lo),round(h*(1-top)),round(w*hi),round(h*(1-bot))))
def export(img,group,key,bound=256):
    name=f'{group}/{safe_id(key)}.png'
    path=OUT/name
    path.parent.mkdir(exist_ok=True,parents=True)
    if max(img.size)>bound:
        img=img.copy()
        img.thumbnail((bound,bound), Image.Resampling.LANCZOS)
    img.save(path,compress_level=5)
    return 'media/'+name
def get_assets():
    icons, previews, illustrations, textures = {}, {}, {}, {}
    for p in sorted(MOD.rglob('*.tex')):
        rel=p.relative_to(MOD).as_posix()
        if not rel.startswith(('images/','bigportraits/','modicon.')):continue
        atlas=tex(p.read_bytes())
        key=rel[:-4].replace('/','-')
        textures[rel]=export(atlas,'sheets',key,768)
        xml=p.with_suffix('.xml')
        if not xml.exists():continue
        for i,el in enumerate(XML.parse(xml).iter('Element')):
            label=stem(el.get('name'))
            if not label or not all(el.get(k) for k in ('u1','u2','v1','v2')):continue
            if not rel.startswith(('images/inventoryimages/','images/avatars/','bigportraits/','images/hud/kei_research_upgrades','modicon.')):continue
            icon=sprite(atlas,el)
            if min(icon.size)<1:continue
            if rel.startswith('bigportraits/'): label='portrait_'+label
            if label not in icons or p.stem=='kei_items_ir':
                icons[label]=export(icon,'icons',label,768 if label.startswith('portrait_') else 192)
    for name, sprite_image in drone_icons(MOD/'anim/drone_icons_kei.zip',tex).items():
        icons[name]=export(sprite_image,'icons',name)
    # Local author-provided renders are optional and never determine recipe data.
    archives = list((MOD/'anim').glob('*.zip'))
    if (MOD/'anim/kei_holo_lures.zip').exists():
        archives.extend([Path('kei_salt_lure.zip'),Path('kei_meat_lure.zip')])
    for z in sorted(archives):
        key=z.stem.lower()
        f=WIKI/'anims'/(key+'.webp')
        if z.stem in ('kei_sensor_creature','kei_sensor_power','kei_smart_breaker'):
            f=OUT/'renders'/f.name
            render_control(z,f,tex)
        if f.is_file():
            dst=OUT/'renders'/f.name
            dst.parent.mkdir(exist_ok=True,parents=True)
            if not dst.is_file() or dst.stat().st_size!=f.stat().st_size or dst.stat().st_mtime<f.stat().st_mtime:
                shutil.copy2(f,dst)
            img=Image.open(f).convert('RGBA')
            box=img.getbbox()
            if box:img=img.crop(box)
            illustrations[key]=export(img,'stills',key,320)
            previews[key]='media/renders/'+dst.name
    return icons,previews,illustrations,textures
def game_names():
    po=REF/'languages/chinese_s.po'
    if not po.exists():return {}
    data=read(po)
    return {k.lower():v for k,v in re.findall(r'msgctxt "STRINGS\.NAMES\.(\w+)"\nmsgid [^\n]*\nmsgstr "([^"\n]+)"',data)}
def make_fissure_icon():
    path=GAME/'anim/nightmare_crack_upper.zip'
    if not path.is_file():return None
    import collections
    with zipfile.ZipFile(path) as pack:
        atlas=tex(pack.read('atlas-0.tex'))
    sub=atlas.crop((198,111,355,152))
    sw,sh=sub.size;sp=sub.load()
    seen=[[False]*sw for _ in range(sh)]
    q=collections.deque([(sw//2,sh//2)]);seen[sh//2][sw//2]=True
    while q:
        cx,cy=q.popleft()
        for dy in range(-2,3):
            for dx in range(-2,3):
                nx,ny=cx+dx,cy+dy
                if 0<=nx<sw and 0<=ny<sh and not seen[ny][nx] and sp[nx,ny][3]>10:
                    seen[ny][nx]=True;q.append((nx,ny))
    clean_img=Image.new('RGBA',(sw,sh),(0,0,0,0));cp=clean_img.load()
    for y in range(sh):
        for x in range(sw):
            if seen[y][x]:cp[x,y]=sp[x,y]
    clean_img=clean_img.crop(clean_img.getbbox())
    gz=atlas.crop((0,15,118,82))
    counts=[sum(1 for x in range(gz.width) if gz.getpixel((x,y))[3]>10) for y in range(gz.height)]
    gap=min(range(45,gz.height-1),key=lambda y:counts[y])
    glow=gz.crop((0,0,gz.width,gap));gp=glow.load()
    for y in range(glow.height):
        for x in range(glow.width):
            r,g,b,a=gp[x,y]
            if a>0 and (r<120 or (r-g)<25):gp[x,y]=(0,0,0,0)
    glow=glow.crop(glow.getbbox())
    canvas=Image.new('RGBA',(192,192),(0,0,0,0))
    sc=176/clean_img.width;cw,ch=round(clean_img.width*sc),round(clean_img.height*sc)
    c_img=clean_img.resize((cw,ch),Image.Resampling.LANCZOS)
    ngw=166;ngh=round(glow.height*(ngw/glow.width))
    g_img=glow.resize((ngw,ngh),Image.Resampling.LANCZOS)
    r,g,b,a=g_img.split();g_img=Image.merge('RGBA',(r,g,b,a.point(lambda v:int(v*0.42))))
    canvas.alpha_composite(g_img,((192-ngw)//2,(192-ch)//2-ngh+24))
    canvas.alpha_composite(c_img,((192-cw)//2,(192-ch)//2+12))
    return export(canvas,'game','fissure',192)
def game_icons(wanted):
    result={}
    path=GAME/'databundles/images.zip'
    if not path.is_file():return result
    with zipfile.ZipFile(path) as pack:
        for atlasname in sorted(pack.namelist()):
            if not re.fullmatch('images/(?:inventoryimages|scrapbook_icons)[0-9]+[.]xml',atlasname):continue
            candidates=[(stem(x.get('name')),x) for x in XML.fromstring(pack.read(atlasname)).iter('Element') if stem(x.get('name')) in wanted]
            if not candidates:continue
            atlas=tex(pack.read(atlasname[:-3]+'tex'))
            for k,el in candidates:
                if k not in result or k in ('spider','spiderden','beefalo','pigman','lightninggoat','bee','hound','butterfly','mole','bunnyman','rabbit','werepig'):
                    result[k]=export(sprite(atlas,el),'game',k,192)
    return result
def anim_names(p):
    # Each DST animation has a 13-byte header after the name, then variable frame records.
    try:
        with zipfile.ZipFile(p) as z:
            if 'anim.bin' not in z.namelist():return []
            b=z.read('anim.bin')
        if b[:4]!=b'ANIM' or b[4]!=4:return []
        out=[];pos=24
        for i in range(struct.unpack_from('<I',b,20)[0]):
            n=struct.unpack_from('<I',b,pos)[0];pos+=4
            key=b[pos:pos+n].decode('utf8');pos+=n+9
            count=struct.unpack_from('<I',b,pos)[0];pos+=4
            out.append(key)
            for _ in range(count):
                pos+=20+4*struct.unpack_from('<I',b,pos+16)[0]
                pos+=4+40*struct.unpack_from('<I',b,pos)[0]
        return unique(out)
    except (ValueError,KeyError,zipfile.BadZipFile,struct.error):
        return []
def source_index(textures,previews):
    meta=[];source={}
    for f in sorted(MOD.rglob('*')):
        if f.is_symlink() or not f.is_file():continue
        rel=f.relative_to(MOD).as_posix()
        if rel.startswith('.') or rel=='dstpub.json' or '/.' in rel:continue
        ext=f.suffix[1:].lower() or 'txt'
        data={'file':rel,'size':f.stat().st_size,'ext':ext}
        if ext in ('lua','md','txt','xml','ps1'):
            text=read(f)
            source[rel]=text
            data['lines']=text.count('\n')+1
        if ext=='tex':
            data['image']=textures.get(rel)
            data['dims']=' × '.join(str(v) for v in struct.unpack_from('<HH',f.read_bytes(),8))
        if ext=='zip':
            data['clips']=anim_names(f)
            data['image']=previews.get(f.stem.lower())
        meta.append(clean(data))
    return meta,source


def ref(id):return 'dst:'+id
def research(id):return 'tech:'+id
def info(z):
    if isinstance(z,dict):return first(z.get('GENERIC'),*z.values())
    return z
def rate(d,sources):
    # Prefer device definitions to the human-readable recipe description.
    rates = {}
    constants={}
    for file,code in sources.items():
        if file.startswith('scripts/kei/power/'):
            for k,v in re.findall(r'(\w*WATTS|CHARGER_POWER|POWER)\s*=\s*(\d+)',code):
                constants[(Path(file).stem,k)]=int(v)
    aliases={'Star':'star_devices','Wind':'wind','Tide':'tidal','SkyField':'sky_field','Pulse':'pulse_tower','Power':'system'}
    for block in sources['scripts/prefabs/structures/kei_power.lua'].split('MakePowerDevice('):
        key=re.match(r'\s*"(kei_\w+)"',block)
        if not key:continue
        matches=re.search(r'power_(consumption|generation)\s*=\s*([\w.]+)',block)
        if not matches:continue
        name,amount=matches.groups()
        if amount.isdecimal():watts=int(amount)
        else:
            var,_,k=amount.partition('.')
            watts=constants.get((aliases.get(var),k))
            if amount=='Power.ELECTROBANK_CHARGER_POWER':watts=constants.get(('system','CHARGER_POWER'))
        if watts: rates[key[1]]= -watts if name=='generation' else watts
    for key in ['disc_press','battery_synth','meteor_cannon','em_turret','data_miner','meat_lure','salt_lure']:
        file='holo_lures' if key.endswith('lure') else key
        rates['kei_'+key]=constants.get((file,'WATTS'),constants.get((file,'POWER')))
    for k in ['kei_pig_crank','kei_bunny_treadle','kei_rabbit_wheel']:
        num=re.search(r'发电\s*(\d+)\s*W',d['desc'].get(k.upper(),''))
        if num:rates[k]=-int(num[1])
    for k,v in d['stations'].items():rates[k]=v['power']
    for key,path in [('kei_ore_reconstructor','scripts/kei/ore/catalog.lua'),('kei_plant_projector','scripts/kei/crops/projection_field.lua')]:
        n=re.search(r'(?:POWER|WATTS)\s*=\s*(\d+)',sources[path])
        if n:rates[key]=int(n[1])
    for k in ('kei_plant_projector','kei_genetic_analysis_station','kei_sun_lamp','kei_fanice','kei_space_heater'):
        m=re.search(r'(?:功率|耗电)\s*(\d+)',d['desc'].get(k.upper(),''))
        if m:rates[k]=int(m[1])
    rates['krr_depot']=d['rover']['CHARGE']
    return rates

def classify(id,rec):
    if id.startswith("kei_wanderingtradershop_"):return '物品与材料','流浪商人'
    if id.startswith('krr_'):return '工业设备','自动物流'
    if id.startswith('kei_rotor_'):return '无人机','技能' if '_skill_' in id else '强化' if '_upgrade_' in id else '控制'
    if id=='kei_smart_breaker':return '信号自动化','逻辑与线路'
    if id.startswith(('kei_sensor_','kei_logic_')):return '信号自动化', '传感器' if id.startswith('kei_sensor_') else '逻辑与线路'
    if id.startswith(('kei_utilities_','kei_power_')) and 'reduction' not in id:return '电力系统','输电'
    if id.startswith(('kei_generator_', 'kei_dev_generator','kei_pig_crank','kei_bunny_treadle','kei_rabbit_wheel','kei_solar_panel','kei_wind_turbine','kei_turbine_reef','kei_portable_generator')):return '电力系统','生物发电' if id in ('kei_pig_crank','kei_bunny_treadle','kei_rabbit_wheel') else '发电'
    if id in ('kei_smartbattery','kei_largebattery','kei_batterysm','kei_electrobank_charger_small','kei_electrobank_discharger_large'):return '电力系统','储能与充电'
    if id in ('kei_meat_lure','kei_salt_lure'):return '工业设备','生物诱导'
    if id in ('kei_em_turret','kei_pulse_tower','kei_meteor_cannon','kei_sky_field'):return '工业设备','防御'
    if id in ('kei_genetic_analysis_station','kei_plant_projector','kei_sun_lamp'):return '农业与基因','种植设备'
    if id in ('kei_research_center','kei_research_center2','kei_material_research_centre','kei_research_space'):return '工业设备','研究设施'
    if id in ('kei_ore_scanner','kei_ore_reconstructor','kei_oil_well'):return '工业设备','开采'
    if id in ('kei_data_recorder','kei_data_recorder_item'):return '工业设备','巨兽记录'
    if id in ('kei','kei_backupbody','kei_experience','kei_mini_alice','kei_task_book','kei_potential_activation','kei_basic_implant','kei_deep_implant') or id.endswith(('_unlock','_upgrade')):return '角色与成长','角色' if id=='kei' else '成长与手记'
    if id.endswith('_spell'):return '协议','万象施法'
    if id.startswith('kei_analysis_'):return '协议','装备解析'
    if rec and rec['config'].get('placer'):return '工业设备','制造与功能'
    return '物品与材料','协议礼盒' if id.endswith('_random') else '工具与耗材'
def related_files(id,src):
    key=id.removeprefix('kei_').removesuffix('_item')
    stem_map={'meat_lure':'holo_lures','salt_lure':'holo_lures','pig_crank':'bio_generators','bunny_treadle':'bio_generators',
         'wind_turbine':'wind','turbine_reef':'tidal','star_gate':'star_devices','star_forge':'star_devices',
         'generator_wood':'wood_visual','generator_petrol':'petrol_visual','solar_panel':'solar_visual','fanice':'fan_ice',
         'smartbattery':'storage_visual','largebattery':'storage_visual'}
    names=[key,stem_map.get(key,key)]
    sources=[f'scripts/{p}/{k}.lua' for k in names for p in ['kei/power']]+[f'scripts/prefabs/structures/kei_{k}.lua' for k in names]
    if id.startswith('krr_'):sources.extend(['scripts/krr/init.lua','scripts/krr/spec.lua','scripts/prefabs/krr_depot.lua','scripts/krr/cargo.lua','scripts/krr/work.lua'])
    if id=='kei':sources.extend(['scripts/prefabs/character/kei.lua','scripts/kei/config.lua','scripts/kei/speech_kei.lua'])
    if id.startswith('kei_rotor_'):sources+=['scripts/kei/drone/skills.lua','scripts/kei/drone/upgrades.lua']
    if 'wanderingtrader' in id:sources.append('scripts/kei/integrations/wanderingtrader.lua')
    if id=='kei_sensor_creature':
        sources+=['scripts/kei/power/creature_sensor.lua','scripts/screens/kei_creature_sensor_screen.lua']
    if id in ('kei_smart_breaker','kei_sensor_power'):
        sources+=['scripts/kei/power/system.lua','scripts/kei/power/automation.lua']
    if id=='kei_smart_breaker' or id.startswith(('kei_logic_','kei_sensor_')):sources+=['scripts/kei/power/signal.lua']
    if id.startswith('kei_ore_'):sources+=['scripts/kei/ore/catalog.lua']
    if id.startswith('kei_task_book'):sources+=['scripts/kei/taskbook/defs.lua','scripts/components/kei_taskbook.lua']
    if id.startswith('kei_mini_alice'):sources+=['scripts/kei/mini_alice.lua']
    if id.startswith('kei_analysis'):sources+=['scripts/kei/protocols/analysis/virtual_equipment.lua']
    if id=='kei_plant_projector':sources+=['scripts/kei/crops/projection_plants.lua']
    if id in src.get('scripts/prefabs/structures/kei_power.lua',''):sources+=['scripts/prefabs/structures/kei_power.lua']
    if id in src.get('scripts/prefabs/items/kei_items.lua',''):sources+=['scripts/prefabs/items/kei_items.lua']
    return unique([f for f in sources if f in src])

def build():
    assert MOD.is_dir() and Path(cmd('git','rev-parse','--show-toplevel')).resolve()==MOD.resolve()
    lua=os.environ.get('KEI_LUA') or shutil.which('lua') or r'D:\Application\lua\5.1\lua.exe'
    branch=cmd('git','branch','--show-current') or 'detached'
    revision=cmd('git','rev-parse','--short','HEAD')
    changes=cmd('git','status','--short')
    d=json.loads(cmd(lua,str(HOME/'tools/extract.lua')))
    icons,previews,stills,textures=get_assets()
    files,src=source_index(textures,previews)
    vanilla=game_names()
    rates=rate(d,src)
    names={k.lower():v for k,v in d['names'].items()}
    recipes={v['id']:v for v in d['recipes']}
    protocols={v['prefab']:(group,v) for group in ['combat','basic','life'] for v in d[group]}
    nodes={v['id']:v for v in d['research']}
    wanted=set('researchlab researchlab2 researchlab3 researchlab4 spiderden spider spider_warrior spidereggsack silk spidergland monstermeat pigman pigskin meat werepig pighouse poop beefalo beefalowool horn lightninggoat lightninggoathorn goatmilk bee honey stinger honeycomb beebox hound houndstooth redgem bluegem houndmound butterfly butterflywings butter rabbit bunnyman mole treasurechest seeds petals berries carrot twigs log cutgrass gestalt gestalt_guard gestalt_guard_evolved alterguardian_phase1_lunarrift_gestalt lunarthrall_plant_gestalt gestalt_cage antlion_sinkhole shadowrift_portal'.split())
    wanted.update(x['id'] for r in recipes.values() for x in r['ingredients'])
    wanted.update(x for r in nodes.values() for x in r.get('materials',{}))
    wanted.update(x['prefab'] for x in d['ore'].values())
    wanted.update(d['projections'])
    wanted.update(v for d0 in d['projections'].values() for v in d0['products'])
    wanted.update(first(j.get('source_prefab'),j.get('source'),j.get('source_protocol'),j.get('protocol')) for g,j in protocols.values() if g!='basic')
    for id in list(wanted):
        if id in names or not id or id.startswith('kei_'):wanted.remove(id)
    native=game_icons(wanted|{'rock_avocado_fruit_ripe'})
    fissure_icon=make_fissure_icon()
    if fissure_icon:native['fissure']=fissure_icon
    for alias, base in {'rock_avocado_fruit':'rock_avocado_fruit_ripe','rock_flintless_low':'rock_flintless',
                        'rock_flintless_med':'rock_flintless','rubble':'rocks'}.items():
        if alias in wanted and base in native:native.setdefault(alias,native[base])
    def label(k):return names.get(k) or vanilla.get(k) or k
    def image(*keys):
        for key in keys:
            if key and stem(key) in icons:return icons[stem(key)]
            if key and stem(key) in native:return native[stem(key)]
        return None
    cards=[]
    by_id={}
    def add(id,name,kind,sub,summary='',**kwargs):
        assert id and name and id not in by_id, id
        if 'src' in kwargs:
            kwargs['src']=unique([p for p in kwargs['src'] if p in src])
        if 'extra' in kwargs:
            kwargs['extra']={k:value(v) for k,v in clean(kwargs['extra']).items()}
        card=clean(dict(id=id,name=name,kind=kind,sub=sub,summary=summary,**kwargs))
        cards.append(card);by_id[id]=card
        return card
    def normalize(k):
        if k.endswith('_item') and k not in recipes and k[:-5] in names:return k[:-5]
        return k
    def link(k):return normalize(k) if k in names or k.startswith('kei_') else ref(k)
    def mat(key,num):return {'id':link(key),'name':label(key),'amount':num}
    for id in unique([*recipes,*protocols,*names]):
        if normalize(id)!=id:continue
        name=label(id)
        rec=recipes.get(id)
        cfg=rec['config'] if rec else {}
        shop=d['shop'].get(id)
        kind,sub=classify(id,rec)
        sources=related_files(id,src)
        desc=d['desc'].get(id.upper())
        examine=d['examine'].get(id.upper())
        speech=d['kei'].get(id.upper())
        summary=first(desc,info(examine),info(speech))
        prefab=cfg.get('product') or id
        icon=cfg.get('image')
        extra={};links=[];aliases=[];parts=[]
        if rec:
            if not shop and id!='krr_depot':sources.append('scripts/kei/recipes.lua')
            for part in rec['ingredients']:
                amount=part.get('kei_experience_cost',part['amount'])
                if 'kei_growth_recipe' in part:amount='当前经验上限'
                elif 'kei_wanderingtrader_recipe' in part:amount=str(shop['experience'])+' 起'
                parts.append(mat(part['id'],amount))
            if cfg.get('numtogive',1)!=1: extra['每次制作']=cfg['numtogive']
            if cfg.get('build_mode'):extra['放置方式']={'WALL':'墙体网格','WATER':'水面'}.get(cfg['build_mode'],cfg['build_mode'])
            if prefab!=id:links.append(prefab)
            if shop:
                name='兑换 · '+shop['display_name']
                extra.update({'每轮库存':shop['stock'],'基础经验':shop['experience']})
        if id=='kei':
            summary=d['character'].replace('*','')
            icon='avatar_kei'
            extra.update({b['title']:b['desc'] for b in d['bio']})
        if id=='krr_depot' or id=='krr_rover':
            links.append('krr_depot' if id=='krr_rover' else 'krr_rover')
            spec=d['rover']
            extra.update({'范围':str(spec['RADIUS']/4).removesuffix('.0')+' 块地皮','货位':spec['BAYS'],'电池容量':spec['CAPACITY'],'充电功率':str(spec['CHARGE'])+' W'})
            if id=='krr_rover':summary='响应拾遗充电站的工作设置，收集散落物资、归箱、采矿、伐木和种树。'
        if id in ('kei_sensor_creature','kei_sensor_power','kei_smart_breaker'):
            rates[id]=0
            links.append('kei_logic_wires_item')
            if id=='kei_sensor_creature':
                summary='放置后自动统计附近的活体，无需电线。接信号线即可控制设备。'
                extra.update({'接口':'仅信号输出','检测对象':'全部生物 / 仅玩家 / 非玩家生物 / 仅野生生物',
                    '指定物种':'输入物种 ID 或从附近选择，留空不限','检测半径':'默认 2 格地皮，可设 1～10 格',
                    '触发数量':'默认 ≥ 1，范围 1～999','复位数量':'默认 ≤ 0，须低于触发数量',
                    '信号保持':'数量在两阈值之间时保持上一次信号'})
            elif id=='kei_sensor_power':
                extra.update({'接口':'电线 + 信号输出','负载阈值':'默认 500 W，可设 0～20000 W',
                    '输出规则':'线路负载高于阈值发绿，否则发红'})
            else:
                extra.update({'接口':'电线 + 信号输入','通断规则':'红信号断开，绿信号或未接信号线时接通'})
        if id=='kei_em_turret':extra.update({'待机功率':'50 W','蓄能时间':'2 ~ 10 秒','搜索半径':'5 块地皮'})
        if id=='kei_backupbody':
            sources=['scripts/kei/growth/backup_body.lua','scripts/prefabs/character/kei.lua','scripts/kei/config.lua',*sources]
            for k,label0 in [('TOTAL_EXPERIENCE','累计经验要求'),('REVIVE_EXPERIENCE','复活消耗经验'),('LIFETIME','持续时间（秒）')]:
                extra[label0]=d['tuning'].get('KEI_BACKUP_BODY_'+k)
            links.extend(['kei','kei_experience'])
        if id=='kei_experience':
            sources=['scripts/components/kei_experience.lua','scripts/kei/config.lua','scripts/kei/growth/init.lua',*sources]
            summary='用作扩展协议槽、兑换物品等操作的经验值。可在手记与角色 HUD 查看。'
            extra.update({'基础上限':d['tuning'].get('KEI_EXPERIENCE_BASE_MAX'),'每日获得':d['tuning'].get('KEI_EXPERIENCE_DAILY_GAIN')})
            links.extend(['kei_task_book','kei_experience_pack'])
        if id=='kei_task_book':extra.update({'可查看':'状态、任务、数据、研究'})
        if id in protocols:
            group,pro=protocols[id]
            kind='协议'
            sub={'life':'万象协议','basic':'基础属性'}.get(group) or ('群系协议' if pro.get('category')=='biome' else {'basic':'初级巨兽','advanced':'高级巨兽','special':'特殊巨兽'}.get(pro.get('tier'),'战斗协议'))
            name=pro['display_name']
            aliases.extend([label(id),pro['protocol']])
            summary=pro['description']
            key=pro['protocol']
            source=first(pro.get('source_prefab'),pro.get('source'),pro.get('source_protocol'),key if group=='combat' else None)
            if source:
                extra['来源标识']=source
                if source in vanilla or source in native:
                    extra['关联生物或地点']=label(source);links.append(ref(source))
            if group=='combat':
                icon=pro['visual']['image']
                sources=[f"scripts/kei/protocols/combat/effects/{pro['category']}/{pro.get('effect_file') or key}.lua",'scripts/kei/protocols/combat.lua',*sources]
                if (parent:=pro.get('source_protocol')):links.append('kei_combat_data_cd_'+parent)
            elif group=='life':
                icon=id;sources=[f'scripts/kei/protocols/life/effects/{key}.lua','scripts/kei/protocols/life.lua',*sources]
                extra['可叠加']=pro.get('stackable')
                if pro.get('spell_recipe'):links.append(pro['spell_recipe'])
            else:
                icon='kei_blank_cd';sources=['scripts/kei/protocols/basic_attributes.lua',*sources]
                extra.update({'属性':pro.get('attribute'),'范围下限':pro.get('range_min'),'范围上限':pro.get('range_max')})
        if id.startswith("kei_rotor_skill_pending_"):
            name='预留技能 '+id.rsplit('_',1)[1];sub='预留'
        if id.endswith('_spell') and not name.endswith('· 施法'):
            aliases.append(name);name=name+' · 施法'
        if id in ('kei_logic_wire_segment','kei_power_wire_segment','kei_power_conduct_wire_segment','kei_power_hiwatt_wire_segment'):
            aliases.append(name);name=name+'（线路）'
        if id=='kei_rotor_surveyor':links.append('kei_rotor_survey_controller')
        if id=='kei_data_recorder_item':links.append('kei_data_recorder')
        if id=='kei_data_recorder':links.append('kei_data_recorder_item')
        if id+'_item' in names and normalize(id+'_item')==id:aliases.append(id+'_item')
        defaults={'kei_experience':'kei_exp','kei_experience_pack':'kei_exp','kei_rotor_survey_controller':'kei_drone_zap_remote_close','kei_backupbody':'avatar_ghost_kei','kei_data_recorder':'kei_data_recorder_item','kei_analysis_cd':'kei_analysis_cd','kei_mini_alice':'kei_mini_alice_closed'}
        if id.startswith(('kei_power_','kei_logic_wire_')) and id.endswith(('_node','_segment')):
            icon=next((v for k,v in [('logic','kei_logic_wires'),('conduct','kei_utilities_electric_conduct'),
                ('hiwatt','kei_utilities_electric_conduct_hiwatt')] if k in id),'kei_utilities_electric')
        if id.startswith('kei_rotor_skill_'):icon='drone_icon_'+id.removeprefix('kei_rotor_skill_')
        if id.startswith('kei_rotor_upgrade_'):icon='drone_icon_'+id.removeprefix('kei_rotor_')
        fallback='kei_drone_zap_remote_open' if kind=='无人机' else None
        sources.append('scripts/kei/strings.lua')
        vis=first(id if id in stills else '',id.removesuffix('_item') if id.removesuffix('_item') in stills else '',stem(icon) if stem(icon) in stills else '')
        gate=(d['gates'].get(id) or d['gates'].get(id+'_item') or {}).get('id')
        if gate in nodes:links.append(research(gate))
        if rec and rec['tech']=='LOST' and not shop:extra['配方类型']='特殊解锁'
        if id in d['stations']:extra['研究站等级']=d['stations'][id]['tier']
        if examine and info(examine)!=summary:extra['通用检查']=info(examine)
        if speech and info(speech)!=summary:extra['凯伊检查']=info(speech)
        add(id,name,kind,sub,summary,icon=image(icon,id,id.removesuffix('_item'),defaults.get(id),fallback),
            still=stills.get(vis),anim=previews.get(vis),extra=extra,power=rates.get(id),
            recipe=parts,give=cfg.get('numtogive'),product=prefab if prefab!=id else None,
            tier=nodes[gate]['tier'] if gate in nodes else None,aliases=unique(aliases),links=links,src=sources,
            flavor=clean({'通用':examine if isinstance(examine,dict) else None,'凯伊':speech if isinstance(speech,dict) else None}))


    # Expand registered technology stages separately from buildable items.
    for id,node in nodes.items():
        original=normalize(node['prefab'])
        card=by_id.get(original,{})
        name=node.get('name') or label(node['prefab'])
        if '@' in id:name+=' · '+['','I','II','III','IV'][node['tier']]
        sources=['scripts/kei/research/defs.lua','scripts/kei/research/costs.lua']
        extra={'研究用时':str(node['duration'])+' 秒','扫描要求':node.get('scans'),'磁盘替代':(str(node['disk_cost'])+' 张') if node.get('disk_cost') else None,
               '阶段上限':node.get('cap'),'研究次数':node.get('count'),'初始解锁':node.get('bootstrap')}
        unlock=unique([original]+[normalize(i) for i in node.get('merged_recipes',[])]+[normalize(k) for k,v in d['gates'].items() if v.get('id')==id])
        req=unique(list(node.get('requirements',[]))+list(node.get('prerequisites',[])))
        pre=[research(k) for k in req if k in nodes]
        unlock=[key for key in unlock if key in by_id]
        for k in unlock:by_id[k].setdefault('links',[]).append(research(id))
        add(research(id),name,'科技研究','第'+str(node['tier'])+'阶',node.get('description') or card.get('summary') or '在手记的研究页查看此项科技。',
          icon=image(node.get('image'),original) or card.get('icon'),still=card.get('still'),anim=card.get('anim'),
          extra=extra,tier=node['tier'],pre=pre,unlocks=unlock,aliases=[id,node['prefab']],
          materials=[mat(k,v) for k,v in node.get('materials',{}).items()],src=sources)
    # Device skins are generated by Design(), independent of their older kit aliases.
    skin_path='scripts/kei/skins/floorlamp.lua'
    for key,suf,name,desc in re.findall(r'Design\("(\w+)",\s*"(\w+)",\s*L\("([^"]+)".*?L\("([^"]+)"',src[skin_path]):
        k=key+'_'+suf
        add('skin:'+k,name,'外观','建筑外观',desc,extra={'对应设备':label(key)},aliases=[k,key+'_item_'+suf],
            links=[key],icon=image(k,key+'_item_'+suf,key),still=stills.get(k),anim=previews.get(k),src=[skin_path,f'scripts/kei/skins/{suf}.lua'])
    for f,s in src.items():
        if f.startswith('scripts/prefabs/character/skins/'):
            k=Path(f).stem
            name=re.search(r'STRINGS.SKIN_NAMES\.\w+\s*=\s*(?:L\()?"([^"]+)"',s)
            add('skin:'+k,name[1] if name else '凯伊 · 默认外观' if k=='kei_none' else k,'外观','角色外观',
                '角色外观 · '+k,icon=image('avatar_kei'),aliases=[k],links=['kei'],src=[f])
    effect=['成熟后采收，植株回到第一生长阶段。','成熟时自动掉落收获物。','成熟前的生长阶段用时减半。','每次生长检查时减去一点累计压力。','允许在黑暗中推进生长阶段。','非巨型作物收获时额外获得一个普通果实。','不消耗或转化养分，也不产生养分压力。']
    for i,k in enumerate('bloom autoharvest leafy fertile vigorous specialized wild'.split()):
        name=d['mutations']['NAMES'].get(k)
        if not name:continue
        add('trait:'+k,name,'农业与基因','作物变异',effect[i],icon=image('kei_genetic_analysis_station'),aliases=[k],
            extra={'位值':2**i,'基础变异率':d['tuning']['KEI_CROP_MUTATION_CHANCES'][k],'基础遗传率':d['tuning']['KEI_CROP_MUTATION_INHERIT_CHANCE']},
            links=['kei_genetic_analysis_station'],src=['scripts/kei/crops/mutations.lua','scripts/kei/crops/README.md'])
    def disambiguate_variant(base_name, raw_id):
        # Provide clear Chinese suffixes for vanilla/ore/plant variants sharing the same display name.
        explicit = {
            'dug_sapling_moon': '月岛',
            'dug_berrybush2': '变体',
            'rock1': '巨石 1',
            'rock2': '巨石 2',
            'rock_flintless': '无燧石',
            'rock_flintless_low': '无燧石 · 低',
            'rock_flintless_med': '无燧石 · 中',
            'rock_moon': '月岩',
            'stalagmite_tall': '高',
        }
        prefab, _, variant = raw_id.partition(':')
        if prefab in explicit and not variant:
            return f'{base_name}（{explicit[prefab]}）'
        parts=[]
        for token, zh in [
            ('short','矮'), ('med','中'), ('tall','高'), ('old','老'),
            ('normal','标准'), ('low','低'),
        ]:
            if re.search(r'(?:^|_)'+token+r'(?:_|$)', prefab):
                parts.append(zh)
        m_num = re.search(r'_(\d+)$', prefab)
        if m_num:parts.append(m_num.group(1))
        if variant:parts.append(variant)
        return f"{base_name}（{' '.join(parts)}）" if parts else f'{base_name}（{raw_id}）'
    plant_names = {k: label(k) for k in d['projections']}
    plant_counts = collections.Counter(plant_names.values())
    for k,v in d['projections'].items():
        desc='、'.join(label(p)+' × '+str(n) for p,n in v['products'].items())
        base_name=plant_names[k]
        display_name=disambiguate_variant(base_name,k) if plant_counts[base_name]>1 else base_name
        add('plant:'+k,display_name,'农业与基因','植株投影','投影采收可得'+desc+'。',icon=image(k,*v['products']),
            aliases=unique([k,base_name if display_name!=base_name else None]),
            extra={'每次产出':desc},links=['kei_plant_projector',ref(k)]+[ref(p) for p in v['products']],src=['scripts/kei/crops/projection_plants.lua'])
    ore_counts = collections.Counter(row['name'] for row in d['ore'].values())
    for k,row in d['ore'].items():
        base_name=row['name']
        display_name=disambiguate_variant(base_name,k) if ore_counts[base_name]>1 else base_name
        add('ore:'+k,display_name,'矿物样本','矿石重构','使用矿石扫描仪采样，交给矿石重构器。',
          aliases=unique([row['prefab'],k,base_name if display_name!=base_name else None]),
          icon=image(row['prefab'],'kei_ore_scanner_loaded','kei_ore_scanner'),
          extra={'原型':row['prefab'],'动画':row.get('anim'),'构建包':row.get('build'),'宝石':row.get('gem')},links=['kei_ore_scanner','kei_ore_reconstructor',ref(row['prefab'])],src=['scripts/kei/ore/catalog.lua'])
    targets_by_rank = collections.defaultdict(list)
    for target_id, info_row in sorted((d.get('taskTargets') or {}).items()):
        targets_by_rank[info_row.get('rarity',1)].append((target_id, info_row.get('name') or label(target_id)))
    for rank,t in enumerate(d['tasks'],1):
        rank_targets=targets_by_rank.get(rank,[])
        extra={'有效期':str(t['lifetime_days'])+' 天','最低数量':t['min_count'],'最高数量':t['max_count'],'并行上限':t['active_limit']}
        links=['kei_task_book']
        if rank_targets:
            extra['内置目标']='、'.join(nm for _,nm in rank_targets)
            links.extend(ref(tid) for tid,_ in rank_targets)
        add('task:'+str(rank),['普通任务','进阶任务','高阶任务'][rank-1],'角色与成长','手记任务','按任务等级配置有效天数、数量区间和同时生效的上限。',icon=image('kei_task_book'),
            extra=extra,links=links,src=['scripts/kei/taskbook/defs.lua','scripts/components/kei_taskbook.lua'])
    for item in d['options']:
        id=item['name'];options=item.get('options',[])
        current=next((r['description'] for r in options if r.get('data')==item.get('default')),value(item.get('default')))
        add('option:'+id,item.get('label') or id,'模组设置','世界配置',item.get('hover',''),extra={'默认':current,'选项':'、'.join(v['description'] for v in options)},src=['modinfo.lua','scripts/kei/config.lua'])
    for row in d['combat']:
        if row.get('tier')!='basic':continue
        target=row.get('source_protocol') or row['protocol'].removesuffix('_basic')
        prefix={'alterguardian_phase3':'alterguardian','stalker_atrium':'stalker'}.get(target,target)
        paths=[f'scripts/prefabs/bosses/kei_recorder_{prefix}.lua',f'scripts/kei/recorder/bosses/recorder_{prefix}.lua','scripts/prefabs/structures/kei_data_recorder.lua']
        parent='kei_combat_data_cd_'+target
        add('recorder:'+target,row['display_name'].removesuffix('初级')+' · 记录挑战','巨兽记录','记录仪','通过数据记录仪与初级协议发起挑战，关联相应的高级协议。',icon=by_id[row['prefab']].get('icon'),links=['kei_data_recorder',row['prefab'],parent],src=paths)
    append_mechanics(add,by_id,src,d['tuning'],image)
    vanilla_aliases = {
        'gestalt': ['月灵'],
        'gestalt_guard': ['大月灵', '月灵'],
        'gestalt_guard_evolved': ['敌意月灵', '月灵'],
        'alterguardian_phase1_lunarrift_gestalt': ['纯粹月灵', '月灵'],
        'lunarthrall_plant_gestalt': ['入侵型月灵', '亮茄虚影', '月灵'],
        'gestalt_cage': ['幻灵捕获器', '月灵捕获器'],
        'antlion_sinkhole': ['陷坑', '蚁狮陷坑', '天坑'],
        'shadowrift_portal': ['裂隙'],
    }
    vanilla_ids = [id for id in sorted(wanted) if id in native or id in vanilla]
    vanilla_counts = collections.Counter(label(id) for id in vanilla_ids)
    for id in vanilla_ids:
        base_name=label(id)
        display_name='暗影裂隙' if id=='shadowrift_portal' else disambiguate_variant(base_name,id) if vanilla_counts[base_name]>1 else base_name
        add(ref(id),display_name,'原版参照','原版素材',aliases=unique([id,base_name if display_name!=base_name else None,*vanilla_aliases.get(id,[])]),icon=native.get(id))
    if 'fissure' in native:
        add(ref('fissure'),'梦魇裂缝','原版参照','原版素材',aliases=['fissure','fissure_lower','梦魇裂隙','地下梦魇裂缝'],icon=native['fissure'],links=['kei_oil_well'])
    for card in cards:
        id=card['id']
        related=unique(card.get('links',[]))
        card['links']=[k for k in related if k in by_id and k!=id]
        if not card['links']:card.pop('links')
    tuning=[]
    setting_names={o['name']:o.get('label') for o in d['options'] if o.get('name')}
    cfg=src['scripts/kei/config.lua'].splitlines()
    for k,v in d['tuning'].items():
        if not k.startswith('KEI_'):continue
        line=next((i for i,s in enumerate(cfg,1) if 'TUNING.'+k+' ' in s),None)
        remark=cfg[line-1].partition('--')[2].strip() if line else ''
        tuning.append(clean(dict(id=k,name=parameter_label(k,remark,setting_names),value=value(v),
            type='bool' if type(v) is bool else 'number' if type(v) in (float,int) else 'text',line=line)))
    stats=collections.Counter(c['kind'] for c in cards)
    assert all(x in by_id for x in recipes)
    assert all(p in by_id or normalize(p) in by_id for p in names)
    assert len(nodes)==len(d['research'])
    meta=dict(version=d['version'],branch=branch,revision=revision,dirty=bool(changes),title=d['title'],author=d['author'],
        generated=datetime.datetime.now().isoformat(timespec='seconds'),counts=stats,recipes=len(recipes),shop=len(d['shop']),
        protocols=len(protocols),tech=len(nodes),names=len(names),parameters=len(tuning),files=len(files))
    payload={'meta':meta,'items':cards,'files':files,'params':tuning,'icons':{**icons,**native},'preview':previews}
    DATA.mkdir(exist_ok=True)
    # Portable PNG export works when double-clicking index.html (no file:// fetch required).
    import base64
    embeds={}
    for p in [*icons.values(),*native.values(),*stills.values(),'app/sensor.svg']:
        path=HOME/p
        if path.exists():
            mime='image/svg+xml' if p.endswith('.svg') else 'image/png'
            if p in embeds:continue
            raw=path.read_bytes()
            if mime=='image/png':
                img=Image.open(io.BytesIO(raw))
                if max(img.size)>192:
                    img.thumbnail((192,192),Image.Resampling.LANCZOS)
                    small=io.BytesIO()
                    img.save(small,format='PNG',compress_level=6)
                    raw=small.getvalue()
            embeds[p]='data:'+mime+';base64,'+base64.b64encode(raw).decode('ascii')
    write_js(DATA/'embeds.js','KEI_EMBEDS',embeds)
    write_js(DATA/'sources.js','KEI_SOURCES',src)
    write_js(DATA/'catalog.js','KEI_DATA',payload)
    print(json.dumps(meta,ensure_ascii=False,indent=2))
if __name__=='__main__':
    build()

