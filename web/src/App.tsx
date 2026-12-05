import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Announce } from './components/Announce/Announce';
import { CreatorMenu } from './components/CreatorMenu/CreatorMenu';
import { CreatorPanel } from './components/CreatorPanel/CreatorPanel';
import { FightHud } from './components/FightHud/FightHud';
import { fetchNui, useNuiEvent } from './nui';
import { useUiScale } from './scale';
import { playerStore } from './store/players';
import { ALL_PERMS, NO_TOGGLES } from './types';
import type { FactionFilter, FightHudData, Perms, Player, PlayerPatch, Stats, Streamer, ToggleKey, Toggles } from './types';

type View = 'none' | 'menu' | 'panel' | 'announce';

interface MenuOpen {
  toggles?: Toggles;
  streamers?: Streamer[];
  index?: number;
  perms?: Perms;
}

interface PanelOpen {
  players?: Player[];
  fighting?: string[];
  toggles?: Toggles;
  filter?: FactionFilter;
  admin?: boolean;
  perms?: Perms;
  stats?: Stats;
}

const NO_HUD: FightHudData = { visible: false, teamA: '', teamB: '', scoreA: 0, scoreB: 0, time: null };
const LEAVE_MS = 160;

function Layer({ show, leaving, children }: { show: boolean; leaving: boolean; children: ReactNode }) {
  if (!show && !leaving) return null;
  return <div className={`ui-anim${show ? '' : ' out'}`}>{children}</div>;
}

export default function App() {
  useUiScale();
  const [view, setViewState] = useState<View>('none');
  const [leaving, setLeaving] = useState<View>('none');
  const [prevView, setPrevView] = useState<View>('none');
  const [toggles, setToggles] = useState<Toggles>(NO_TOGGLES);
  const [perms, setPerms] = useState<Perms>(ALL_PERMS);
  const [streamers, setStreamers] = useState<Streamer[]>([]);
  const [fighting, setFighting] = useState<Set<string>>(new Set());
  const [hud, setHud] = useState<FightHudData>(NO_HUD);
  const [logo, setLogo] = useState('./branding/logo.png');
  const [panelFilter, setPanelFilter] = useState<FactionFilter>({ kind: 'all' });
  const [menuIndex, setMenuIndex] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const leaveTimer = useRef<number>();

  const setView = useCallback((next: View | ((v: View) => View)) => {
    setViewState((cur) => {
      const v = typeof next === 'function' ? next(cur) : next;
      window.clearTimeout(leaveTimer.current);
      if (v === 'none' && cur !== 'none') {
        setLeaving(cur);
        leaveTimer.current = window.setTimeout(() => setLeaving('none'), LEAVE_MS);
      } else if (v !== 'none') {
        setLeaving('none');
      }
      return v;
    });
  }, []);

  const applyPerms = (p?: Perms) => p && setPerms({ ...ALL_PERMS, ...p });

  useNuiEvent<MenuOpen>('menu:open', (d) => {
    applyPerms(d?.perms);
    if (d?.toggles) setToggles(d.toggles);
    if (d?.streamers) setStreamers(d.streamers);
    setMenuIndex(d?.index ?? 0);
    setView('menu');
  });
  useNuiEvent<PanelOpen>('panel:open', (d) => {
    applyPerms(d?.perms);
    setStats(d?.stats ?? null);
    setIsAdmin(d?.admin === true);
    if (d?.players) playerStore.setAll(d.players);
    if (d?.fighting) setFighting(new Set(d.fighting));
    if (d?.toggles) setToggles(d.toggles);
    setPanelFilter(d?.filter ?? { kind: 'all' });
    setView('panel');
  });
  useNuiEvent('close', () => setView('none'));
  useNuiEvent<Player[]>('players:set', (d) => playerStore.setAll(d ?? []));
  useNuiEvent<PlayerPatch[]>('players:patch', (d) => playerStore.patch(d ?? []));
  useNuiEvent<number[]>('players:remove', (d) => playerStore.remove(d ?? []));
  useNuiEvent<string[]>('factions:fighting', (d) => setFighting(new Set(d ?? [])));
  useNuiEvent<Toggles>('toggles', (d) => d && setToggles(d));
  useNuiEvent<Perms>('perms', applyPerms);
  useNuiEvent<Stats>('stats', (d) => d && setStats(d));
  useNuiEvent<Streamer[]>('streamers', (d) => setStreamers(d ?? []));
  useNuiEvent<Partial<FightHudData>>('hud:fight', (d) => setHud((h) => ({ ...h, ...d })));
  useNuiEvent<{ logo?: string }>('branding', (d) => d?.logo && setLogo(d.logo));

  const close = useCallback(() => {
    setView('none');
    fetchNui('close');
  }, []);
  const toggle = useCallback((key: ToggleKey) => {
    setToggles((t) => {
      fetchNui('toggle', { key, value: !t[key] });
      return { ...t, [key]: !t[key] };
    });
  }, []);
  const teleport = useCallback((id: number) => fetchNui('teleport', { id }), []);
  const killMe = useCallback(() => fetchNui('killMe'), []);
  const refresh = useCallback(() => fetchNui('refresh'), []);
  const openAnnounce = useCallback(() => {
    setView((v) => {
      setPrevView(v);
      return 'announce';
    });
  }, []);
  const openPanel = useCallback((live: boolean) => {
    setPanelFilter({ kind: live ? 'live' : 'all' });
    setView('panel');
    fetchNui('openPanel', { live });
  }, []);

  const layer = (v: View) => ({ show: view === v, leaving: view === 'none' && leaving === v });

  return (
    <>
      <FightHud data={hud} />
      <Layer {...layer('menu')}>
        <CreatorMenu
          streamers={streamers}
          toggles={toggles}
          perms={perms}
          initialIndex={menuIndex}
          onToggle={toggle}
          onOpenPanel={openPanel}
          onAnnounce={openAnnounce}
          onClose={close}
        />
      </Layer>
      <Layer {...layer('panel')}>
        <CreatorPanel
          logo={logo}
          fighting={fighting}
          toggles={toggles}
          perms={perms}
          stats={stats}
          admin={isAdmin}
          initialFilter={panelFilter}
          onToggle={toggle}
          onTeleport={teleport}
          onKillMe={killMe}
          onRefresh={refresh}
          onAnnounce={openAnnounce}
          onClose={close}
        />
      </Layer>
      <Layer {...layer('announce')}>
        <Announce onBack={() => setView(prevView === 'none' ? 'menu' : prevView)} />
      </Layer>
    </>
  );
}
