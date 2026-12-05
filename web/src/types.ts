export type ToggleKey = 'aduty' | 'noclip' | 'killfeed' | 'fightmode' | 'nametags';

export type Toggles = Record<ToggleKey, boolean>;

export const NO_TOGGLES: Toggles = { aduty: false, noclip: false, killfeed: false, fightmode: false, nametags: false };

export interface Player {
  id: number;
  name: string;
  faction: string;
  hp: number;
  dead: boolean;
  live?: boolean;
}

export type PlayerPatch = Partial<Player> & { id: number };

export interface Faction {
  name: string;
  fighting: boolean;
}

export interface Streamer {
  id: number;
  name: string;
  avatar?: string;
}

export interface FightHudData {
  visible: boolean;
  teamA: string;
  teamB: string;
  scoreA: number;
  scoreB: number;
  time: number | null;
}

export type SortKey = 'id' | 'name' | 'hp';

export type FactionFilter = { kind: 'live' } | { kind: 'all' } | { kind: 'faction'; name: string };

export type PermKey = ToggleKey | 'teleport' | 'announce' | 'killme';

export type Perms = Record<PermKey, boolean>;

export const ALL_PERMS: Perms = {
  aduty: true,
  noclip: true,
  killfeed: true,
  fightmode: true,
  nametags: true,
  teleport: true,
  announce: true,
  killme: true,
};

export interface Stats {
  online: number;
  alive: number;
}

export type SocialKey = 'twitch' | 'youtube' | 'tiktok' | 'instagram' | 'kick' | 'x';

export interface AdminEntry {
  identifier: string;
  name: string;
  label?: string;
  avatar?: string;
  customAvatar?: string;
  twitch?: string;
  socials?: Partial<Record<SocialKey, string>>;
  perms?: Perms;
  note?: string;
  addedBy?: string;
  created?: number;
  online?: number;
  live?: boolean;
}
