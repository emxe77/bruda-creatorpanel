import { memo } from 'react';
import { Activity, ArrowDown, ArrowUp, Globe, RotateCw, Shield, Skull, Sparkle, Swords, Tag } from 'lucide-react';
import type { Perms, SortKey, ToggleKey, Toggles } from '../../types';

interface Props {
  sort: SortKey;
  sortDir: 1 | -1;
  onSort: (k: SortKey) => void;
  toggles: Toggles;
  perms: Perms;
  onToggle: (k: ToggleKey) => void;
  onGlobe: () => void;
  onKillMe: () => void;
  onRefresh: () => void;
}

const TOGGLES: { key: ToggleKey; label: string; Icon: typeof Shield }[] = [
  { key: 'aduty', label: 'Aduty', Icon: Shield },
  { key: 'noclip', label: 'NoClip', Icon: Activity },
  { key: 'killfeed', label: 'Killfeed', Icon: Sparkle },
  { key: 'fightmode', label: 'Fightmode', Icon: Swords },
  { key: 'nametags', label: 'Nametags', Icon: Tag },
];

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name' },
  { key: 'hp', label: 'HP' },
];

export const Toolbar = memo(function Toolbar({ sort, sortDir, onSort, toggles, perms, onToggle, onGlobe, onKillMe, onRefresh }: Props) {
  return (
    <div className="toolbar">
      <div className="tb-group">
        {SORTS.map(({ key, label }) => (
          <button key={key} className={`tb-btn sort${sort === key ? ' on' : ''}`} onClick={() => onSort(key)} tabIndex={-1}>
            {label}
            {sort === key &&
              (sortDir === 1 ? <ArrowUp size={14} strokeWidth={2.6} /> : <ArrowDown size={14} strokeWidth={2.6} />)}
          </button>
        ))}
      </div>
      <div className="tb-group">
        {TOGGLES.map(({ key, label, Icon }) => (
          <button
            key={key}
            className={`tb-btn toggle${toggles[key] ? ' on' : ''}${perms[key] ? '' : ' locked'}`}
            onClick={() => perms[key] && onToggle(key)}
            tabIndex={-1}
            aria-pressed={toggles[key]}
          >
            <Icon size={14} strokeWidth={2} />
            <span>{label}</span>
            <i className="dot" />
          </button>
        ))}
        <button
          className={`tb-btn icon${perms.announce ? '' : ' locked'}`}
          onClick={() => perms.announce && onGlobe()}
          tabIndex={-1}
          title="Ankündigung"
        >
          <Globe size={15} strokeWidth={2} />
        </button>
        <button className={`tb-btn killme${perms.killme ? '' : ' locked'}`} onClick={() => perms.killme && onKillMe()} tabIndex={-1}>
          <Skull size={14} strokeWidth={2} />
          <span>Kill Me</span>
        </button>
        <button className="tb-btn icon" onClick={onRefresh} tabIndex={-1} title="Aktualisieren">
          <RotateCw size={15} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
});
