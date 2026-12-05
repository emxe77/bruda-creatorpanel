import { useEffect } from 'react';

export const BASE_W = 1920;
export const BASE_H = 1080;

function compute(): number {
  const forced = new URLSearchParams(location.search).get('scale');
  if (forced) return Number(forced) || 1;
  return Math.min(window.innerWidth / BASE_W, window.innerHeight / BASE_H);
}

export function useUiScale(): void {
  useEffect(() => {
    const apply = () => document.documentElement.style.setProperty('--ui-scale', String(compute()));
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, []);
}
