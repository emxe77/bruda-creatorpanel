fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'pruda-creatorpanel'
description 'Creator Panel, Creator-Menü und Fightmode-HUD'
version '1.0.0'

shared_scripts {
    '@es_extended/imports.lua',
    'config.lua'
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'sv_config.lua',
    'server/main.lua'
}

client_scripts {
    'client/main.lua'
}

ui_page 'web/dist/index.html'

files {
    'web/dist/index.html',
    'web/dist/**/*'
}

dependencies {
    'es_extended',
    'oxmysql'
}
