import type { Theme } from './types';

export function resolveTheme(theme: Theme): 'light' | 'dark' {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return theme;
}

export function applyTheme(theme: Theme, accent: string): void {
  const root = document.documentElement;
  const resolved = resolveTheme(theme);
  root.classList.toggle('dark', resolved === 'dark');
  root.style.setProperty('--accent', accent);
}

export async function initTheme(): Promise<void> {
  const { loadSettings } = await import('./storage');
  const s = await loadSettings();
  applyTheme(s.theme, s.accent);
}
