"""Human-readable labels for settings without an inline Chinese comment.
The value, source line, and identifier always come from the checkout.
"""
LABELS = {
    'BEEQUEEN_PRESTIGE_MODE': '蜂王威望模式',
    'BASIC_ATTRIBUTE_MAX_DAMAGE_REDUCTION': '基础属性协议的减伤上限',
    'BASIC_ATTRIBUTE_MAX_POWER_DRAIN_REDUCTION': '基础属性协议的能耗减免上限',
    'COMBAT_PROTOCOL_MAX_DAMAGE_REDUCTION': '战斗协议的减伤上限',
    'CROP_MUTATION_CHANCES': '各类作物性状的基础变异概率',
    'CROP_MUTATION_FAMILY_BONUS': '同族作物的变异概率加成',
    'CROP_MUTATION_INHERIT_CHANCE': '作物变异性状的遗传概率',
    'EXPERIENCE_BASE_MAX': '基础经验上限',
    'EXPERIENCE_COMBAT_HEALTH_RATIO': '战斗经验与生命值的换算比例',
    'EXPERIENCE_COMBAT_RADIUS': '判定战斗经验的半径',
    'EXPERIENCE_COST_PER_SLOT': '每次扩展协议槽消耗的经验',
    'EXPERIENCE_DAILY_GAIN': '每日获得的经验',
    'EXPERIENCE_FULL_ABSORB': '经验满时的减伤比例',
    'EXPERIENCE_FULL_DAMAGE_MULT': '经验满时的伤害倍率',
    'EXPERIENCE_MAX_PER_EXTRA_SLOT': '每个额外协议槽增加的经验上限',
    'EXPERIENCE_PACK_AMOUNT': '经验包提供的经验',
    'GENETIC_ANALYSIS_DURATION': '基因分析用时（秒）',
    'LIFE_DURABILITY_RESTORE_PERIOD': '万象协议的耐久恢复间隔',
    'LIFE_DURABILITY_RESTORE_PER_STACK': '每层万象协议的耐久恢复量',
    'LIFE_GROWTH_ACCELERATION_PERIOD': '生长加速的作用间隔',
    'LIFE_GROWTH_ACCELERATION_PER_STACK': '每层协议的生长加速量',
    'LIFE_GROWTH_ACCELERATION_RADIUS': '生长加速的作用半径',
    'MAX_INTEGRITY': '机体完整度上限（生命）',
    'MAX_POWER': '电量上限（能量）',
    'MAX_STABILITY': '数据稳定性上限（心神）',
    'MUTATEDWARG_FLAMETHROWER_AIM_UPDATE_PERIOD': '变异座狼喷火瞄准的刷新间隔',
    'MUTATEDWARG_FLAMETHROWER_COOLDOWN': '变异座狼喷火冷却时间',
    'MUTATEDWARG_FLAMETHROWER_DAMAGE': '变异座狼喷火伤害',
    'MUTATEDWARG_FLAMETHROWER_DURATION': '变异座狼喷火持续时间',
    'MUTATEDWARG_FLAMETHROWER_RANGE': '变异座狼喷火距离',
    'MUTATEDWARG_FLAMETHROWER_STABILITY_COST': '变异座狼喷火消耗的稳定性',
    'MUTATEDWARG_FLAMETHROWER_TICK': '变异座狼喷火的伤害间隔',
    'POTENTIAL_ABSORB': '潜能状态的减伤比例',
    'POTENTIAL_DAMAGE_MULT': '潜能状态的伤害倍率',
    'POTENTIAL_DURATION': '潜能持续时间',
    'PROTOCOL_STAT_BONUS': '协议提供的属性加成',
    'TASK_EXPERIENCE_REWARD_BY_RARITY': '不同稀有度任务的经验奖励',
    'VIRTUAL_STAFF_ATTACK_COOLDOWN': '虚拟法杖的攻击冷却时间',
}

for key, label in {
    'BASE_DAMAGE_BONUS':'基础伤害加成', 'FIXED_DAMAGE_BONUS':'固定伤害加成',
    'FIXED_DAMAGE_REDUCTION':'固定减伤', 'FIXED_HEALTH_LOSS_REDUCTION':'固定生命损耗减免',
    'INTEGRITY_MAX':'完整度上限加成', 'PERCENT_DAMAGE_BONUS':'伤害比例加成',
    'PERCENT_DAMAGE_REDUCTION':'比例减伤', 'PERCENT_SPEED_BONUS':'速度比例加成',
    'POWER_DRAIN_REDUCTION':'能耗减免', 'POWER_MAX':'电量上限加成', 'STABILITY_MAX':'稳定性上限加成',
}.items():
    for suffix, bound in [('MIN','下限'), ('MAX','上限')]:
        LABELS[f'BASIC_ATTRIBUTE_{key}_{suffix}'] = f'基础属性 · {label}的{bound}'

for key, label in {'GATHER':'采集','WORK':'劳作','CRAFT':'制作','EAT':'进食','PLANT':'种植',
                   'SLEEP':'睡眠','CAPTURE':'捕捉','BLUEPRINT':'学习蓝图'}.items():
    LABELS[f'EXPERIENCE_{key}_AMOUNT'] = '每次'+label+'获得的经验'
    for suffix in ['DAILY_CAP','CAP_PER_SURVIVAL_DAY']:
        LABELS[f'EXPERIENCE_{key}_'+suffix] = label+'经验每日上限'

for key, label in {
    'BATTERY_POWER_MULT_PER_LEVEL':'每级电池容量倍率', 'BEAM_DRAIN_RATE':'光束基础耗电速率',
    'BEAM_DRAIN_RATE_T1':'一阶光束耗电速率', 'BEAM_DRAIN_RATE_T2':'二阶光束耗电速率',
    'BEAM_DRAIN_RATE_T3':'三阶光束耗电速率', 'BEAM_RADIUS':'光束作用半径',
    'BEAM_UPDATE_PERIOD':'光束刷新间隔', 'CONFINEMENT_ANIM_MULT':'禁锢光束动画速度倍率',
    'CONFINEMENT_SPEED_MULT':'禁锢光束移动速度倍率', 'CONTROLLER_DRAIN_RATE':'控制器耗电速率',
    'CONTROLLER_MAX_POWER':'控制器电量上限', 'CONTROLLER_REGEN_RATE':'控制器充电速率',
    'FOLLOW_DRAIN_RATE':'跟随耗电速率', 'FRIENDLY_CLEAR_PERIOD':'隐匿光束清除仇恨的间隔',
    'FRIENDLY_RETALIATION_WINDOW':'隐匿光束反击判定时长', 'HEAL_AMOUNT':'治愈光束恢复量',
    'MOBILITY_SPEED_MULT_PER_LEVEL':'每级动力的速度倍率', 'NATURE_GROW_REMAINING_TIME':'自然光束作用后的剩余生长时间',
    'PILOT_INPUT_TIMEOUT':'驾驶控制超时', 'RESURRECTION_DELAY':'苏生光束复活延迟',
    'RESURRECTION_POWER_COST':'苏生光束复活耗电量', 'SIGNAL_RANGE_MAX':'最大信号范围',
    'STRENGTHEN_DAMAGE_MULT':'强化光束伤害倍率', 'STRENGTHEN_SHIELD_COOLDOWN':'强化光束护盾冷却时间',
    'SURVEY_DURATION':'调查光束持续时间', 'SURVEY_PROTOCOL_COOLDOWN':'调查协议冷却时间',
    'SURVEY_RETURN_DISTANCE':'调查返航距离', 'SURVEY_TRACK_RADIUS':'调查追踪半径',
    'TARGET_LOCK_DRAIN_RATE':'锁定目标耗电速率', 'TARGET_LOCK_RANGE':'锁定目标范围',
}.items():
    LABELS['ROTOR_'+key] = '无人机 · '+label


def parameter_label(key, remark, settings):
    short = key.removeprefix('KEI_')
    return remark or settings.get(key) or LABELS.get(short) or short.replace('_',' ').title()
