import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PlayerCard } from './PlayerCard';

export const COLS = 5;
export const CARD_H = 177;
export const ROW_GAP = 11;
const ROW_H = CARD_H + ROW_GAP;
const OVERSCAN = 2;

interface Props {
  ids: number[];
  onTeleport?: (id: number) => void;
  resetKey: string;
}

export function PlayerGrid({ ids, onTeleport, resetKey }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState({ from: 0, to: 6 });
  const rows = Math.ceil(ids.length / COLS);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const total = rows * ROW_H;
    const k = el.scrollHeight > 0 ? Math.max(total, 1) / el.scrollHeight : 1;
    const top = el.scrollTop * k;
    const view = el.clientHeight * k;
    const from = Math.max(0, Math.floor(top / ROW_H) - OVERSCAN);
    const to = Math.min(rows, Math.ceil((top + view) / ROW_H) + OVERSCAN);
    setRange((r) => (r.from === from && r.to === to ? r : { from, to }));
  }, [rows]);

  useLayoutEffect(measure, [measure]);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [resetKey]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  const visible: JSX.Element[] = [];
  for (let r = range.from; r < range.to; r++) {
    const rowIds = ids.slice(r * COLS, r * COLS + COLS);
    if (rowIds.length === 0) break;
    visible.push(
      <div className="grid-row" key={r} style={{ transform: `translateY(${r * ROW_H}px)` }}>
        {rowIds.map((id) => (
          <PlayerCard key={id} id={id} onTeleport={onTeleport} />
        ))}
      </div>,
    );
  }

  return (
    <div className="grid scroll" ref={ref} onScroll={measure}>
      <div className="grid-space" style={{ height: rows ? rows * ROW_H - ROW_GAP : 0 }}>
        {visible}
      </div>
      {ids.length === 0 && <div className="grid-empty">Keine Spieler gefunden</div>}
    </div>
  );
}
