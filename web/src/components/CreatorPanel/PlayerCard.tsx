import { memo } from 'react';
import { MapPin } from 'lucide-react';
import { usePlayer } from '../../store/players';

interface Props {
  id: number;
  onTeleport?: (id: number) => void;
}

export const PlayerCard = memo(function PlayerCard({ id, onTeleport }: Props) {
  const p = usePlayer(id);
  if (!p) return <div className="pcard" />;
  const hp = p.dead ? 0 : Math.max(0, Math.min(100, Math.round(p.hp)));
  return (
    <div className={`pcard${p.dead ? ' dead' : ''}`}>
      <div className="pcard-top">
        <span className="pcard-id">ID {p.id}</span>
        {p.dead && <span className="pcard-tot">TOT</span>}
      </div>
      <div className="pcard-name" title={p.name}>
        {p.name}
      </div>
      <div className="pcard-faction">{p.faction}</div>
      <div className="pcard-hp">
        <div className="pcard-bar">
          <div className="pcard-fill" style={{ width: `${hp}%` }} />
        </div>
        <span className="pcard-hptext">{hp} HP</span>
      </div>
      <button className={`pcard-tp${onTeleport ? '' : ' locked'}`} onClick={() => onTeleport?.(p.id)} tabIndex={-1}>
        <MapPin className="pin" size={13} strokeWidth={2.4} />
        Teleportieren
      </button>
    </div>
  );
});
