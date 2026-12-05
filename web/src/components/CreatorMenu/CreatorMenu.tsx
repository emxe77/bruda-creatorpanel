import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { Perms, Streamer, ToggleKey, Toggles } from '../../types';
import { KeyHints } from '../common/KeyHints';
import { Particles } from '../common/Particles';
import './menu.css';

type Entry = { kind: 'link'; id: 'panel' | 'announce'; label: string } | { kind: 'toggle'; id: ToggleKey; label: string };

const ENTRIES: Entry[] = [
  { kind: 'link', id: 'panel', label: 'Creator Panel' },
  { kind: 'toggle', id: 'aduty', label: 'Aduty' },
  { kind: 'toggle', id: 'noclip', label: 'NoClip' },
  { kind: 'toggle', id: 'killfeed', label: 'Killfeed' },
  { kind: 'toggle', id: 'fightmode', label: 'Fightmode' },
  { kind: 'toggle', id: 'nametags', label: 'Nametags' },
  { kind: 'link', id: 'announce', label: 'Ankündigung' },
];

interface Props {
  streamers: Streamer[];
  toggles: Toggles;
  perms: Perms;
  initialIndex?: number;
  onToggle: (k: ToggleKey) => void;
  onOpenPanel: (live: boolean) => void;
  onAnnounce: () => void;
  onClose: () => void;
}

export function CreatorMenu({ streamers, toggles, perms, initialIndex = 0, onToggle, onOpenPanel, onAnnounce, onClose }: Props) {
  const entries = useMemo(
    () => ENTRIES.filter((e) => (e.kind === 'toggle' ? perms[e.id] : e.id !== 'announce' || perms.announce)),
    [perms],
  );
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const [index, setIndex] = useState(() => Math.min(initialIndex, entries.length - 1));
  const indexRef = useRef(index);
  indexRef.current = index;

  const activate = (e: Entry) => {
    if (e.kind === 'toggle') onToggle(e.id);
    else if (e.id === 'panel') onOpenPanel(false);
    else onAnnounce();
  };
  const activateRef = useRef(activate);
  activateRef.current = activate;

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        const d = ev.key === 'ArrowDown' ? 1 : -1;
        const n = entriesRef.current.length;
        setIndex((i) => (i + d + n) % n);
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        {
          const e = entriesRef.current[indexRef.current];
          if (e) activateRef.current(e);
        }
      } else if (ev.key === 'Escape' || ev.key === 'Backspace') {
        ev.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const shown = streamers.slice(0, 3);

  return (
    <div className="menu-wrap">
      <div className="menu ui-root">
        <Particles count={16} seed={7} height={60} />
        <h1 className="menu-title">Creator-Menü</h1>
        <button className="streamer" onClick={() => onOpenPanel(true)} tabIndex={-1}>
          <span className="avatars">
            {shown.map((s) => (
              <span className="avatar" key={s.id}>
                {s.avatar ? <img src={s.avatar} alt="" draggable={false} /> : <span className="avatar-fallback">{s.name.charAt(0)}</span>}
              </span>
            ))}
          </span>
          <span className="streamer-text">
            <span className="streamer-title">Streamer</span>
            <span className="streamer-live">
              <i className="live-dot" />
              {streamers.length} jetzt live
            </span>
          </span>
          <span className="streamer-go">
            <ChevronRight size={14} strokeWidth={2.6} />
          </span>
        </button>
        <div className="menu-divider" />
        <div className="menu-list">
          {entries.map((e, i) => (
            <button
              key={e.id}
              className={`menu-item${i === index ? ' selected' : ''}`}
              onClick={() => {
                setIndex(i);
                activate(e);
              }}
              onMouseEnter={() => setIndex(i)}
              tabIndex={-1}
            >
              <span className="menu-label">{e.label}</span>
              {e.kind === 'toggle' ? (
                <span className={`pill${toggles[e.id] ? ' on' : ''}`}>{toggles[e.id] ? 'An' : 'Aus'}</span>
              ) : (
                <ChevronRight className="chev" size={13} strokeWidth={2.2} />
              )}
            </button>
          ))}
        </div>
        <KeyHints className="menu-foot" select="wählen" enter="bestätigen" esc="schließen" />
      </div>
    </div>
  );
}
