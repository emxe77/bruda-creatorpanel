import { memo, useEffect, useRef } from 'react';
import { Heart, User } from 'lucide-react';
import type { FactionFilter } from '../../types';
import { Particles } from '../common/Particles';

export interface FactionRow {
  name: string;
  fighting: boolean;
  total: number;
  alive: number;
}

interface Props {
  logo: string;
  online: number;
  alive: number;
  liveCount: number;
  factions: FactionRow[];
  filter: FactionFilter;
  cursor: number;
  onSelect: (f: FactionFilter, index: number) => void;
}

export const sameFilter = (a: FactionFilter, b: FactionFilter) =>
  a.kind === b.kind && (a.kind !== 'faction' || a.name === (b as { name: string }).name);

export const Sidebar = memo(function Sidebar({ logo, online, alive, liveCount, factions, filter, cursor, onSelect }: Props) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current?.children[cursor] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const cls = (f: FactionFilter, i: number, extra = '') =>
    `side-item${extra}${cursor === i ? ' selected' : ''}${sameFilter(filter, f) ? ' active' : ''}`;

  return (
    <aside className="side">
      <Particles count={22} seed={3} height={205} />
      <h2 className="side-title">Übersicht</h2>
      <div className="side-logo">
        {logo && (
          <span className="logo-box" style={{ '--logo-url': `url("${logo}")` } as React.CSSProperties}>
            <img src={logo} alt="" draggable={false} />
            <i className="logo-shine" />
          </span>
        )}
      </div>
      <div className="side-stats">
        <div className="stat">
          <span className="stat-label">Online</span>
          <span className="stat-value">{online}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Am Leben</span>
          <span className="stat-value green">{alive}</span>
        </div>
      </div>
      <div className="side-list scroll" ref={listRef}>
        <button className={cls({ kind: 'live' }, 0, ' live')} onClick={() => onSelect({ kind: 'live' }, 0)}>
          <span className="live-dot" />
          <span className="side-name">LIVE</span>
          <span className="badge count">
            <User size={12} strokeWidth={2.2} />
            {liveCount}
          </span>
        </button>
        <button className={cls({ kind: 'all' }, 1)} onClick={() => onSelect({ kind: 'all' }, 1)}>
          <span className="side-name">Alle</span>
        </button>
        {factions.map((f, i) => {
          const filt: FactionFilter = { kind: 'faction', name: f.name };
          return (
            <button key={f.name} className={cls(filt, i + 2)} onClick={() => onSelect(filt, i + 2)}>
              <span className="side-name">{f.name}</span>
              {f.fighting && <span className="badge vs">VS</span>}
              <span className="badge count">
                <User size={12} strokeWidth={2.2} />
                {f.total}
              </span>
              <span className="badge alive">
                <Heart size={11} fill="currentColor" strokeWidth={0} />
                {f.alive}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
});
