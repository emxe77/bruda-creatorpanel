local RESOURCE = GetCurrentResourceName()
local EV = 'pruda_creator:'

local COOLDOWNS = { teleport = 500, announce = 10000, refresh = 2000, toggle = 250, admin = 300 }
local PERMS = { 'aduty', 'noclip', 'killfeed', 'fightmode', 'nametags', 'teleport', 'announce', 'killme' }
local SOCIALS = {
    twitch = { label = 'Twitch', hosts = { 'twitch%.tv/' } },
    youtube = { label = 'YouTube', hosts = { 'youtube%.com/', 'youtu%.be/' } },
    tiktok = { label = 'TikTok', hosts = { 'tiktok%.com/' } },
    instagram = { label = 'Instagram', hosts = { 'instagram%.com/' } },
    kick = { label = 'Kick', hosts = { 'kick%.com/' } },
    x = { label = 'X', hosts = { 'x%.com/', 'twitter%.com/' } }
}
local COLUMNS = {
    { 'name', 'VARCHAR(64)' }, { 'label', 'VARCHAR(64)' }, { 'twitch', 'VARCHAR(32)' },
    { 'avatar', 'VARCHAR(255)' }, { 'custom_avatar', 'VARCHAR(255)' }, { 'socials', 'TEXT' },
    { 'perms', 'TEXT' }, { 'note', 'VARCHAR(255)' }, { 'added_by', 'VARCHAR(64)' }
}

local Jobs, Players, Creators, Allowed, Cooldowns = {}, {}, {}, {}, {}
local Subscribers, HudViewers = {}, {}
local Fights, FightOrder, FightingLabels = {}, {}, {}
local Pending, PendingRemove = {}, {}
local Stats = { online = 0, alive = 0 }
local Twitch = { token = nil, expires = 0, pending = false, primed = false, announced = {} }
local Tasks, hubRunning = {}, false

local GetPlayerPed, GetEntityHealth, GetEntityMaxHealth, DoesEntityExist = GetPlayerPed, GetEntityHealth, GetEntityMaxHealth, DoesEntityExist
local floor, max, min = math.floor, math.max, math.min
local updateFights, stopFight

local function log(msg, ...) print(('[%s] ' .. msg):format(RESOURCE, ...)) end
local function emit(name, target, ...) TriggerClientEvent(EV .. name, target, ...) end
local function emitAll(set, name, ...) for src in pairs(set) do TriggerClientEvent(EV .. name, src, ...) end end

local function count(t)
    local n = 0
    for _ in pairs(t) do n = n + 1 end
    return n
end

local function trim(value, len)
    if type(value) ~= 'string' then return nil end
    value = value:gsub('%c', ''):match('^%s*(.-)%s*$')
    return value ~= '' and value:sub(1, len) or nil
end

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

local function cooldown(src, key)
    local list = Cooldowns[src] or {}
    Cooldowns[src] = list
    local now = GetGameTimer()
    if (list[key] or 0) > now then return true end
    list[key] = now + COOLDOWNS[key]
end

local function identifierOf(src) return GetPlayerIdentifierByType(src, 'license') end

local function allowedOf(src)
    local id = identifierOf(src)
    return id and Allowed[id]
end

local function isAdmin(src)
    if src == 0 then return true end
    local xPlayer = ESX.GetPlayerFromId(src)
    return xPlayer ~= nil and SvConfig.AdminGroups[xPlayer.getGroup()] == true
end

local function isCreator(src)
    return Creators[src] ~= nil or allowedOf(src) ~= nil or isAdmin(src)
end

local function permsFor(entry)
    local out, perms = {}, entry and entry.perms
    for _, key in ipairs(PERMS) do out[key] = type(perms) ~= 'table' or perms[key] ~= false end
    return out
end

local function permsOf(src) return permsFor(not isAdmin(src) and allowedOf(src) or nil) end
local function can(src, perm) return permsOf(src)[perm] end

local function creator(src)
    if not Creators[src] and isCreator(src) then
        Creators[src] = { toggles = { aduty = false, noclip = false, killfeed = false, fightmode = false, nametags = false } }
    end
    return Creators[src]
end

local function jobOf(name, label)
    local job = Jobs[name] or { members = {} }
    job.label = label or job.label or name
    job.hidden = SvConfig.HiddenJobs[name] == true
    job.blacklisted = SvConfig.BlacklistedJobs[name] == true
    Jobs[name] = job
    return job
end

local function loadJobs()
    local jobs = ESX.GetJobs()
    if not jobs or not next(jobs) then
        jobs = {}
        for _, row in ipairs(MySQL.query.await('SELECT name, label FROM jobs') or {}) do jobs[row.name] = row end
    end
    for name, job in pairs(jobs) do jobOf(name, job.label) end
end

local function streamerOf(src)
    local e = allowedOf(src)
    return e and { avatar = e.customAvatar or e.avatar, twitch = e.twitch, label = e.label } or nil
end

local function readHealth(src)
    local ped = GetPlayerPed(src)
    if ped == 0 or not DoesEntityExist(ped) then return nil end
    local health, maxHealth = GetEntityHealth(ped), GetEntityMaxHealth(ped)
    if maxHealth <= 100 then maxHealth = 200 end
    local dead = health <= 100 or Player(src).state.isDead == true
    return dead and 0 or max(0, min(100, floor((health - 100) / (maxHealth - 100) * 100 + 0.5))), dead
end

local function row(p)
    return { id = p.id, name = p.name, faction = p.faction, hp = p.hp, dead = p.dead, live = p.live }
end

local function setField(p, field, value)
    if p[field] == value then return false end
    p[field] = value
    Pending[p.id] = Pending[p.id] or { id = p.id }
    Pending[p.id][field] = value
    return true
end

local function flush()
    if not next(Pending) and not next(PendingRemove) then return end
    if next(Subscribers) then
        local patches, removed = {}, {}
        for _, patch in pairs(Pending) do patches[#patches + 1] = patch end
        for id in pairs(PendingRemove) do removed[#removed + 1] = id end
        for src in pairs(Subscribers) do
            if #patches > 0 then emit('delta', src, patches) end
            if #removed > 0 then emit('remove', src, removed) end
        end
    end
    Pending, PendingRemove = {}, {}
    updateFights()
end

local function forgetPlayer(src)
    local p = Players[src]
    if not p then return end
    if Jobs[p.job] then Jobs[p.job].members[src] = nil end
    Players[src], Pending[src], PendingRemove[src] = nil, nil, true
end

local function setPlayer(src, xPlayer)
    src = tonumber(src)
    if not xPlayer then return end
    local jobName = xPlayer.job and xPlayer.job.name or 'unemployed'
    local job = jobOf(jobName)
    local p = Players[src]
    if p and p.job ~= jobName and Jobs[p.job] then Jobs[p.job].members[src] = nil end
    if job.blacklisted then return forgetPlayer(src) end

    job.members[src] = true
    local name = GetPlayerName(src) or ('ID ' .. src)
    local jobLabel = xPlayer.job.label or job.label
    local faction = job.hidden and '' or jobLabel
    local state = Player(src).state

    if p then
        setField(p, 'faction', faction)
        if setField(p, 'name', name) then state:set('creatorName', name, true) end
    else
        local hp, dead = readHealth(src)
        p = { id = src, name = name, faction = faction, hp = hp or 100, dead = dead or false, live = false }
        Players[src], Pending[src], PendingRemove[src] = p, row(p), nil
        state:set('creatorName', name, true)
    end
    if p.jobLabel ~= jobLabel then state:set('creatorJob', jobLabel, true) end
    p.job, p.jobLabel, p.streamer = jobName, jobLabel, streamerOf(src)
end

local function healthTick()
    local online, alive = 0, 0
    for _, s in ipairs(GetPlayers()) do
        local src = tonumber(s)
        local p, hp, dead = Players[src], readHealth(src)
        if p and hp then
            setField(p, 'hp', hp)
            setField(p, 'dead', dead)
        end
        if p then dead = p.dead end
        online = online + 1
        if (p or hp) and not dead then alive = alive + 1 end
    end
    flush()
    if online ~= Stats.online or alive ~= Stats.alive then
        Stats.online, Stats.alive = online, alive
        emitAll(Subscribers, 'stats', Stats)
    end
end

local function aliveCount(jobName)
    local n, job = 0, Jobs[jobName]
    for src in pairs(job and job.members or {}) do
        if Players[src] and not Players[src].dead then n = n + 1 end
    end
    return n
end

local function fightFor(src)
    local job = Players[src] and Players[src].job
    for i = #FightOrder, 1, -1 do
        local f = Fights[FightOrder[i]]
        if f.jobA == job or f.jobB == job then return f end
    end
end

local function sendHud(src)
    local f = fightFor(src)
    emit('hud', src, f and {
        visible = true,
        teamA = f.labelA,
        teamB = f.labelB,
        scoreA = f.scoreA,
        scoreB = f.scoreB,
        time = f.endsAt and max(0, f.endsAt - os.time()) or nil
    } or { visible = false })
end

local function fightTick()
    local now = os.time()
    for id, f in pairs(Fights) do
        if f.endsAt and now >= f.endsAt then stopFight(id, 'time') elseif f.endsAt then f.dirty = true end
    end
    updateFights()
end

local function refreshTasks()
    local timed = false
    for _, f in pairs(Fights) do timed = timed or f.endsAt ~= nil end
    schedule('health', (next(Subscribers) or next(Fights)) and 1000, healthTick)
    schedule('fight', timed and 1000, fightTick)
end

local function dropPlayer(src)
    src = tonumber(src)
    forgetPlayer(src)
    Subscribers[src], HudViewers[src], Creators[src], Cooldowns[src] = nil, nil, nil, nil
    flush()
    refreshTasks()
end

updateFights = function()
    local finished, changed = {}, false
    for id, f in pairs(Fights) do
        f.aliveA, f.aliveB = aliveCount(f.jobA), aliveCount(f.jobB)
        if not f.external and (f.scoreA ~= f.aliveA or f.scoreB ~= f.aliveB) then
            f.scoreA, f.scoreB, f.dirty = f.aliveA, f.aliveB, true
        end
        if f.aliveA > 0 and f.aliveB > 0 then f.armed = true elseif f.armed then finished[#finished + 1] = id end
        changed = changed or f.dirty
    end
    for _, id in ipairs(finished) do stopFight(id, 'wipe') end
    if not changed then return end
    for src in pairs(HudViewers) do
        local f = fightFor(src)
        if f and f.dirty then sendHud(src) end
    end
    for _, f in pairs(Fights) do f.dirty = false end
end

local function fightsChanged()
    local list, seen = {}, {}
    for _, f in pairs(Fights) do
        for _, label in ipairs({ f.labelA, f.labelB }) do
            if not seen[label] then seen[label], list[#list + 1] = true, label end
        end
    end
    FightingLabels = list
    emitAll(Subscribers, 'fighting', list)
    for src in pairs(HudViewers) do sendHud(src) end
    refreshTasks()
end

local function unorder(id)
    for i = #FightOrder, 1, -1 do
        if FightOrder[i] == id then table.remove(FightOrder, i) end
    end
end

local function fightInfo(f)
    return {
        id = f.id, jobA = f.jobA, jobB = f.jobB, labelA = f.labelA, labelB = f.labelB,
        scoreA = f.scoreA, scoreB = f.scoreB, aliveA = f.aliveA or 0, aliveB = f.aliveB or 0,
        startedAt = f.startedAt, endsAt = f.endsAt
    }
end

local function resolveJob(value)
    if type(value) ~= 'string' or value == '' then return nil end
    if Jobs[value] then return value end
    local lower = value:lower()
    for name, job in pairs(Jobs) do
        if name:lower() == lower or job.label:lower() == lower then return name end
    end
    return value
end

local function startFight(jobA, jobB, minutes)
    jobA, jobB, minutes = resolveJob(jobA), resolveJob(jobB), tonumber(minutes)
    if not jobA or not jobB or jobA == jobB then return nil end
    local id, a, b = jobA .. ':' .. jobB, aliveCount(jobA), aliveCount(jobB)
    local f = {
        id = id, jobA = jobA, jobB = jobB, labelA = jobOf(jobA).label, labelB = jobOf(jobB).label,
        scoreA = a, scoreB = b, aliveA = a, aliveB = b, armed = a > 0 and b > 0,
        startedAt = os.time(), endsAt = minutes and minutes > 0 and os.time() + floor(minutes * 60) or nil
    }
    Fights[id] = f
    unorder(id)
    FightOrder[#FightOrder + 1] = id
    fightsChanged()
    TriggerEvent(EV .. 'fightStarted', fightInfo(f))
    return id
end

stopFight = function(id, reason)
    local f = Fights[id or FightOrder[#FightOrder]]
    if not f then return false end
    f.aliveA, f.aliveB = aliveCount(f.jobA), aliveCount(f.jobB)
    local winner
    if reason == 'wipe' or reason == 'time' then
        local a, b = f.aliveA, f.aliveB
        if f.external then a, b = f.scoreA, f.scoreB end
        winner = a > b and f.jobA or b > a and f.jobB or nil
    end
    Fights[f.id] = nil
    unorder(f.id)
    fightsChanged()
    TriggerEvent(EV .. 'fightEnded', fightInfo(f), winner, reason or 'manual')
    return true
end

exports('StartFight', startFight)
exports('StopFight', stopFight)
exports('IsCreator', isCreator)

exports('SetFightScore', function(id, scoreA, scoreB)
    local f = Fights[id or FightOrder[#FightOrder]]
    if not f then return false end
    f.external, f.dirty = true, true
    f.scoreA, f.scoreB = tonumber(scoreA) or 0, tonumber(scoreB) or 0
    updateFights()
    return true
end)

exports('GetFights', function()
    local list = {}
    for _, id in ipairs(FightOrder) do list[#list + 1] = fightInfo(Fights[id]) end
    return list
end)

exports('GetFight', function(id)
    local f = Fights[id or FightOrder[#FightOrder]]
    return f and fightInfo(f) or nil
end)

exports('IsFightActive', function(job)
    if not job then return next(Fights) ~= nil end
    job = resolveJob(job)
    for _, f in pairs(Fights) do
        if f.jobA == job or f.jobB == job then return true, f.id end
    end
    return false
end)

AddEventHandler(EV .. 'startFight', function(jobA, jobB, minutes, cb)
    if GetInvokingResource() == nil then return end
    local id = startFight(jobA, jobB, minutes)
    if type(cb) == 'function' then cb(id) end
end)

AddEventHandler(EV .. 'stopFight', function(id)
    if GetInvokingResource() ~= nil then stopFight(id, 'manual') end
end)

local function liveStreamers()
    local list = {}
    for src, p in pairs(Players) do
        if p.live then
            local s = p.streamer or {}
            list[#list + 1] = { id = src, name = s.label or p.name, avatar = s.avatar }
        end
    end
    table.sort(list, function(a, b) return a.id < b.id end)
    return list
end

local function broadcastStreamers() emitAll(Creators, 'streamers', liveStreamers()) end

local function snapshot()
    local list = {}
    for _, p in pairs(Players) do list[#list + 1] = row(p) end
    return list
end

local function setHudViewer(src, on)
    if (HudViewers[src] ~= nil) == on then return end
    HudViewers[src] = on or nil
    if on then sendHud(src) else emit('hud', src, { visible = false }) end
end

local function setToggle(src, c, key, value)
    if c.toggles[key] == nil or (value and not can(src, key)) then return end
    c.toggles[key] = value == true
    Player(src).state:set('creatorToggles', c.toggles, true)
    if key == 'fightmode' then setHudViewer(src, c.toggles.fightmode) end
end

local function onCreator(name, perm, cool, fn)
    RegisterNetEvent(EV .. name, function(...)
        local src = source
        local c = creator(src)
        if not c or (perm and not can(src, perm)) or (cool and cooldown(src, cool)) then return end
        fn(src, c, ...)
    end)
end

onCreator('requestMenu', nil, nil, function(src, c)
    emit('menu', src, { toggles = c.toggles, streamers = liveStreamers(), perms = permsOf(src) })
end)

onCreator('openPanel', nil, nil, function(src, c, live)
    Subscribers[src] = true
    healthTick()
    TriggerLatentClientEvent(EV .. 'snapshot', src, 250000, {
        players = snapshot(),
        stats = Stats,
        fighting = FightingLabels,
        toggles = c.toggles,
        live = live == true,
        admin = isAdmin(src),
        perms = permsOf(src)
    })
    refreshTasks()
end)

RegisterNetEvent(EV .. 'close', function()
    Subscribers[source] = nil
    refreshTasks()
end)

onCreator('toggle', nil, 'toggle', function(src, c, key, value)
    if type(key) == 'string' then setToggle(src, c, key, value) end
    emit('toggles', src, c.toggles)
end)

onCreator('teleport', 'teleport', 'teleport', function(src, _, target)
    target = tonumber(target)
    local ped = target and target ~= src and Players[target] and GetPlayerPed(target) or 0
    if ped == 0 then return end
    local bucket = GetPlayerRoutingBucket(target)
    if GetPlayerRoutingBucket(src) ~= bucket then SetPlayerRoutingBucket(src, bucket) end
    emit('teleport', src, GetEntityCoords(ped))
end)

onCreator('killMe', 'killme', nil, function(src) emit('killMe', src) end)

onCreator('refresh', nil, 'refresh', function(src)
    healthTick()
    TriggerLatentClientEvent(EV .. 'players', src, 250000, snapshot())
end)

onCreator('announce', 'announce', 'announce', function(src, _, message)
    message = trim(type(message) == 'string' and message:gsub('%c', ' ') or nil, 200)
    if not message then return end
    local p = Players[src]
    emit('announce', -1, message, p and p.name or GetPlayerName(src))
end)

AddEventHandler('esx:playerLoaded', function(src, xPlayer)
    setPlayer(src, xPlayer)
    flush()
end)

AddEventHandler('esx:setJob', function(src)
    setPlayer(src, ESX.GetPlayerFromId(src))
    flush()
    if HudViewers[src] then sendHud(src) end
end)

AddEventHandler('esx:playerDropped', dropPlayer)
AddEventHandler('playerDropped', function() dropPlayer(source) end)

RegisterNetEvent('esx:onPlayerDeath', function()
    local p = Players[source]
    if not p or p.dead then return end
    setField(p, 'dead', true)
    setField(p, 'hp', 0)
    flush()
end)

local function onlineByIdentifier()
    local map = {}
    for _, s in ipairs(GetPlayers()) do
        local src = tonumber(s)
        local id = identifierOf(src)
        if id then map[id] = src end
    end
    return map
end

local function resolveTarget(arg)
    local n = tonumber(arg)
    if n and GetPlayerName(n) then return identifierOf(n), n, GetPlayerName(n) end
    if type(arg) == 'string' and arg:find('^license:%x+$') then
        local online = onlineByIdentifier()[arg]
        return arg, online, online and GetPlayerName(online) or nil
    end
end

local function twitchEnabled()
    local cfg = SvConfig.Twitch
    return cfg ~= nil and cfg.clientId ~= '' and cfg.clientSecret ~= ''
end

local function twitchGet(path, cb)
    local cfg = SvConfig.Twitch
    local function request(token)
        PerformHttpRequest('https://api.twitch.tv/helix/' .. path, function(status, body)
            if status == 401 then Twitch.token = nil end
            cb(status == 200 and body and json.decode(body) or nil)
        end, 'GET', '', { ['Client-Id'] = cfg.clientId, Authorization = 'Bearer ' .. token })
    end
    if Twitch.token and os.time() < Twitch.expires then return request(Twitch.token) end
    local url = ('https://id.twitch.tv/oauth2/token?client_id=%s&client_secret=%s&grant_type=client_credentials'):format(cfg.clientId, cfg.clientSecret)
    PerformHttpRequest(url, function(status, body)
        local data = status == 200 and body and json.decode(body)
        if not data or not data.access_token then
            log('Twitch-Token fehlgeschlagen (%s)', tostring(status))
            return cb(nil)
        end
        Twitch.token, Twitch.expires = data.access_token, os.time() + (data.expires_in or 3600) - 60
        request(Twitch.token)
    end, 'POST', '', { ['Content-Type'] = 'application/x-www-form-urlencoded' })
end

local function fetchAvatar(identifier, login)
    if not twitchEnabled() then return end
    twitchGet('users?login=' .. login, function(res)
        local user, entry = res and res.data and res.data[1], Allowed[identifier]
        if not user or not entry or entry.twitch ~= login then return end
        entry.avatar = user.profile_image_url
        MySQL.update('UPDATE pruda_creators SET avatar = ? WHERE identifier = ?', { entry.avatar, identifier })
        for src, p in pairs(Players) do
            if p.streamer and p.streamer.twitch == login then
                p.streamer = streamerOf(src)
                if p.live then broadcastStreamers() end
            end
        end
    end)
end

local function pollTwitch()
    if Twitch.pending or not twitchEnabled() then return end
    local logins, owners, dropped = {}, {}, false
    for src, p in pairs(Players) do
        local login = p.streamer and p.streamer.twitch
        if login and (owners[login] or #logins < 100) then
            if not owners[login] then owners[login], logins[#logins + 1] = {}, 'user_login=' .. login end
            table.insert(owners[login], src)
        else
            dropped = setField(p, 'live', false) or dropped
        end
    end
    if dropped then flush() broadcastStreamers() end
    if #logins == 0 then return end
    Twitch.pending = true
    twitchGet('streams?first=100&' .. table.concat(logins, '&'), function(res)
        Twitch.pending = false
        if not res or not res.data then return end
        local live, changed, now = {}, false, os.time()
        for _, stream in ipairs(res.data) do live[stream.user_login:lower()] = true end
        for login, list in pairs(owners) do
            for _, src in ipairs(list) do
                local p = Players[src]
                if p and setField(p, 'live', live[login] == true) then
                    changed = true
                    if p.live and Twitch.primed and now - (Twitch.announced[login] or 0) > 1800 then
                        Twitch.announced[login] = now
                        emit('announce', -1, Config.LiveAnnounce:format(p.streamer.label or p.name, 'https://twitch.tv/' .. login))
                    end
                end
            end
        end
        Twitch.primed = true
        if changed then flush() broadcastStreamers() end
    end)
end

local function normalizeSocial(key, value)
    value = trim(value, 200)
    if not value then return nil end
    value = value:lower():gsub('^https?://', ''):gsub('^www%.', ''):gsub('^m%.', '')
    for _, host in ipairs(SOCIALS[key].hosts) do value = value:gsub('^' .. host, '') end
    value = value:gsub('^@', ''):gsub('[/?#].*$', '')
    if key == 'twitch' then return value:find('^[%w_]+$') and #value >= 3 and #value <= 25 and value or false end
    return value:find('^[%w_%.%-]+$') and #value <= 40 and value or false
end

local function applyPerms(src)
    local c = Creators[src]
    if not c then return end
    local perms = permsOf(src)
    for key, on in pairs(c.toggles) do
        if on and not perms[key] then setToggle(src, c, key, false) end
    end
    emit('perms', src, perms)
    emit('toggles', src, c.toggles)
end

local function saveCreator(by, identifier, name, fields, target, base)
    local e = Allowed[identifier] or base or { created = os.time() }
    e.name = name or e.name
    e.label, e.note, e.customAvatar, e.socials, e.perms = fields.label, fields.note, fields.avatar, fields.socials, fields.perms
    e.addedBy = e.addedBy or (by == 0 and 'console' or identifierOf(by))
    if e.twitch ~= fields.socials.twitch then e.twitch, e.avatar = fields.socials.twitch, nil end
    Allowed[identifier] = e

    MySQL.insert([[
        INSERT INTO pruda_creators (identifier, name, label, twitch, avatar, custom_avatar, socials, perms, note, added_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE name = COALESCE(VALUES(name), name), label = VALUES(label), twitch = VALUES(twitch),
            avatar = VALUES(avatar), custom_avatar = VALUES(custom_avatar), socials = VALUES(socials),
            perms = VALUES(perms), note = VALUES(note)
    ]], { identifier, e.name, e.label, e.twitch, e.avatar, e.customAvatar, json.encode(e.socials), json.encode(e.perms), e.note, e.addedBy })

    local p = target and Players[target]
    if p then
        p.streamer = streamerOf(target)
        if p.live then broadcastStreamers() end
    end
    if target then applyPerms(target) end
    if e.twitch and not e.avatar then fetchAvatar(identifier, e.twitch) end
    pollTwitch()
end

local function removeCreator(identifier, target)
    Allowed[identifier] = nil
    MySQL.update('DELETE FROM pruda_creators WHERE identifier = ?', { identifier })
    local p = target and Players[target]
    if p then
        p.streamer = nil
        if setField(p, 'live', false) then flush() broadcastStreamers() end
    end
    if target and Creators[target] and not isAdmin(target) then
        Subscribers[target], HudViewers[target], Creators[target] = nil, nil, nil
        emit('revoked', target)
        refreshTasks()
    end
end

local function publicEntry(identifier, c, src)
    local p = src and Players[src]
    return {
        identifier = identifier,
        name = (src and GetPlayerName(src)) or c.name or identifier,
        label = c.label,
        avatar = c.customAvatar or c.avatar,
        customAvatar = c.customAvatar,
        twitch = c.twitch,
        socials = c.socials or {},
        perms = permsFor(c),
        note = c.note,
        addedBy = c.addedBy,
        created = c.created,
        online = src,
        live = p and p.live or false
    }
end

local function sendAdminList(src, saved)
    local online, list = onlineByIdentifier(), {}
    for identifier, c in pairs(Allowed) do list[#list + 1] = publicEntry(identifier, c, online[identifier]) end
    table.sort(list, function(a, b) return (a.label or a.name):lower() < (b.label or b.name):lower() end)
    emit('adminList', src, list, saved)
end

exports('GetCreator', function(value)
    local identifier = tonumber(value) and identifierOf(tonumber(value)) or value
    local c = identifier and Allowed[identifier]
    return c and publicEntry(identifier, c, onlineByIdentifier()[identifier]) or nil
end)

RegisterNetEvent(EV .. 'adminList', function()
    if isAdmin(source) then sendAdminList(source) end
end)

RegisterNetEvent(EV .. 'adminSave', function(data)
    local src = source
    if not isAdmin(src) or type(data) ~= 'table' or cooldown(src, 'admin') then return end
    local function fail(msg) emit('adminError', src, msg) end

    local identifier, target, name = resolveTarget(type(data.target) == 'string' and data.target:gsub('%s', '') or data.target)
    if not identifier then return fail('Spieler nicht gefunden') end
    local original = type(data.original) == 'string' and Allowed[data.original] and data.original or nil
    if identifier ~= original and Allowed[identifier] then return fail('Dieser Identifier ist schon Creator') end

    local socials, rawSocials = {}, type(data.socials) == 'table' and data.socials or {}
    for key, def in pairs(SOCIALS) do
        socials[key] = normalizeSocial(key, rawSocials[key])
        if socials[key] == false then return fail(('Ungültiger %s-Name'):format(def.label)) end
    end

    local avatar = trim(data.avatar, 255)
    if avatar and not avatar:find('^https://[%w%.%-]+/%S+$') then return fail('Avatar muss ein https-Link sein') end

    local perms, rawPerms = {}, type(data.perms) == 'table' and data.perms or {}
    for _, key in ipairs(PERMS) do perms[key] = rawPerms[key] ~= false end

    local base
    if original and original ~= identifier then
        base = Allowed[original]
        removeCreator(original, onlineByIdentifier()[original])
        base.name = nil
    end
    saveCreator(src, identifier, name, { label = trim(data.label, 64), note = trim(data.note, 255), avatar = avatar, socials = socials, perms = perms }, target, base)
    sendAdminList(src, identifier)
end)

RegisterNetEvent(EV .. 'adminRemove', function(identifier)
    local src = source
    if not isAdmin(src) or type(identifier) ~= 'string' or cooldown(src, 'admin') then return end
    if Allowed[identifier] then removeCreator(identifier, onlineByIdentifier()[identifier]) end
    sendAdminList(src)
end)

MySQL.ready(function()
    MySQL.query.await('CREATE TABLE IF NOT EXISTS `pruda_creators` (`identifier` VARCHAR(64) NOT NULL PRIMARY KEY, `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)')
    local have = {}
    for _, r in ipairs(MySQL.query.await("SELECT COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pruda_creators'") or {}) do
        have[r.c] = true
    end
    for _, col in ipairs(COLUMNS) do
        if not have[col[1]] then MySQL.query.await(('ALTER TABLE `pruda_creators` ADD COLUMN `%s` %s NULL'):format(col[1], col[2])) end
    end

    for _, r in ipairs(MySQL.query.await('SELECT *, UNIX_TIMESTAMP(created_at) AS created FROM pruda_creators') or {}) do
        local socials = r.socials and json.decode(r.socials) or {}
        socials.twitch = r.twitch
        Allowed[r.identifier] = {
            name = r.name, label = r.label, twitch = r.twitch, avatar = r.avatar, customAvatar = r.custom_avatar,
            socials = socials, perms = r.perms and json.decode(r.perms) or nil, note = r.note, addedBy = r.added_by, created = r.created
        }
    end

    loadJobs()
    for _, xPlayer in pairs(ESX.GetExtendedPlayers()) do setPlayer(xPlayer.source, xPlayer) end
    Pending, PendingRemove = {}, {}
    log('%d Jobs, %d Spieler, %d Creator im Cache', count(Jobs), count(Players), count(Allowed))

    if twitchEnabled() then schedule('twitch', 60000, pollTwitch) else log('Twitch nicht konfiguriert, Live-Erkennung aus') end
end)
