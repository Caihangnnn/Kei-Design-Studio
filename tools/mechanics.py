"""Index player abilities and named interactions from the active mod."""
import re
from pathlib import PurePosixPath

# Links point to illustrated catalog cards. The registered labels, interaction
# identifiers, action flags, state names and source locations are read from Lua.
ACTION_GROUPS = [
    ('数据记录','kei_data_recorder','SUBMIT_CD STOP_RECORD HARVEST_RECORD PACKUP_RECORDER'),
    ('协议','kei_blank_cd','COPY_DATA_CD'),
    ('协议','kei_analysis_cd','ANALYZE_EQUIP'),
    ('巨兽协议','kei_combat_data_cd_mutatedwarg','MUTATEDWARG_FLAMETHROWER'),
    ('巨兽协议','kei_combat_data_cd_eyeofterror','EYEOFTERROR_DASH'),
    ('群系协议','kei_combat_data_cd_rook','ROOK_GUARD'),
    ('巨兽协议','kei_combat_data_cd_daywalker','DAYWALKER_AIM DAYWALKER_CANCEL_AIM DAYWALKER_LEAP'),
    ('角色','kei','DORMANT WAKE'),
    ('万象协议','kei_life_cd_map_teleport','MAP_TELEPORT'),
    ('无人机','kei_rotor_survey_controller','ROTOR_CONTROL ROTOR_BEAM RECHARGE_ROTOR'),
    ('无人机','kei_rotor_skill_pilot','ROTOR_PILOT'),
    ('无人机','kei_rotor_skill_teleport','ROTOR_RIFT_TRAVEL'),
    ('无人机','kei_rotor_surveyor','RECALL_ROTOR_DRONE'),
    ('角色','kei_battery','CHARGE'),
    ('发电','kei_portable_generator','PACKUP_GENERATOR REMOVE_GENERATOR_CORE'),
    ('角色','kei_repair_tool','REPAIR'),
    ('矿石重构','kei_ore_scanner','ORE_SCAN'),
    ('矿石重构','kei_ore_reconstructor','ORE_UPLOAD ORE_PAUSE ORE_RESUME'),
    ('星环传送','kei_star_orb','STAR_ORB'),
    ('星环传送','kei_star_gate','STAR_GATE'),
    ('自动化','kei_logic_wires_item','AUTOMATION_CONFIG'),
    ('自动化','kei_sensor_creature','CREATURE_SENSOR_OPEN'),
    ('自动化','kei_sensor_power','POWER_SENSOR_OPEN'),
    ('自动化','kei_sensor_cycle','CYCLE_SENSOR_OPEN'),
    ('自动化','kei_sensor_time','TIME_SENSOR_OPEN'),
    ('自动化','kei_sensor_temperature','TEMPERATURE_SENSOR_OPEN'),
    ('自动化','kei_smartbattery','BATTERY_OPEN'),
    ('自动化','kei_logic_filter','FILTER_OPEN'),
    ('自动化','kei_logic_buffer','BUFFER_OPEN'),
    ('充电','kei_electrobank_charger_small','CHARGER_INSERT CHARGER_HARVEST'),
    ('电网','kei_utilities_electric_item','POWER_PLACE_NODE POWER_CONNECT')
]
ACTIONS={'KEI_'+code:(group,owner) for group,owner,codes in ACTION_GROUPS for code in codes.split()}


def append_mechanics(add, by_id, src, tuning, image):
    growth = 'scripts/kei/growth/init.lua'
    config = 'scripts/kei/config.lua'
    if growth in src:
        for path in re.findall(r'^\s*modimport\("(scripts/kei/growth/\w+\.lua)"\)',src[growth],re.M):
            code=PurePosixPath(path).stem
            head=re.match(r'--\s*([^：\n]+)：([^\n]+)',src.get(path,''))
            if not head:continue
            name,desc=head.groups()
            keys=['KEI_'+code.upper()+'_'+suffix for suffix in ['EXPERIENCE_THRESHOLD','EXPERIENCE_STEP','MAX_RANGE']]
            extra={k:tuning[key] for k,key in zip(['累计经验要求','经验步长','最大范围'],keys) if key in tuning}
            add('growth:'+code,name,'角色与成长','累计经验能力',desc,
                aliases=[code]+[k for k in keys if k in tuning],icon=image('kei_exp','avatar_kei'),
                extra=extra,links=['kei_experience','kei'],src=[path,growth,config])
    active=[p for p in src if p.startswith('scripts/kei/actions/') or p in ('scripts/kei/hooks/automation.lua','scripts/kei/power/init.lua')]
    pattern=re.compile(r'(?:local\s+(\w+)\s*=\s*)?(?:AddAction|AddSensorAction|Bind)\(\s*"(KEI_\w+)"\s*,\s*L\("([^"]+)"\s*,\s*"([^"]+)"')
    pending=[]
    seen_codes=set()
    for path in sorted(active):
        text=src[path]
        for match in pattern.finditer(text):
            var,code,name,english=match.groups()
            if 'action:'+code in by_id or code in seen_codes:continue
            seen_codes.add(code)
            subject,owner=ACTIONS.get(code,('角色','kei'))
            card=by_id.get(owner,{})
            opts={'英文动作':english}
            if var:
                for key,label in [('priority','优先级'),('rmb','右键操作'),('mount_valid','骑行可用'),('distance','距离')]:
                    field=re.search(r'^\s*'+re.escape(var)+r'\.'+key+r'\s*=\s*(true|false|[0-9.]+)\s*(?:--.*)?$',text,re.M)
                    if field:opts[label]={'true':'是','false':'否'}.get(field[1],field[1])
            state=re.search(r'AddKeiActionHandler\(ACTIONS\.'+code+r',\s*"([^"]+)"',text)
            if state:opts['动作状态']=state[1]
            target=card.get('name',subject)
            pending.append((path,code,name,english,subject,owner,card,opts,state,target))
    counts={}
    for row in pending:
        counts[row[2]]=counts.get(row[2],0)+1
    for path,code,name,english,subject,owner,card,opts,state,target in pending:
        display_name=f'{name}（{target}）' if counts[name]>1 else name
        aliases=[code,english]+([name] if display_name!=name else [])
        add('action:'+code,display_name,'交互动作',subject,target+' · '+name+'。'+('使用动作状态 '+state[1]+'。' if state else ''),
            aliases=aliases,icon=card.get('icon') or image('avatar_kei'),extra=opts,links=[owner],
            src=[path,'scripts/kei/actions/component_actions.lua'])
