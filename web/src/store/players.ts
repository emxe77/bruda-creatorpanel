import { useSyncExternalStore } from 'react';
import type { Player, PlayerPatch } from '../types';

const players = new Map<number, Player>();
const perPlayer = new Map<number, Set<() => void>>();
const listeners = new Set<() => void>();
let listVersion = 0;
let hpVersion = 0;
let scheduled = false;

function emitList() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    listeners.forEach((l) => l());
  });
}

function notifyPlayer(id: number) {
  perPlayer.get(id)?.forEach((l) => l());
}

export const playerStore = {
  setAll(list: Player[]) {
    const seen = new Set<number>();
    for (const p of list) {
      seen.add(p.id);
      const prev = players.get(p.id);
      if (!prev || prev.hp !== p.hp || prev.dead !== p.dead || prev.name !== p.name || prev.faction !== p.faction || prev.live !== p.live) {
        players.set(p.id, { ...p });
        notifyPlayer(p.id);
      }
    }
    for (const id of [...players.keys()]) {
      if (!seen.has(id)) {
        players.delete(id);
        notifyPlayer(id);
      }
    }
    listVersion++;
    hpVersion++;
    emitList();
  },
  patch(patches: PlayerPatch[]) {
    let structural = false;
    let hp = false;
    for (const patch of patches) {
      const prev = players.get(patch.id);
      if (!prev) {
        if (patch.name !== undefined) {
          players.set(patch.id, { name: '', faction: '', hp: 0, dead: false, ...patch } as Player);
          structural = true;
          notifyPlayer(patch.id);
        }
        continue;
      }
      const next = { ...prev, ...patch };
      if (next.name !== prev.name || next.faction !== prev.faction || next.dead !== prev.dead || next.live !== prev.live) structural = true;
      if (next.hp !== prev.hp) hp = true;
      players.set(patch.id, next);
      notifyPlayer(patch.id);
    }
    if (structural) listVersion++;
    if (hp) hpVersion++;
    if (structural || hp) emitList();
  },
  remove(ids: number[]) {
    for (const id of ids) {
      if (players.delete(id)) notifyPlayer(id);
    }
    listVersion++;
    emitList();
  },
  get(id: number) {
    return players.get(id);
  },
  all() {
    return players;
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  subscribePlayer(id: number, l: () => void) {
    let set = perPlayer.get(id);
    if (!set) perPlayer.set(id, (set = new Set()));
    set.add(l);
    return () => {
      set!.delete(l);
      if (set!.size === 0) perPlayer.delete(id);
    };
  },
  versions() {
    return `${listVersion}:${hpVersion}`;
  },
};

export function usePlayer(id: number): Player | undefined {
  return useSyncExternalStore(
    (l) => playerStore.subscribePlayer(id, l),
    () => playerStore.get(id),
  );
}

export function usePlayerVersions(): string {
  return useSyncExternalStore(playerStore.subscribe, playerStore.versions);
}
