import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Search, UserCog, X } from 'lucide-react';
import { playerStore, usePlayerVersions } from '../../store/players';
import type { FactionFilter, Perms, Player, SortKey, Stats, ToggleKey, Toggles } from '../../types';
import { AdminView } from '../AdminView/AdminView';
import { KeyHints } from '../common/KeyHints';
import { Particles } from '../common/Particles';
import { PlayerGrid } from './PlayerGrid';
import { Sidebar, sameFilter, type FactionRow } from './Sidebar';
import { Toolbar } from './Toolbar';
import './panel.css';

interface Props {
  logo: string;
  fighting: Set<string>;
  toggles: Toggles;
  perms: Perms;
  stats?: Stats | null;
  initialFilter: FactionFilter;
  onToggle: (k: ToggleKey) => void;
  onTeleport: (id: number) => void;
  onKillMe: () => void;
  onRefresh: () => void;
  onAnnounce: () => void;
  admin?: boolean;
  onClose: () => void;
}

const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true });

export function CreatorPanel(props: Props) {
  const { logo, fighting, toggles, perms, stats, admin, initialFilter } = props;
  const { onToggle, onTeleport, onKillMe, onRefresh, onAnnounce, onClose } = props;
  const versions = usePlayerVersions();
  const [listV, hpV] = versions.split(':');

  const [filter, setFilter] = useState<FactionFilter>(initialFilter);
  const [sort, setSort] = useState<SortKey>('id');
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [tab, setTab] = useState<'players' | 'admin'>('players');
  const adminOpen = tab === 'admin' && admin === true;

  const { factions, online, alive, liveCount } = useMemo(() => {
    const map = new Map<string, FactionRow>();
    let online = 0;
    let alive = 0;
    let liveCount = 0;
    for (const p of playerStore.all().values()) {
      online++;
      if (!p.dead) alive++;
      if (p.live) liveCount++;
      if (!p.faction) continue;
      let row = map.get(p.faction);
      if (!row) map.set(p.faction, (row = { name: p.faction, fighting: fighting.has(p.faction), total: 0, alive: 0 }));
      row.total++;
      if (!p.dead) row.alive++;
    }
    const factions = [...map.values()].sort((a, b) => collator.compare(a.name, b.name));
    return { factions, online, alive, liveCount };
  }, [listV, fighting]);

  const filters = useMemo<FactionFilter[]>(
    () => [{ kind: 'live' }, { kind: 'all' }, ...factions.map((f) => ({ kind: 'faction' as const, name: f.name }))],
    [factions],
  );

  const [cursor, setCursor] = useState(() => Math.max(0, filters.findIndex((f) => sameFilter(f, initialFilter))));

  useEffect(() => {
    const i = filters.findIndex((f) => sameFilter(f, filter));
    if (i >= 0) setCursor((c) => (filters[c] && sameFilter(filters[c], filter) ? c : i));
  }, [filters]);

  const ids = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const out: Player[] = [];
    for (const p of playerStore.all().values()) {
      if (filter.kind === 'live' && !p.live) continue;
      if (filter.kind === 'faction' && p.faction !== filter.name) continue;
      if (q && !(String(p.id).startsWith(q) || p.name.toLowerCase().includes(q))) continue;
      out.push(p);
    }
    out.sort((a, b) => {
      let d = 0;
      if (sort === 'name') d = collator.compare(a.name, b.name);
      else if (sort === 'hp') d = (a.dead ? 0 : a.hp) - (b.dead ? 0 : b.hp);
      return (d || a.id - b.id) * sortDir;
    });
    return out.map((p) => p.id);
  }, [listV, sort === 'hp' ? hpV : 0, filter, sort, sortDir, deferredQuery]);

  const selectFilter = useCallback((f: FactionFilter, i: number) => {
    setFilter(f);
    setCursor(i);
    setTab('players');
  }, []);

  const switchTab = useCallback((t: 'players' | 'admin') => {
    setTab(t);
    setQuery('');
  }, []);

  const onSort = useCallback(
    (k: SortKey) => {
      if (k === sort) setSortDir((d) => (d === 1 ? -1 : 1));
      else {
        setSort(k);
        setSortDir(k === 'hp' ? -1 : 1);
      }
    },
    [sort],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' && e.key !== 'Escape') return;
      if (adminOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          switchTab('players');
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        setCursor((c) => Math.max(0, Math.min(filters.length - 1, c + d)));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const f = filters[cursor];
        if (f) setFilter(f);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filters, cursor, onClose, adminOpen, switchTab]);

  const filterKey = filter.kind === 'faction' ? filter.name : filter.kind;

  return (
    <div className="panel-wrap ui-root">
      <Sidebar
        logo={logo}
        online={stats ? stats.online : online}
        alive={stats ? stats.alive : alive}
        liveCount={liveCount}
        factions={factions}
        filter={filter}
        cursor={cursor}
        onSelect={selectFilter}
      />
      <main className="main">
        <Particles count={34} seed={11} height={132} />
        <header className="main-head">
          <h1 className="main-title">Creator Panel</h1>
          {admin && (
            <button
              className={`head-btn${adminOpen ? ' on' : ''}`}
              onClick={() => switchTab(adminOpen ? 'players' : 'admin')}
              tabIndex={-1}
            >
              <UserCog size={16} strokeWidth={2.2} />
              Verwaltung
            </button>
          )}
          <label className="search">
            <Search size={15} strokeWidth={2.2} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Escape') return;
                e.currentTarget.blur();
                setQuery('');
              }}
              placeholder={adminOpen ? 'Creator suchen...' : 'Name oder ID suchen...'}
              spellCheck={false}
            />
          </label>
          <button className="close" onClick={onClose} tabIndex={-1} aria-label="Schließen">
            <X size={18} strokeWidth={2.2} />
          </button>
        </header>
        {adminOpen ? (
          <>
            <AdminView query={query} onBack={() => switchTab('players')} />
            <KeyHints className="main-foot" enter="speichern" esc="zurück" />
          </>
        ) : (
          <>
            <Toolbar
              sort={sort}
              sortDir={sortDir}
              onSort={onSort}
              toggles={toggles}
              perms={perms}
              onToggle={onToggle}
              onGlobe={onAnnounce}
              onKillMe={onKillMe}
              onRefresh={onRefresh}
            />
            <PlayerGrid ids={ids} onTeleport={perms.teleport ? onTeleport : undefined} resetKey={filterKey} />
            <KeyHints className="main-foot" select="Reiter wählen" enter="Filter öffnen" esc="schließen" />
          </>
        )}
      </main>
    </div>
  );
}
