import { Injectable, computed, effect, signal } from '@angular/core';
import { bgImage, initialsOf, squareAvatar } from './utils';

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  role: string;
  avatar: string | null;
  memberSince: string;
}

interface AccountInfo {
  id: string;
  name: string;
  email: string;
  role: string;
}

const KEY_PREFIX = 'employee-monitoring-profile:';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private storageKey: string | null = null;

  private _profile = signal<UserProfile>(this.defaults({ name: '', email: '', role: '' }));
  readonly profile = this._profile.asReadonly();
  readonly initials = computed(() => initialsOf(this._profile().name));
  readonly avatarCss = computed(() => bgImage(this._profile().avatar));

  constructor() {
    effect(() => {
      const profile = this._profile();
      if (this.storageKey) this.save(this.storageKey, profile);
    });
  }

  switchTo(account: AccountInfo) {
    this.storageKey = KEY_PREFIX + account.id;
    this._profile.set({
      ...this.defaults(account),
      ...this.load(this.storageKey),
      role: account.role,
    });
  }

  clear() {
    this.storageKey = null;
    this._profile.set(this.defaults({ name: '', email: '', role: '' }));
  }

  update(patch: Partial<UserProfile>) {
    this._profile.update((profile) => ({ ...profile, ...patch }));
  }

  async setAvatar(file: File) {
    this.update({ avatar: await squareAvatar(file) });
  }

  private defaults(account: { name: string; email: string; role: string }): UserProfile {
    return {
      name: account.name,
      email: account.email,
      phone: '',
      role: account.role,
      avatar: null,
      memberSince: new Date().toLocaleDateString('en-CA'),
    };
  }

  private load(key: string): Partial<UserProfile> {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  private save(key: string, profile: UserProfile) {
    try {
      localStorage.setItem(key, JSON.stringify(profile));
    } catch {
      /* storage unavailable */
    }
  }
}
