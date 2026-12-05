import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowLeft, Check, Globe, MapPin, Plus, Shield, Skull, Sparkle, Swords, Tag, Trash2 } from 'lucide-react';
import { fetchNui, useNuiEvent } from '../../nui';
import { ALL_PERMS } from '../../types';
import type { AdminEntry, PermKey, Perms, SocialKey } from '../../types';
import './admin.css';

interface Props {
  query: string;
  onBack: () => void;
}

const PERMS: { key: PermKey; label: string; Icon: typeof Shield }[] = [
  { key: 'aduty', label: 'Aduty', Icon: Shield },
  { key: 'noclip', label: 'NoClip', Icon: Activity },
  { key: 'killfeed', label: 'Killfeed', Icon: Sparkle },
  { key: 'fightmode', label: 'Fightmode', Icon: Swords },
  { key: 'nametags', label: 'Nametags', Icon: Tag },
  { key: 'teleport', label: 'Teleport', Icon: MapPin },
  { key: 'announce', label: 'Ankündigung', Icon: Globe },
  { key: 'killme', label: 'Kill Me', Icon: Skull },
];

const SOCIALS: { key: SocialKey; label: string; prefix: string }[] = [
  { key: 'twitch', label: 'Twitch', prefix: 'twitch.tv/' },
  { key: 'youtube', label: 'YouTube', prefix: 'youtube.com/@' },
  { key: 'tiktok', label: 'TikTok', prefix: 'tiktok.com/@' },
  { key: 'instagram', label: 'Instagram', prefix: 'instagram.com/' },
  { key: 'kick', label: 'Kick', prefix: 'kick.com/' },
  { key: 'x', label: 'X', prefix: 'x.com/' },
];

interface Form {
  original?: string;
  target: string;
  label: string;
  avatar: string;
  note: string;
  socials: Record<SocialKey, string>;
  perms: Perms;
}

const emptySocials = (): Record<SocialKey, string> => ({ twitch: '', youtube: '', tiktok: '', instagram: '', kick: '', x: '' });

const blank = (): Form => ({ target: '', label: '', avatar: '', note: '', socials: emptySocials(), perms: { ...ALL_PERMS } });

const fromEntry = (e: AdminEntry): Form => ({
  original: e.identifier,
  target: e.identifier,
  label: e.label ?? '',
  avatar: e.customAvatar ?? '',
  note: e.note ?? '',
  socials: { ...emptySocials(), ...e.socials, twitch: e.twitch ?? e.socials?.twitch ?? '' },
  perms: { ...ALL_PERMS, ...e.perms },
});

const displayName = (e: AdminEntry) => e.label || e.name;

export function AdminView({ query, onBack }: Props) {
  const [entries, setEntries] = useState<AdminEntry[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const firstLoad = useRef(true);

  useNuiEvent<{ list: AdminEntry[]; saved?: string } | AdminEntry[]>('admin:list', (d) => {
    const list = (Array.isArray(d) ? d : d?.list) ?? [];
    const savedId = Array.isArray(d) ? undefined : d?.saved;
    setEntries(list);
    setError('');
    const pick = (id: string | null | undefined) => {
      const e = id ? list.find((x) => x.identifier === id) : undefined;
      setSelected(e ? e.identifier : null);
      setForm(e ? fromEntry(e) : blank());
    };
    if (savedId) {
      pick(savedId);
      setSaved(true);
    } else if (firstLoad.current) {
      pick(list[0]?.identifier);
    } else {
      setSelected((cur) => {
        if (cur && !list.some((x) => x.identifier === cur)) {
          setForm(blank());
          return null;
        }
        return cur;
      });
    }
    firstLoad.current = false;
  });
  useNuiEvent<string>('admin:error', (msg) => {
    setError(msg ?? '');
    setSaved(false);
  });

  useEffect(() => {
    fetchNui('adminList');
  }, []);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 1800);
    return () => clearTimeout(t);
  }, [saved]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!entries || !q) return entries;
    return entries.filter(
      (e) =>
        displayName(e).toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.identifier.toLowerCase().includes(q) ||
        Object.values(e.socials ?? {}).some((v) => v?.includes(q)) ||
        (e.online !== undefined && String(e.online).startsWith(q)),
    );
  }, [entries, query]);

  const current = selected ? entries?.find((e) => e.identifier === selected) : undefined;

  const select = (e: AdminEntry | null) => {
    setSelected(e?.identifier ?? null);
    setForm(e ? fromEntry(e) : blank());
    setError('');
    setSaved(false);
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setError('');
    setSaved(false);
  };

  const save = () => {
    if (!form.target.trim()) {
      setError('ID oder Identifier fehlt');
      return;
    }
    fetchNui('adminSave', { ...form, target: form.target.trim() });
  };

  const remove = () => {
    if (current) fetchNui('adminRemove', { identifier: current.identifier });
  };

  const allOn = PERMS.every((p) => form.perms[p.key]);
  const setAllPerms = (on: boolean) => set('perms', Object.fromEntries(PERMS.map((p) => [p.key, on])) as Perms);

  const inputKeys = (ev: React.KeyboardEvent<HTMLInputElement>) => {
    ev.stopPropagation();
    if (ev.key === 'Enter') save();
    if (ev.key === 'Escape') ev.currentTarget.blur();
  };

  const field = (label: string, value: string, onChange: (v: string) => void, placeholder: string, prefix?: string) => (
    <label className="adm-field" key={label}>
      <span className="adm-label">{label}</span>
      <span className="search adm-input">
        {prefix && <span className="adm-prefix">{prefix}</span>}
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={inputKeys}
          placeholder={placeholder}
          spellCheck={false}
        />
      </span>
    </label>
  );

  const avatarSrc = form.avatar.trim() || current?.avatar;

  return (
    <>
      <div className="toolbar">
        <div className="tb-group">
          <button className="tb-btn" onClick={onBack} tabIndex={-1}>
            <ArrowLeft size={14} strokeWidth={2.6} />
            Spieler
          </button>
          <span className="adm-count">{entries ? `${entries.length} Creator` : ''}</span>
        </div>
        <div className="tb-group">
          <button className={`tb-btn toggle${selected === null ? ' on' : ''}`} onClick={() => select(null)} tabIndex={-1}>
            <Plus size={14} strokeWidth={2.6} />
            Neuer Creator
          </button>
        </div>
      </div>
      <div className="adm-body">
        <div className="adm-list scroll">
          {shown === null && <div className="grid-empty">Lädt...</div>}
          {shown?.length === 0 && <div className="grid-empty">{entries?.length ? 'Keine Treffer' : 'Noch keine Creator'}</div>}
          {shown?.map((e) => (
            <button
              key={e.identifier}
              className={`adm-item${selected === e.identifier ? ' on' : ''}${e.online === undefined ? ' off' : ''}`}
              onClick={() => select(e)}
              tabIndex={-1}
            >
              <span className={`adm-avatar${e.live ? ' live' : ''}`}>
                {e.avatar ? <img src={e.avatar} alt="" draggable={false} /> : <span>{displayName(e).charAt(0).toUpperCase()}</span>}
              </span>
              <span className="adm-who">
                <span className="adm-name">{displayName(e)}</span>
                <span className="adm-sub">
                  {e.online !== undefined && <i className="adm-online" />}
                  {e.online !== undefined ? `ID ${e.online}` : 'offline'}
                  {e.twitch && ` · ${e.twitch}`}
                </span>
              </span>
              {e.live && (
                <span className="adm-live">
                  <i />
                  LIVE
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="adm-editor scroll">
          <div className="adm-head">
            <span className={`adm-avatar big${current?.live ? ' live' : ''}`}>
              {avatarSrc ? (
                <img src={avatarSrc} alt="" draggable={false} />
              ) : (
                <span>{(form.label || current?.name || '+').charAt(0).toUpperCase()}</span>
              )}
            </span>
            <span className="adm-who">
              <span className="adm-title">{current ? form.label || current.name : 'Neuer Creator'}</span>
              <span className="adm-sub">
                {current ? (
                  <>
                    {current.online !== undefined && <i className="adm-online" />}
                    {current.online !== undefined ? `Online · ID ${current.online}` : 'Offline'}
                    {current.live && <span className="adm-live-text">· live auf Twitch</span>}
                    {current.created && ` · seit ${new Date(current.created * 1000).toLocaleDateString('de-DE')}`}
                  </>
                ) : (
                  'Server-ID oder license eintragen, Rechte wählen, speichern.'
                )}
              </span>
            </span>
            {current && (
              <button className="adm-remove" onClick={remove} tabIndex={-1}>
                <Trash2 size={14} strokeWidth={2.2} />
                Entfernen
              </button>
            )}
          </div>

          <div className="adm-section">Allgemein</div>
          <div className="adm-grid two">
            {field('Identifier', form.target, (v) => set('target', v), 'ID oder license:...')}
            {field('Anzeigename', form.label, (v) => set('label', v), current?.name ?? 'Standard: Spielername')}
            {field('Avatar-URL', form.avatar, (v) => set('avatar', v), 'leer = Twitch-Avatar')}
            {field('Notiz', form.note, (v) => set('note', v), 'nur für Admins sichtbar')}
          </div>

          <div className="adm-section">Social Media</div>
          <div className="adm-grid three">
            {SOCIALS.map((s) =>
              field(s.label, form.socials[s.key], (v) => set('socials', { ...form.socials, [s.key]: v }), '', s.prefix),
            )}
          </div>

          <div className="adm-section">
            Rechte
            <button className="adm-link" onClick={() => setAllPerms(!allOn)} tabIndex={-1}>
              {allOn ? 'Alle aus' : 'Alle an'}
            </button>
          </div>
          <div className="adm-grid four">
            {PERMS.map(({ key, label, Icon }) => (
              <button
                key={key}
                className={`tb-btn toggle adm-perm${form.perms[key] ? ' on' : ''}`}
                onClick={() => set('perms', { ...form.perms, [key]: !form.perms[key] })}
                tabIndex={-1}
              >
                <Icon size={14} strokeWidth={2} />
                <span>{label}</span>
                <i className="dot" />
              </button>
            ))}
          </div>

          <div className="adm-foot">
            <span className={`adm-msg${error ? ' err' : saved ? ' ok' : ''}`}>{error || (saved ? 'Gespeichert' : '')}</span>
            {current && (
              <button className="tb-btn" onClick={() => select(current)} tabIndex={-1}>
                Verwerfen
              </button>
            )}
            <button className="adm-save" onClick={save} tabIndex={-1}>
              {current ? <Check size={15} strokeWidth={2.6} /> : <Plus size={15} strokeWidth={2.6} />}
              {current ? 'Speichern' : 'Hinzufügen'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
