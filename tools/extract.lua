-- Lua 5.1. Launch with the current industrial repository as cwd.
-- Read definition modules only. No world, networking, save files, game startup or package search.
local E = {
    ipairs=ipairs, pairs=pairs, next=next, tostring=tostring, tonumber=tonumber,
    type=type, select=select, assert=assert, error=error, pcall=pcall,
    string=string, math=math, table=table, unpack=unpack, setmetatable=setmetatable,
    rawget=rawget, rawset=rawset, locale="zh", FRAMES=1/30, TILE_SCALE=4,
    FOODTYPE={}, TUNING={}, TECH={ NONE="NONE", LOST="LOST" }, BUILDMODE={ WALL="WALL", WATER="WATER" },
    CHARACTER_INGREDIENT={ KEI_EXPERIENCE="kei_experience" },
}
local noop=function() end
local function read(path)
    local f=assert(io.open(path, "rb"))
    local s=f:read("*a")
    f:close()
    return (s:gsub("^\239\187\191", ""))
end
local function run(path, s)
    s=s or read(path)
    assert(s:byte(1) ~= 27)
    local f=assert(loadstring(s,"@"..path))
    setfenv(f,E)
    return f()
end
local modules={
    ["kei/locale"]={ Pick=function(zh) return zh end, IsEnglish=function() return false end },
    ["kei/speech_kei"]={ DESCRIBE={},ACTIONFAIL={BUILD={},GIVE={}} },
    ["kei/messages"]={},["kei/protocols/containers"]={},["kei/client_sync"]={},
    ["kei/power/system"]={},["kei/power/oil_well"]={},["kei/power/tidal"]={},
    ["kei/stats/power"]={},["kei/stats/stability"]={},["kei/stats/integrity"]={},
}
local allowed={}
for _,id in ipairs({
    "protocols/combat","protocols/life","protocols/basic_attributes","protocols/slot_unlocks",
    "mini_alice","config","strings","crops/mutations","growth_recipes","recipes",
    "research/costs","research/defs","taskbook/defs","ore/catalog","ore/site",
}) do allowed["kei/"..id]=true end
function E.require(id)
    if not modules[id] then
        assert(allowed[id], "Unknown definition dependency: "..id)
        modules[id]=run("scripts/"..id..".lua") or true
    end
    return modules[id]
end
E.GLOBAL=E
E.math.clamp=function(v,a,b) return math.max(a,math.min(v,b)) end
local S={ UI={ CRAFTING_FILTERS={},CRAFTING={} }, NAMES={}, RECIPE_DESC={},
    ACTIONS={STARTCHANNELING={},USESPELLBOOK={},CLOSESPELLBOOK={}}, CHARACTERS={GENERIC={DESCRIBE={},ACTIONFAIL={GIVE={}}}} }
for _,id in ipairs({"NAMES","TITLES","DESCRIPTIONS","QUOTES","SURVIVABILITY"}) do S["CHARACTER_"..id]={} end
E.STRINGS=S
run("modinfo.lua")
local options={}
for _,o in ipairs(E.configuration_options) do options[o.name]=o.default end
function E.GetModConfigData(key) return options[key] end
E.require("kei/config")
E.require("kei/strings")
local recipes={}
function E.Ingredient(prefab,amount,atlas,_,image)
    return {id=prefab,amount=amount,image=image}
end
function E.AddRecipe2(id, ingredients, tech, config, filters)
    recipes[#recipes+1]={id=id,ingredients=ingredients,tech=tech,config=config,filters=filters}
end
E.AddCharacterRecipe=E.AddRecipe2
E.AddRecipeFilter=noop
E.GetInventoryItemAtlas=noop
E.RegisterInventoryItemAtlas=noop
E.require("kei/recipes")
-- Stop at the first live-world integration. Keep all recipes before that boundary.
local function head(path,mark,suffix)
    local s=read(path)
    local pos=assert(s:find(mark,1,true), "Definition boundary moved in "..path)
    return run(path,s:sub(1,pos-1).."\n"..(suffix or ""))
end
E.Asset=function() return {} end
E.Assets={}
E.deepcopy=function() return {widget={}} end
modules.containers={params={treasurechest={}}}
modules["krr/spec"]=run("scripts/krr/spec.lua")
head("scripts/krr/init.lua","local Modes =")
local shop=head("scripts/kei/integrations/wanderingtrader.lua","local function AddShopWare","return SHOP_ITEMS_BY_RECIPE")
local plants=run("scripts/kei/crops/projection_plants.lua")
local _,projections=debug.getupvalue(plants.Get,1)
local research=E.require("kei/research/defs")
local combat=E.require("kei/protocols/combat")
for _,row in ipairs(combat.COMBAT_PROTOCOL_LIST) do
    row.visual=combat.GetProtocolVisual(row.protocol)
end
local life=E.require("kei/protocols/life")
local task=E.require("kei/taskbook/defs")
local ore=E.require("kei/ore/catalog")
local _,samples=debug.getupvalue(ore.Get,1)
local result={
    version=E.version, author=E.author, title=E.name, description=E.description,
    options=E.configuration_options, names=S.NAMES, desc=S.RECIPE_DESC, actions=S.ACTIONS,
    examine=S.CHARACTERS.GENERIC.DESCRIBE, kei=S.CHARACTERS.KEI.DESCRIBE,
    bio=S.CHARACTER_BIOS.kei, character=S.CHARACTER_DESCRIPTIONS.kei,
    vital=S.KEI_VITAL_NAMES, mutations=S.KEI_CROP_MUTATIONS, tuning=E.TUNING,
    recipes=recipes, research=research.ORDERED_NODES, stations=research.STATIONS, gates=research.RECIPES,
    combat=combat.COMBAT_PROTOCOL_LIST, life=life.LIFE_PROTOCOL_LIST,
    basic=E.require("kei/protocols/basic_attributes").BASIC_ATTRIBUTE_PROTOCOL_LIST,
    ore=samples, shop=shop, projections=projections, rover=modules["krr/spec"], tasks=task.TASK_RARITIES, taskTargets=task.TASK_TARGETS,
}
local function quote(s)
    return '"'..tostring(s):gsub('[%z\1-\31\\"]',function(c) return string.format("\\u%04x",c:byte()) end)..'"'
end
local function json(x,depth)
    local t=type(x)
    if t=="string" then return quote(x) end
    if t=="boolean" then return tostring(x) end
    if t=="number" and math.abs(x)<math.huge then return tostring(x) end
    if t~="table" or depth>20 then return "null" end
    local keys,out={},{}
    local array=true
    for k,v in pairs(x) do
        if type(v)~="function" then
            keys[#keys+1]=k
            array=array and type(k)=="number" and k>=1 and k<=#x
        end
    end
    if array and #keys==#x and #x>0 then
        for i,v in ipairs(x) do out[i]=json(v,depth+1) end
        return "["..table.concat(out,",").."]"
    end
    table.sort(keys,function(a,b) return tostring(a)<tostring(b) end)
    for i,k in ipairs(keys) do out[i]=quote(k)..":"..json(x[k],depth+1) end
    return "{"..table.concat(out,",").."}"
end
io.write(json(result,0))

