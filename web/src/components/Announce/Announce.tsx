import { useEffect, useRef, useState } from 'react';
import { fetchNui } from '../../nui';
import { KeyHints } from '../common/KeyHints';

export function Announce({ onBack }: { onBack: () => void }) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);

  const send = () => {
    const message = text.trim();
    if (!message) return;
    fetchNui('announce', { message });
    onBack();
  };

  return (
    <div className="menu-wrap">
      <div className="menu ui-root">
        <h1 className="menu-title">Ankündigung</h1>
        <div className="menu-divider" />
        <label className="search" style={{ width: '100%', marginTop: 11 }}>
          <input
            ref={ref}
            value={text}
            maxLength={200}
            placeholder="Nachricht eingeben..."
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') send();
              if (e.key === 'Escape') onBack();
            }}
          />
        </label>
        <KeyHints className="menu-foot" enter="senden" esc="zurück" />
      </div>
    </div>
  );
}
