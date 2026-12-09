import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmployeeService } from './employee-service';
import { Icon } from './icon';
import { Employee } from './models';

interface DayCell {
  day: number;
  date: string;
  count: number;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Icon],
  template: `
    <h1>Dashboard</h1>

    <div class="cards">
      <div class="card"><span>Total Employees</span><strong>{{ total() }}</strong></div>
      <div class="card"><span>Active</span><strong>{{ active() }}</strong></div>
      <a class="card card-link" routerLink="/leaves"><span>On Leave</span><strong>{{ onLeave() }}</strong></a>
      <div class="card"><span>Present Today</span><strong>{{ presentToday() }}</strong></div>
    </div>

    <div class="dashboard-grid">
      <section class="panel calendar">
        <div class="calendar-header">
          <button class="btn small icon-btn" (click)="shiftMonth(-1)" aria-label="Previous month">
            <app-icon name="prev" [size]="15" />
          </button>
          <strong>{{ monthLabel() }}</strong>
          <button class="btn small icon-btn" (click)="shiftMonth(1)" aria-label="Next month">
            <app-icon name="next" [size]="15" />
          </button>
        </div>

        <div class="calendar-grid weekdays">
          @for (w of weekdays; track w) {
            <span>{{ w }}</span>
          }
        </div>

        <div class="calendar-grid">
          @for (c of cells(); track $index) {
            @if (c) {
              <button
                class="day"
                [class.selected]="c.date === selected()"
                [class.today]="c.date === svc.today()"
                (click)="selected.set(c.date)"
              >
                <span>{{ c.day }}</span>
                @if (c.count > 0) {
                  <small class="day-count">{{ c.count }}</small>
                }
              </button>
            } @else {
              <span class="day blank"></span>
            }
          }
        </div>

        <button class="btn small today-btn" (click)="goToday()">Go to today</button>
        <p class="muted legend">Day badge shows how many employees clocked in.</p>
      </section>

      <section class="panel table-wrap">
        <div class="table-title">
          <strong>Time In / Time Out</strong>
          <span class="muted">{{ selectedLabel() }}</span>
        </div>
        <table>
          <thead>
            <tr><th>Employee</th><th>Time In</th><th>Time Out</th></tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.emp.id) {
              <tr>
                <td>{{ r.emp.name }}</td>
                <td class="num-col">{{ r.rec?.timeIn ?? '--' }}</td>
                <td class="num-col">{{ r.rec?.timeOut ?? '--' }}</td>
              </tr>
            } @empty {
              <tr><td colspan="3" class="empty">No employees yet.</td></tr>
            }
          </tbody>
        </table>
      </section>
    </div>

    <h2>Employees by Department</h2>
    <div class="panel">
      @for (d of departments(); track d.name) {
        <div class="bar-row">
          <span class="bar-label">{{ d.name }}</span>
          <div class="bar"><div class="bar-fill" [style.width.%]="d.percent"></div></div>
          <span class="num-col">{{ d.count }}</span>
        </div>
      }
    </div>
  `,
})
export class Dashboard {
  svc = inject(EmployeeService);

  weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  month = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  selected = signal(this.svc.today());

  total = computed(() => this.svc.employees().length);
  active = computed(() => this.svc.employees().filter((e) => e.status === 'Active').length);
  onLeave = computed(() => this.svc.employees().filter((e) => e.status === 'On Leave').length);
  presentToday = computed(() => this.svc.attendance().filter((r) => r.date === this.svc.today()).length);

  monthLabel = computed(() =>
    this.month().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  );

  cells = computed<(DayCell | null)[]>(() => {
    const first = this.month();
    const y = first.getFullYear();
    const m = first.getMonth();
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    const counts = new Map<string, number>();
    for (const r of this.svc.attendance()) {
      counts.set(r.date, (counts.get(r.date) ?? 0) + 1);
    }

    const result: (DayCell | null)[] = Array(first.getDay()).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      result.push({ day: d, date, count: counts.get(date) ?? 0 });
    }
    return result;
  });

  shiftMonth(delta: number) {
    const m = this.month();
    this.month.set(new Date(m.getFullYear(), m.getMonth() + delta, 1));
  }

  goToday() {
    const t = new Date();
    this.month.set(new Date(t.getFullYear(), t.getMonth(), 1));
    this.selected.set(this.svc.today());
  }

  selectedLabel = computed(() =>
    new Date(this.selected() + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
  );

  rows = computed(() =>
    this.svc.employees().map((emp: Employee) => ({
      emp,
      rec: this.svc.recordOn(emp.id, this.selected()),
    }))
  );

  departments = computed(() => {
    const counts: Record<string, number> = {};
    for (const e of this.svc.employees()) {
      counts[e.department] = (counts[e.department] ?? 0) + 1;
    }
    const max = Math.max(1, ...Object.values(counts));
    return Object.entries(counts).map(([name, count]) => ({
      name,
      count,
      percent: (count / max) * 100,
    }));
  });
}
