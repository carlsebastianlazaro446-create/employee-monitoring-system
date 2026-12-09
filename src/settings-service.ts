import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark' | 'system';
export type Accent = 'cobalt' | 'emerald' | 'violet' | 'coral';

export interface AppSettings {
  theme: Theme;
  accent: Accent;
  compact: boolean;
  companyName: string;
  sidebarCollapsed: boolean;
  lateAfter: string;
  payLagDays: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  accent: 'cobalt',
  compact: false,
  companyName: 'PulseDesk',
  sidebarCollapsed: false,
  lateAfter: '09:00',
  payLagDays: 5,
};

const STORAGE_KEY = 'employee-monitoring-settings';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private doc = inject(DOCUMENT);

  private _settings = signal<AppSettings>(this.load());
  readonly settings = this._settings.asReadonly();

  constructor() {
    effect(() => {
      const s = this._settings();
      this.apply(s);
      this.save(s);
    });

    if (typeof matchMedia !== 'undefined') {
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () =>
        this._settings.update((s) => ({ ...s }))
      );
    }
  }

  update<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    this._settings.update((s) => ({ ...s, [key]: value }));
  }

  reset() {
    this._settings.set({ ...DEFAULT_SETTINGS });
  }

  private apply(s: AppSettings) {
    const prefersDark =
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = s.theme === 'dark' || (s.theme === 'system' && prefersDark);

    const root = this.doc.documentElement;
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    root.setAttribute('data-accent', s.accent);
    root.setAttribute('data-density', s.compact ? 'compact' : 'comfortable');
  }

  private load(): AppSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private save(s: AppSettings) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {
      /* storage unavailable */
    }
  }
}
