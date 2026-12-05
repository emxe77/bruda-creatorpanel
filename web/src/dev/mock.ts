import { debugNui } from '../nui';
import type { AdminEntry, Player, Toggles } from '../types';

const CALIENTE: [number, string, number, boolean][] = [
  [2, 'caliente lucasgioh', 0, true],
  [31, 'Caliente x Dirk Kante', 100, false],
  [71, 'Caliente X Firooz Salami', 0, true],
  [170, 'caliente blumentopf sain', 89, false],
  [198, 'Caliente x Sergey Bellic', 100, false],
  [256, 'Eduardpawel calienté', 0, true],
  [301, 'Caliente max', 100, false],
  [368, 'Caliente X Miguel', 0, true],
  [374, 'clairegioh caliente', 0, true],
  [400, 'Caliente | Jonas Riva', 100, false],
  [417, 'Caliente Tim Jackson', 0, true],
  [462, 'Caliente Deniz Chevaliéér', 0, true],
  [479, 'caliente azu', 100, false],
  [506, 'Caliente x Uwe', 0, true],
  [526, 'Calienté x Blueface Hakan', 0, true],
  [530, 'Caliente luaan', 0, true],
  [536, 'calientearthurcyrus', 0, true],
  [566, 'caliente lin amore', 0, true],
  [579, 'caliente x louella.', 100, false],
  [590, 'Caliente x Zlatan Chevaliér', 0, true],
  [604, 'Caliente x Romeo', 100, false],
  [611, 'caliente noah', 74, false],
  [633, 'Caliente x Kemal', 100, false],
  [650, 'caliente rico', 0, true],
  [671, 'Caliente x Mats', 0, true],
  [688, 'caliente yusuf', 0, true],
  [702, 'Caliente x Leon', 0, true],
];

const FACTIONS: [string, number, number, boolean][] = [
  ['9Niners', 12, 7, false],
  ['Adalet', 18, 8, false],
  ['Akira', 20, 5, false],
  ['Arbeitslos', 34, 31, false],
  ['Armour', 9, 8, false],
  ['ASAP', 20, 9, false],
  ['Caliente', 27, 10, true],
  ['District', 8, 4, false],
  ['Eclipse', 22, 9, false],
  ['Invictus', 25, 11, true],
  ['Kartell', 30, 18, false],
  ['Lions', 26, 15, false],
  ['Mafia', 41, 27, false],
  ['Nordstadt', 35, 22, false],
  ['Outlaws', 38, 25, false],
  ['Vagos', 44, 27, false],
  ['Yakuza', 32, 21, false],
  ['Zivilisten', 21, 14, false],
];

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export function buildPlayers(): Player[] {
  const r = rng(7);
  const used = new Set(CALIENTE.map((c) => c[0]));
  const out: Player[] = CALIENTE.map(([id, name, hp, dead]) => ({ id, name, faction: 'Caliente', hp, dead }));
  for (const [faction, total, alive] of FACTIONS) {
    if (faction === 'Caliente') continue;
    for (let i = 0; i < total; i++) {
      let id: number;
      do id = 1 + Math.floor(r() * 1400);
      while (used.has(id));
      used.add(id);
      const isAlive = i < alive;
      out.push({
        id,
        name: `${faction} ${['x', '|', ''][i % 3]} Spieler ${i + 1}`.replace('  ', ' '),
        faction,
        hp: isAlive ? 30 + Math.floor(r() * 71) : 0,
        dead: !isAlive,
      });
    }
  }
  const live = out.filter((p) => p.faction === 'Arbeitslos').slice(0, 3);
  live.forEach((p) => (p.live = true));
  return out;
}

const TOGGLES: Toggles = { aduty: true, noclip: true, killfeed: true, fightmode: false, nametags: true };

const avatar = (hue: number) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="hsl(${hue},25%,28%)"/><circle cx="20" cy="16" r="7" fill="hsl(${hue},20%,55%)"/><path d="M6 40c2-9 8-13 14-13s12 4 14 13z" fill="hsl(${hue},20%,55%)"/></svg>`,
  );

export function installMock() {
  const params = new URLSearchParams(location.search);
  const view = params.get('view') ?? 'all';
  const css = (k: string, v: string | null) => v && document.documentElement.style.setProperty(k, v);
  css('--menu-offset', params.get('menuOffset'));
  css('--hud-top', params.get('hudTop'));
  if (params.get('bg') === 'game') {
    document.body.style.background = 'radial-gradient(ellipse at 30% 20%, #6b7389, #2b3140 60%, #1d222c)';
  }
  const players = buildPlayers();
  const streamers = players.filter((p) => p.live).map((p, i) => ({ id: p.id, name: p.name, avatar: avatar([10, 35, 210][i]) }));
  const fighting = FACTIONS.filter((f) => f[3]).map((f) => f[0]);
  const openPanel = () =>
    debugNui('panel:open', { players, fighting, toggles: TOGGLES, filter: { kind: 'faction', name: 'Caliente' }, admin: true });
  const openMenu = () => debugNui('menu:open', { toggles: TOGGLES, streamers, index: 4 });
  const ALL = { aduty: true, noclip: true, killfeed: true, fightmode: true, nametags: true, teleport: true, announce: true, killme: true };
  const admins: AdminEntry[] = [
    {
      identifier: 'license:3f9a1c0d7be24e61a8c5',
      name: 'Caliente x Dirk Kante',
      label: 'Dirk Kante',
      twitch: 'dirkkante',
      socials: { twitch: 'dirkkante', youtube: 'dirkkante', tiktok: 'dirk.kante' },
      avatar: avatar(10),
      perms: { ...ALL, killme: false },
      note: 'Caliente Streamer',
      created: 1764000000,
      online: 31,
      live: true,
    },
    { identifier: 'license:8b22e0f4c1a947d3bb10', name: 'clairegioh caliente', twitch: 'clairegioh', socials: { twitch: 'clairegioh', instagram: 'claire.gioh' }, avatar: avatar(35), perms: { ...ALL }, created: 1761000000 },
    { identifier: 'license:51c7aa90de3f4b2c9e77', name: 'Invictus Spieler 4', perms: { ...ALL, announce: false, noclip: false }, socials: {}, created: 1765000000, online: 812 },
  ];
  const sendList = (saved?: string) => debugNui('admin:list', { list: admins, saved });

  setTimeout(() => {
    if (view === 'panel') openPanel();
    if (view === 'menu' || view === 'all') openMenu();
    if (view === 'admin') {
      openPanel();
      setTimeout(() => (document.querySelector('.head-btn') as HTMLElement | null)?.click(), 50);
    }
    if (view === 'hud' || view === 'all')
      debugNui('hud:fight', { visible: true, teamA: 'Caliente', teamB: 'Invictus', scoreA: 8, scoreB: 11, time: null });
    debugNui('streamers', streamers);
  }, 0);

  let hudOn = view === 'hud' || view === 'all';
  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'm') openMenu();
    if (e.key === 'p') openPanel();
    if (e.key === 'h') debugNui('hud:fight', { visible: (hudOn = !hudOn) });
    if (e.key === 'd') {
      const alive = players.filter((p) => !p.dead);
      const p = alive[Math.floor(Math.random() * alive.length)];
      p.hp = Math.max(0, p.hp - 25);
      if (p.hp === 0) p.dead = true;
      debugNui('players:patch', [{ id: p.id, hp: p.hp, dead: p.dead }]);
    }
  });
  window.addEventListener('dev:nui', (e) => {
    const { event, data } = (e as CustomEvent).detail;
    console.debug('[nui→client]', event, data);
    if (event === 'refresh') debugNui('players:set', players);
    if (event === 'adminList') setTimeout(() => sendList(), 50);
    if (event === 'adminRemove') {
      const i = admins.findIndex((a) => a.identifier === data.identifier);
      if (i >= 0) admins.splice(i, 1);
      sendList();
    }
    if (event === 'adminSave') {
      const clean = (v: unknown) => String(v ?? '').toLowerCase().trim().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/^[a-z.]+\.(tv|com|be)\//, '').replace(/^@/, '').replace(/[/?#].*$/, '');
      const socials: Record<string, string> = {};
      for (const [k, v] of Object.entries(data.socials ?? {})) {
        const c = clean(v);
        if (!c) continue;
        if (!/^[a-z0-9_.-]{1,40}$/.test(c) || (k === 'twitch' && !/^[a-z0-9_]{3,25}$/.test(c))) return debugNui('admin:error', `Ungültiger ${k}-Name`);
        socials[k] = c;
      }
      if (data.avatar && !String(data.avatar).startsWith('https://')) return debugNui('admin:error', 'Avatar muss ein https-Link sein');
      const t = String(data.target);
      const p = players.find((x) => String(x.id) === t);
      if (!p && !t.startsWith('license:')) return debugNui('admin:error', 'Spieler nicht gefunden');
      const identifier = p ? `license:${(p.id * 2654435761).toString(16).padStart(20, '0').slice(0, 20)}` : t;
      if (identifier !== data.original && admins.some((a) => a.identifier === identifier)) return debugNui('admin:error', 'Dieser Identifier ist schon Creator');
      const old = admins.find((a) => a.identifier === data.original);
      if (old) admins.splice(admins.indexOf(old), 1);
      const e: AdminEntry = {
        ...(old ?? { name: p?.name ?? identifier, created: Math.floor(Date.now() / 1000), online: p?.id }),
        identifier,
        label: data.label?.trim() || undefined,
        note: data.note?.trim() || undefined,
        customAvatar: data.avatar?.trim() || undefined,
        socials,
        twitch: socials.twitch,
        perms: data.perms,
      };
      e.avatar = e.customAvatar ?? (e.twitch ? avatar(120) : undefined);
      admins.push(e);
      admins.sort((a, b) => (a.label ?? a.name).localeCompare(b.label ?? b.name));
      sendList(identifier);
    }
  });
  (window as unknown as Record<string, unknown>).__mock = { players, debugNui, openPanel, openMenu };
}
