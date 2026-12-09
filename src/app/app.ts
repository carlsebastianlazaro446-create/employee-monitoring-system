import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SettingsService } from '../settings-service';
import { AuthService, Role } from './auth-service';
import { Icon, IconName } from './icon';
import { ProfileService } from './profile-service';

interface NavLink {
  path: string;
  label: string;
  icon: IconName;
  exact: boolean;
  roles?: Role[];
}

const NAV_LINKS: NavLink[] = [
  { path: '/', label: 'Dashboard', icon: 'dashboard', exact: true, roles: ['Administrator', 'HR'] },
  { path: '/employees', label: 'Employees', icon: 'employees', exact: false, roles: ['Administrator', 'HR'] },
  { path: '/attendance', label: 'Attendance', icon: 'attendance', exact: false, roles: ['Administrator', 'HR'] },
  { path: '/leaves', label: 'Leaves', icon: 'leaves', exact: false, roles: ['Administrator', 'HR'] },
  { path: '/reports', label: 'Reports', icon: 'reports', exact: false, roles: ['Administrator', 'HR'] },
  { path: '/incidents', label: 'Incidents', icon: 'incidents', exact: false, roles: ['Administrator', 'HR'] },
  { path: '/documents', label: 'Documents', icon: 'documents', exact: false, roles: ['Administrator', 'HR'] },
  { path: '/payroll', label: 'Payroll', icon: 'payroll', exact: false, roles: ['Administrator'] },
  { path: '/settings', label: 'Settings', icon: 'settings', exact: false, roles: ['Administrator'] },
];

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  template: `
    <div class="layout">
      @if (user()) {
        <aside class="sidebar" [class.collapsed]="collapsed()">
          <div class="sidebar-header">
            <span class="brand">
              <span class="brand-mark"><app-icon name="brand" [size]="16" /></span>
              <span class="label">{{ name() }}</span>
            </span>
            <button class="toggle" (click)="collapsed.set(!collapsed())" aria-label="Toggle sidebar">
              <app-icon name="menu" [size]="17" />
            </button>
          </div>

          <nav class="sidebar-nav">
            @for (l of visibleLinks(); track l.path) {
              <a
                [routerLink]="l.path"
                routerLinkActive="active"
                [routerLinkActiveOptions]="{ exact: l.exact }"
                [title]="l.label"
              >
                <span class="icon"><app-icon [name]="l.icon" [size]="17" /></span>
                <span class="label">{{ l.label }}</span>
              </a>
            }
          </nav>

          <div class="sidebar-footer">
            <a class="sidebar-user" routerLink="/profile" routerLinkActive="active" title="My profile">
              <span class="avatar" [style.background-image]="avatarCss()">{{ profile().avatar ? '' : initials() }}</span>
              <span class="user-info label">
                <strong>{{ profile().name }}</strong>
                <small>{{ profile().role }}</small>
              </span>
            </a>
            <button class="logout" (click)="logout()" title="Sign out">
              <span class="icon"><app-icon name="logout" [size]="17" /></span>
              <span class="label">Sign out</span>
            </button>
          </div>
        </aside>
      }

      <div class="main">
        @if (user()) {
          <header class="topbar no-print">
            <span class="eyebrow">{{ name() }}</span>
            <span class="date-pill">{{ todayLabel }}</span>
          </header>
        }
        <main [class.content]="!!user()">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class App {
  private settingsSvc = inject(SettingsService);
  private profileSvc = inject(ProfileService);
  private auth = inject(AuthService);
  private router = inject(Router);

  user = this.auth.user;
  collapsed = signal(this.settingsSvc.settings().sidebarCollapsed);
  name = computed(() => this.settingsSvc.settings().companyName.trim() || 'PulseDesk');

  profile = this.profileSvc.profile;
  initials = this.profileSvc.initials;
  avatarCss = this.profileSvc.avatarCss;

  todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  visibleLinks = computed(() => {
    const role = this.user()?.role;
    return NAV_LINKS.filter((l) => !l.roles || (!!role && l.roles.includes(role)));
  });

  logout() {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
