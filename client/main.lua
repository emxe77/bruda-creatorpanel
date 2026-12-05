local EV = 'pruda_creator:'

local View = 'none'
local Applied, Tags = {}, {}
local Tasks, hubRunning = {}, false
local SavedOutfit

local PlayerPedId, GetEntityCoords = PlayerPedId, GetEntityCoords
local max, min = math.max, math.min

local function schedule(name, interval, fn)
    if not interval then Tasks[name] = nil return end
    if Tasks[name] then return end
    Tasks[name] = { interval = interval, fn = fn, at = 0 }
    if hubRunning then return end
    hubRunning = true
    CreateThread(function()
        while next(Tasks) do
            local now, sleep = GetGameTimer(), 1000
            for _, task in pairs(Tasks) do
                if now >= task.at then
                    task.at = now + task.interval
                    task.fn(now)
                end
                sleep = min(sleep, task.at - now)
            end
            Wait(max(sleep, 0))
        end
        hubRunning = false
    end)
end

local function nui(action, data) SendNUIMessage({ action = action, data = data }) end

local function setView(view)
    View = view
    SetNuiFocus(view ~= 'none', view ~= 'none')
end

local function controlledEntity()
    local ped = PlayerPedId()
    local veh = GetVehiclePedIsIn(ped, false)
    return veh ~= 0 and veh or ped
end

local function setInvincible(on)
    SetEntityInvincible(PlayerPedId(), on)
    SetPlayerInvincible(PlayerId(), on)
end

local function wear(ped, outfit)
    for _, c in ipairs(outfit.components or {}) do SetPedComponentVariation(ped, c[1], c[2], c[3], 0) end
    for _, p in ipairs(outfit.props or {}) do
        if p[2] < 0 then ClearPedProp(ped, p[1]) else SetPedPropIndex(ped, p[1], p[2], p[3], true) end
    end
end

local function setOutfit(on)
    local ped = PlayerPedId()
    if not on then
        if SavedOutfit then wear(ped, SavedOutfit) end
        SavedOutfit = nil
        return
    end
    local model = GetEntityModel(ped)
    local outfit = Config.AdutyOutfit[model == GetHashKey('mp_f_freemode_01') and 'female' or model == GetHashKey('mp_m_freemode_01') and 'male' or '']
    if not outfit then return end
    SavedOutfit = { components = {}, props = {} }
    for _, c in ipairs(outfit.components or {}) do
        table.insert(SavedOutfit.components, { c[1], GetPedDrawableVariation(ped, c[1]), GetPedTextureVariation(ped, c[1]) })
    end
    for _, p in ipairs(outfit.props or {}) do
        table.insert(SavedOutfit.props, { p[1], GetPedPropIndex(ped, p[1]), GetPedPropTextureIndex(ped, p[1]) })
    end
    wear(ped, outfit)
end

local function setAduty(on)
    schedule('aduty', on and 2000, function() setInvincible(true) end)
    if not on then setInvincible(false) end
    setOutfit(on)
end

local function removeTag(pid)
    RemoveMpGamerTag(Tags[pid].id)
    Tags[pid] = nil
end

local function nametagTick()
    local me, myPos, seen = PlayerId(), GetEntityCoords(PlayerPedId()), {}
    for _, pid in ipairs(GetActivePlayers()) do
        local ped = GetPlayerPed(pid)
        if pid ~= me and #(GetEntityCoords(ped) - myPos) <= Config.NametagDistance then
            local sid = GetPlayerServerId(pid)
            local state = Player(sid).state
            local job = state.creatorJob and state.creatorJob ~= '' and ('[%s]'):format(state.creatorJob) or ''
            local text = ('%s[%d] %s'):format(job, sid, state.creatorName or GetPlayerName(pid))
            local tag = Tags[pid]
            if tag and (tag.ped ~= ped or not IsMpGamerTagActive(tag.id)) then removeTag(pid) tag = nil end
            if not tag then
                tag = { id = CreateFakeMpGamerTag(ped, text, false, false, '', 0), ped = ped, text = text }
                SetMpGamerTagVisibility(tag.id, 0, true)
                SetMpGamerTagVisibility(tag.id, 2, true)
                SetMpGamerTagAlpha(tag.id, 2, 255)
                SetMpGamerTagHealthBarColour(tag.id, 129)
                Tags[pid] = tag
            elseif tag.text ~= text then
                SetMpGamerTagName(tag.id, text)
                tag.text = text
            end
            SetMpGamerTagColour(tag.id, 0, NetworkIsPlayerTalking(pid) and 12 or 0)
            seen[pid] = true
        end
    end
    for pid in pairs(Tags) do
        if not seen[pid] then removeTag(pid) end
    end
end

local function setNametags(on)
    schedule('nametags', on and 250, nametagTick)
    if not on then
        for pid in pairs(Tags) do removeTag(pid) end
    end
end

local Effects = {
    aduty = setAduty,
    noclip = function(on) Config.Noclip(on) end,
    nametags = setNametags,
    killfeed = function(on) Config.Killfeed(on) end,
    fightmode = function() end
}

local function applyToggles(toggles)
    for key, fn in pairs(Effects) do
        local on = toggles[key] == true
        if Applied[key] ~= on then
            Applied[key] = on
            fn(on)
        end
    end
    nui('toggles', toggles)
end

local function disableEffects()
    for key, fn in pairs(Effects) do
        if Applied[key] then fn(false) end
        Applied[key] = false
    end
end

RegisterCommand(Config.Command, function()
    if View == 'none' then TriggerServerEvent(EV .. 'requestMenu') end
end, false)
RegisterKeyMapping(Config.Command, 'Creator-Menü öffnen', 'keyboard', Config.Key)

RegisterNetEvent(EV .. 'menu', function(data)
    applyToggles(data.toggles)
    nui('menu:open', { toggles = data.toggles, streamers = data.streamers, perms = data.perms })
    setView('menu')
end)

RegisterNetEvent(EV .. 'snapshot', function(data)
    data.admin = data.admin == true
    data.filter = { kind = data.live and 'live' or 'all' }
    nui('panel:open', data)
    setView('panel')
end)

for event, action in pairs({
    delta = 'players:patch', remove = 'players:remove', players = 'players:set', fighting = 'factions:fighting',
    streamers = 'streamers', perms = 'perms', stats = 'stats', hud = 'hud:fight', adminError = 'admin:error'
}) do
    RegisterNetEvent(EV .. event, function(data) nui(action, data) end)
end

RegisterNetEvent(EV .. 'toggles', applyToggles)
RegisterNetEvent(EV .. 'adminList', function(list, saved) nui('admin:list', { list = list, saved = saved }) end)

RegisterNetEvent(EV .. 'teleport', function(coords)
    RequestCollisionAtCoord(coords.x, coords.y, coords.z)
    SetEntityCoords(controlledEntity(), coords.x, coords.y, coords.z + 1.0, false, false, false, false)
end)

RegisterNetEvent(EV .. 'revoked', function()
    disableEffects()
    nui('hud:fight', { visible = false })
    nui('close')
    setView('none')
end)

RegisterNetEvent(EV .. 'killMe', function()
    if Applied.aduty then Applied.aduty = false setAduty(false) end
    SetEntityHealth(PlayerPedId(), 0)
end)

RegisterNetEvent(EV .. 'announce', function(message) Config.Announce(message) end)

local Callbacks = {
    close = function()
        if View == 'panel' then TriggerServerEvent(EV .. 'close') end
        setView('none')
    end,
    toggle = function(d) TriggerServerEvent(EV .. 'toggle', d.key, d.value == true) end,
    teleport = function(d) TriggerServerEvent(EV .. 'teleport', d.id) end,
    killMe = function() TriggerServerEvent(EV .. 'killMe') end,
    refresh = function() TriggerServerEvent(EV .. 'refresh') end,
    openPanel = function(d) TriggerServerEvent(EV .. 'openPanel', d.live == true) end,
    announce = function(d) TriggerServerEvent(EV .. 'announce', d.message) end,
    adminList = function() TriggerServerEvent(EV .. 'adminList') end,
    adminRemove = function(d) TriggerServerEvent(EV .. 'adminRemove', d.identifier) end,
    adminSave = function(d)
        TriggerServerEvent(EV .. 'adminSave', {
            original = d.original, target = d.target, label = d.label, avatar = d.avatar,
            note = d.note, socials = d.socials, perms = d.perms
        })
    end
}

for name, fn in pairs(Callbacks) do
    RegisterNUICallback(name, function(data, cb)
        fn(data or {})
        cb(1)
    end)
end

AddEventHandler('onResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    setView('none')
    disableEffects()
end)

SetTimeout(500, function()
    local logo = Config.Logo
    if not logo or logo == '' then return end
    if not logo:find('^https?://') and not logo:find('^nui://') then logo = './' .. logo end
    nui('branding', { logo = logo })
end)
