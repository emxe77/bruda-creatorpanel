import { memo } from 'react';
import type { FightHudData } from '../../types';
import './hud.css';

function fmt(t: number | null): string {
  if (t === null) return '∞';
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const FightHud = memo(function FightHud({ data }: { data: FightHudData }) {
  if (!data.visible) return null;
  const inf = data.time === null;
  return (
    <div className="hud-wrap">
      <div className="hud ui-root">
        <i className="hud-line left" />
        <div className="hud-team a">
          <span className="hud-label">Team A</span>
          <span className="hud-name">{data.teamA}</span>
        </div>
        <span className="hud-score a">{data.scoreA}</span>
        <div className="hud-time">
          <span className="hud-label">Time</span>
          <span className={`hud-clock${inf ? ' inf' : ''}`}>{fmt(data.time)}</span>
        </div>
        <span className="hud-score b">{data.scoreB}</span>
        <div className="hud-team b">
          <span className="hud-label">Team B</span>
          <span className="hud-name">{data.teamB}</span>
        </div>
        <i className="hud-line right" />
        <i className="hud-accent" />
      </div>
    </div>
  );
});
