"""Offline catalog and UI integration checks using an isolated project directory."""
import sys,threading,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
sys.dont_write_bytecode=True
import serve
def storage(run):
    serve.WORK=run
    serve.FILE=run/'design.json'
    serve.BACKUPS=run/'backups'
    serve.LAST_COPY=-301
    server=serve.ThreadingHTTPServer(('127.0.0.1',0),serve.Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return server

def test(url,browser,local=False):
    page=browser.new_page(viewport={"width":1440,"height":900},accept_downloads=True)
    page.set_default_timeout(5000)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(url)
    page.wait_for_selector('.node')
    def settled():
        page.locator('#saving:not(.busy):not(.bad)').filter(has_text='本地已保存').wait_for(state='visible')
        assert page.evaluate('!changed&&!saving&&!blocked')
    def click(css):
        page.locator(css).first.click()
    def act(name):click('[data-do="'+name+'"]')
    def fill(css,value):page.locator(css).first.fill(value)
    def ev(js):return page.evaluate(js)
    def dragto(a,b):
        x=page.locator(a).first.bounding_box()
        y=page.locator(b).first.bounding_box()
        page.mouse.move(x['x']+x['width']/2,x['y']+x['height']/2)
        page.mouse.down()
        page.mouse.move(y['x']+y['width']/2,y['y']+y['height']/2,steps=10)
        page.mouse.up()
    if local:
        assert ev('!remote && validate(project).boards.length>=1')
        assert ev('project.boards.every(b=>b.nodes.every(n=>base(n.item)))')
        assert ev("project.ideas.every(o=>['links','pre','unlocks','products'].every(f=>(o[f]||[]).every(base)))")
        assert ev('collection.items.every(x=>!!cardHTML(x)&&!!itemMain(x)&&!!itemSource(x))')
        assert ev('allItems().every(o=>Object.hasOwn(GLYPHS,iconName(o)))')
        if ev("originals.has('kei_sensor_creature')"):
            assert ev("node().item==='kei_sensor_creature' && item(node().item).power===0")
            assert ev("document.querySelector('#details [data-bind=energy]').selectedOptions[0].textContent==='不耗电'")
            assert ev("stats({nodes:[node()]}).input===0 && stats({nodes:[node()]}).mats.length===3")
            assert ev("project.boards.every(b=>b.edges.every(e=>e.type!=='power'||!b.nodes.some(n=>n.item==='kei_sensor_creature'&&[e.from,e.to].includes(n.id))))")
            assert ev("['kei_sensor_creature','kei_sensor_power','kei_smart_breaker'].every(id=>item(id).anim&&item('tech:kei_sensors').unlocks.includes(id))")
        initial=ev('JSON.stringify(project)')
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_timeout(130)
        assert ev("ui.vertical && ui.zoom>.6")
        assert ev("JSON.stringify(project)")==initial
        page.set_viewport_size({'width':1440,'height':900})
        page.wait_for_timeout(130)
        assert ev('!ui.vertical')
        click('#nodes .node:last-child')
        click('#details [data-do=associate][data-field=products]')
        fill('#pickerQ','肉')
        click('#picker-list [data-id="dst:meat"]')
        fill('#details .outcome[data-item="dst:meat"]','2 份 / 50%')
        assert ev("item(node().item).outcomes['dst:meat']")=='2 份 / 50%'
        click('[data-do=nav][data-id=catalog]')
        click('.lib-card[data-id=kei_generator_wood]')
        fill('[data-bind=name]','修改发电机')
        assert ev('edited(currentId())')
        click('.lib-card[data-id=kei_pig_crank]')
        assert ev('currentId()')=='kei_pig_crank'
        click('.lib-card[data-id=kei_generator_wood]')
        act('restore-item')
        click("#modal-form [type=submit]")
        assert not ev("edited('kei_generator_wood')")
        click('[data-do=nav][data-id=tech]')
        click('[data-do=item][data-id="tech:kei_em_turret"]')
        click('[data-do=associate][data-field=pre]')
        fill('#pickerQ','收集光束')
        click('#picker-list .pick-item')
        assert ev('item(currentId()).pre.length>1')
        act('make-plan')
        assert ev('stats().research.length>0&&!stats().mats.length&&stats().input===0')
        assert ev('board().edges.length===board().nodes.length-1')
        act('undo')
        act('redo')
        assert ev('stats().research.length>0')
        print('Catalog, portrait projection, materials, research and history OK.')
        act('new-board')
        fill('#modal input[name=name]','构思验证')
        click('#modal-form [type=submit]')
        assert ev('board().name')=='构思验证'
        act('add')
        fill('#pickerQ','育种箱')
        act('new-here')
        fill('[name=summary]','培育活动')
        click('#modal-form [type=submit]')
        act('prop')
        fill('[data-kv=k]','目标')
        fill('[data-kv=v]','鸡仔')
        act('material')
        fill('#pickerQ','金块')
        click('#picker-list [data-id="dst:goldnugget"]')
        fill('[data-mat=amount]','6')
        assert ev("item(node().item).extra['目标']==='鸡仔'&&stats().mats[0].amount===6")
        act('add')
        fill('#pickerQ','电磁炮塔')
        click('#picker-list [data-id="kei_em_turret"]')
        dragto('#nodes .node:first-child .port.right','#nodes .node:nth-child(2)')
        fill('[data-bind=label]','开关信号')
        click('[data-do=flow][data-id=signal]')
        act('reverse')
        assert ev("board().edges.length===1&&edge().from===board().nodes[1].id&&edge().type==='signal'")
        click('#nodes .node:nth-child(2)')
        click('[data-do=tab][data-id=instance]')
        fill('[data-bind=qty]','3')
        assert ev("stats().input===item('kei_em_turret').power*3")
        snap = ev("JSON.stringify(project)")
        page.reload()
        page.wait_for_selector('.node')
        assert ev("JSON.stringify(project)")==snap
        click('[data-do=nav][data-id=ideas]')
        fill('#ideaQ','育种箱')
        page.locator('.idea-card').first.drag_to(page.locator('.lane').nth(2))
        assert ev('project.ideas[0].stage')==2
        click('[data-do=nav][data-id=params]')
        page.locator('[data-param][type=number]').first.fill('38')
        click('#paramOnly')
        assert page.locator('.param-row').count()==1
        act('source')
        assert ev('ui.file')=='scripts/kei/config.lua' and ev('ui.line')>0
        page.keyboard.press('Control+k')
        fill('#globalQ','鼹鼠')
        click('#global-list [data-id="kei_combat_data_cd_mole"]')
        assert ev('currentId()')=='kei_combat_data_cd_mole'
        click('#details [data-do=tab][data-id=source]')
        assert '月光' in page.locator('#details').inner_text()
        print('New ideas, properties, links, stats, kanban, settings and search OK.')
        for action,suffix in [('png','.png'),('svg','.svg'),('markdown','.md'),('backup','.json')]:
            act('export-menu')
            with page.expect_download() as dl:act(action)
            assert dl.value.suggested_filename.endswith(suffix)
            raw=dl.value.path().read_bytes()
            assert len(raw)>150
            if action=='png':
                from PIL import Image
                with Image.open(dl.value.path()) as pic:pic.verify()
            if action=='svg':
                from xml.etree import ElementTree
                assert 'svg' in ElementTree.fromstring(raw).tag
            if action=='markdown':assert '开关信号' in raw.decode('utf8')
        page.locator('#openProject').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{}'})
        page.locator('#notices').get_by_text('无法载入',exact=False).wait_for()
        assert ev('validate(project).schema')==1
        page.locator('#openProject').set_input_files({'name':'ok.json','mimeType':'application/json','buffer':initial.encode('utf8')})
        with page.expect_download():click('#modal-form [type=submit]')
        assert ev('JSON.stringify(project)')==initial
        assert not errors,errors
        print('All export formats, invalid input handling, and JSON restore OK.')
        page.close()
        return
    settled()
    assert ev('remote') and serve.FILE.is_file()
    old=json.loads(serve.FILE.read_bytes())
    assert old['active']==ev('project.active')
    count=len(old['boards'])
    act("new-board")
    fill("#modal input[name=name]","本地存档检查")
    click("#modal-form [type=submit]")
    settled()
    assert ev("board().name")=="本地存档检查"
    assert len(serve.state()['boards'])==count+1
    assert list(serve.BACKUPS.glob("*.json"))
    page.reload()
    page.wait_for_selector('#emptyBoard')
    assert ev("board().name")=="本地存档检查"
    act('project')
    act('backups')
    act('load-revision')
    with page.expect_download() as dl:click("#modal-form [type=submit]")
    assert dl.value.suggested_filename.endswith(".json")
    draft=json.loads(dl.value.path().read_bytes())["project"]
    settled()
    assert len(serve.state()['boards'])==count
    print('Disk OK, reloaded, restored and backed up.')
    act('undo')
    settled()
    assert serve.state()==draft
    assert ev('validate(project).schema')==1
    other=browser.new_page()
    other.set_default_timeout(5000)
    other.goto(url)
    other.wait_for_selector('#emptyBoard')
    act('memo')
    fill('[data-bind=name]','这个版本保留')
    settled()
    other.locator('[data-do=memo]').first.click()
    other.wait_for_selector('#saving.bad')
    assert other.evaluate('blocked')
    assert serve.state()['ideas'][-1]['name']=='这个版本保留'
    other.close()
    print('Concurrent save OK.')
    assert not errors,errors
    page.close()

def snapshot(path):
    raw = (ROOT/'data'/path).read_text(encoding='utf8')
    return json.loads(raw.split('=',1)[1].strip().removesuffix(';'))

def check_data():
    from PIL import Image
    catalog = snapshot('catalog.js')
    sources = snapshot('sources.js')
    embeds = snapshot('embeds.js')
    files = {x['file']:x for x in catalog['files']}
    records = {v['id']:v for v in catalog['items']}
    assert len(records)==len(catalog['items'])==sum(catalog['meta']['counts'].values())
    assert len(files)==catalog['meta']['files']
    assert len(catalog['params'])==catalog['meta']['parameters']
    assert 'dstpub.json' not in files
    assert all(f in sources for f, row in files.items() if row['ext'] in ('lua','xml','md'))
    assert all(v['value'] is not None for v in catalog['params'])
    assert all(x['id'] in sources['scripts/kei/config.lua'] for x in catalog['params'] if x.get('line'))
    assert sum(x.startswith('tech:') for x in records)==catalog['meta']['tech']
    paths = set(catalog['icons'].values())
    paths.update(v['image'] for v in files.values() if 'image' in v)
    assert 'app/sensor.svg' in embeds
    seen_names=set()
    for name,r in records.items():
        key=(r['kind'],r['name'])
        assert key not in seen_names,('duplicate name',key,name)
        seen_names.add(key)
        for field in ['links','pre','unlocks']:
            assert all(x in records for x in r.get(field,[])),(name,field)
        assert all(x in files for x in r.get('src',[])),(name,'source')
        for field in ['materials','recipe']:
            for mat in r.get(field,[]):
                assert mat['id'] in records,(name,mat)
        for key in ('icon','still','anim'):
            if key in r:
                paths.add(r[key])
                if key!='anim':assert r[key] in embeds,(name,key)
    disk_media={p.relative_to(ROOT).as_posix() for p in (ROOT/'media').rglob('*') if p.is_file()}
    assert disk_media==paths,('orphan media',sorted(disk_media-paths)[:10])
    import re
    glyphs=set(json.loads((ROOT/'app/icons.js').read_text(encoding='utf8').split('=',1)[1].strip().removesuffix(';')))
    icon_refs=set()
    for p in (ROOT/'app').glob('*.js'):
        if p.name=='icons.js':continue
        t=p.read_text(encoding='utf8')
        icon_refs.update(re.findall(r"ico\('([a-z0-9-]+)'",t))
        icon_refs.update(re.findall(r"(?:iconBtn|button|menuLine)\('[^']+','([a-z0-9-]+)'",t))
        if p.name=='seed.js':
            icon_refs.update(re.findall(r"draft\('[^']+','[^']+','[^']+','([a-z0-9-]+)'",t))
    missing_icons=sorted(icon_refs-glyphs)
    assert not missing_icons,('missing icons',missing_icons)
    for rel in paths:
        path = (ROOT/rel).resolve()
        assert path.is_relative_to(ROOT/'media') and path.is_file(),rel
        with Image.open(path) as pic:
            assert min(pic.size)>0
            pic.verify()
    print(f'Indexed {len(records)} entries and {len(files)} files. {len(paths)} previews verified.')

if __name__=="__main__":
    check_data()
    with tempfile.TemporaryDirectory(prefix="kei-studio-check-") as tmp,sync_playwright() as pw:
        server=storage(Path(tmp))
        browser=pw.chromium.launch(headless=True)
        try:
            test(f'http://127.0.0.1:{server.server_port}/',browser)
            test((ROOT/'index.html').as_uri(),browser,local=True)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()

