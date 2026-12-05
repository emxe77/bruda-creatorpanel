import { ArrowDown, ArrowUp } from 'lucide-react';

interface Props {
  select?: string;
  enter: string;
  esc: string;
  className?: string;
}

export function KeyHints({ select, enter, esc, className }: Props) {
  return (
    <div className={`keyhints ${className ?? ''}`}>
      {select && (
        <>
          <span className="keycap arrows">
            <ArrowUp size={11} strokeWidth={3.2} />
            <ArrowDown size={11} strokeWidth={3.2} />
          </span>
          <span className="hint">{select}</span>
        </>
      )}
      <span className="keycap">Enter</span>
      <span className="hint">{enter}</span>
      <span className="keycap">Esc</span>
      <span className="hint">{esc}</span>
    </div>
  );
}
