import { memo, useMemo } from 'react';
import './particles.css';

interface Props {
  count: number;
  seed?: number;
  height?: number;
}

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export const Particles = memo(function Particles({ count, seed = 1, height }: Props) {
  const dots = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, () => {
      const purple = r() < 0.45;
      return {
        left: `${(r() * 100).toFixed(2)}%`,
        top: `${(r() * 100).toFixed(2)}%`,
        size: +(1.2 + r() * 1.6).toFixed(2),
        color: purple ? 'rgba(200,165,255,0.95)' : 'rgba(255,255,255,0.9)',
        drift: `${(14 + r() * 16).toFixed(1)}s`,
        twinkle: `${(2.5 + r() * 3.5).toFixed(1)}s`,
        delay: `-${(r() * 30).toFixed(1)}s`,
        dx: `${((r() - 0.5) * 30).toFixed(1)}px`,
        dy: `${(-20 - r() * 40).toFixed(1)}px`,
      };
    });
  }, [count, seed]);

  return (
    <div className="particles" aria-hidden style={height ? { bottom: 'auto', height } : undefined}>
      {dots.map((d, i) => (
        <i
          key={i}
          style={
            {
              left: d.left,
              top: d.top,
              width: d.size,
              height: d.size,
              background: d.color,
              boxShadow: `0 0 ${d.size * 2}px ${d.color}`,
              animationDuration: `${d.drift}, ${d.twinkle}`,
              animationDelay: `${d.delay}, ${d.delay}`,
              '--dx': d.dx,
              '--dy': d.dy,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
});
