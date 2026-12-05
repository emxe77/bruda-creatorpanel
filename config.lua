Config = {}

Config.Command = 'creator'
Config.Key = 'F7'
Config.Logo = 'branding/logo.png'
Config.NametagDistance = 40.0

Config.Announce = function(message)
    TriggerEvent('chat:addMessage', { color = { 239, 68, 68 }, args = { 'Ankündigung', message } })
    ESX.ShowNotification('~r~Ankündigung~s~\n' .. message)
end

Config.LiveAnnounce = 'Streamer %s ist jetzt live! %s'

Config.Killfeed = function(enabled)
    TriggerEvent('killfeed:toggle', enabled)
end

Config.Noclip = function(enabled)
    TriggerEvent('txcl:setPlayerMode', enabled and 'noclip' or 'none', true)
end

Config.AdutyOutfit = {
    male = {
        components = { { 1, 0, 0 }, { 3, 0, 0 }, { 4, 9, 0 }, { 6, 25, 0 }, { 8, 15, 0 }, { 11, 287, 0 } },
        props = { { 0, -1, 0 } }
    },
    female = {
        components = { { 1, 0, 0 }, { 3, 14, 0 }, { 4, 34, 0 }, { 6, 25, 0 }, { 8, 14, 0 }, { 11, 300, 0 } },
        props = { { 0, -1, 0 } }
    }
}
