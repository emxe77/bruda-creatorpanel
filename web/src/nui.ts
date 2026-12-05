import { useEffect, useRef } from 'react';

export const isEnvBrowser = (): boolean => !(window as unknown as { invokeNative?: unknown }).invokeNative;

const resourceName: string =
  (window as unknown as { GetParentResourceName?: () => string }).GetParentResourceName?.() ?? 'pruda-creatorpanel';

export async function fetchNui<T = unknown>(event: string, data: unknown = {}): Promise<T | undefined> {
  if (isEnvBrowser()) {
    devNuiLog.push({ event, data });
    window.dispatchEvent(new CustomEvent('dev:nui', { detail: { event, data } }));
    return undefined;
  }
  try {
    const res = await fetch(`https://${resourceName}/${event}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(data),
    });
    return (await res.json()) as T;
  } catch {
    return undefined;
  }
}

export const devNuiLog: { event: string; data: unknown }[] = [];

type Handler<T> = (data: T) => void;
const handlers = new Map<string, Set<Handler<unknown>>>();

window.addEventListener('message', (e: MessageEvent) => {
  const msg = e.data as { action?: string; data?: unknown } | null;
  if (!msg || typeof msg.action !== 'string') return;
  handlers.get(msg.action)?.forEach((h) => h(msg.data));
});

export function useNuiEvent<T>(action: string, handler: Handler<T>): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const fn: Handler<unknown> = (d) => ref.current(d as T);
    let set = handlers.get(action);
    if (!set) handlers.set(action, (set = new Set()));
    set.add(fn);
    return () => {
      set!.delete(fn);
    };
  }, [action]);
}

export function debugNui(action: string, data?: unknown): void {
  window.dispatchEvent(new MessageEvent('message', { data: { action, data } }));
}
