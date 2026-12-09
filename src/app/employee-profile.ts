import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EmployeeService } from './employee-service';
import { Icon } from './icon';
import { CivilStatus, Employee, EmployeeDetails, Gender, Status } from './models';
import { badgeClass, bgImage, initialsOf, squareAvatar } from './utils';

@Component({
  selector: 'app-employee-profile',
  imports: [FormsModule, RouterLink, Icon],
  template: `
    <div class="page-header">
      <h1>Employee Profile</h1>
      <a class="btn with-icon" routerLink="/employees">
        <app-icon name="back" [size]="15" /> Back to employees
      </a>
    </div>

    @if (employee(); as e) {
      <div class="profile-grid">
        <section class="panel profile-card">
          <span class="avatar large" [style.background-image]="photoCss()">{{ details().photo ? '' : initials() }}</span>
          <h2>{{ e.name }}</h2>
          <p class="muted">{{ e.position }} - {{ e.department }}</p>
          <span [class]="badgeClass(e.status)">{{ e.status }}</span>
          <p class="muted">{{ e.email }}</p>
          @if (tenure()) {
            <p class="muted">With the company {{ tenure() }}</p>
          }

          <input #photo type="file" accept="image/png,image/jpeg,image/webp" hidden (change)="onPhoto(photo)" />
          <div class="actions">
            <button class="btn" type="button" (click)="photo.click()">Change photo</button>
            @if (details().photo) {
              <button class="btn danger" type="button" (click)="removePhoto()">Remove</button>
            }
          </div>
          @if (photoError()) { <p class="error">{{ photoError() }}</p> }

          <ul class="stat-list">
            <li><span>Days present this month</span><strong>{{ stats().present }}</strong></li>
            <li><span>Approved leaves</span><strong>{{ stats().leaves }}</strong></li>
            <li><span>Incident reports</span><strong>{{ stats().incidents }}</strong></li>
            <li><span>Documents on file</span><strong>{{ stats().documents }}</strong></li>
          </ul>
        </section>

        <form class="panel form" (ngSubmit)="save()">
          <h3 class="section-title">Employment</h3>
          <div class="grid">
            <label>Full name <input name="name" [(ngModel)]="empForm.name" required /></label>
            <label>Email <input name="email" type="email" [(ngModel)]="empForm.email" required /></label>
            <label>Department <input name="department" [(ngModel)]="empForm.department" required /></label>
            <label>Position <input name="position" [(ngModel)]="empForm.position" required /></label>
            <label>Status
              <select name="status" [(ngModel)]="empForm.status">
                @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
              </select>
            </label>
            <label>Date hired <input name="hireDate" type="date" [(ngModel)]="detForm.hireDate" /></label>
          </div>

          <h3 class="section-title">Personal details</h3>
          <div class="grid">
            <label>Birth date <input name="birthDate" type="date" [(ngModel)]="detForm.birthDate" /></label>
            <label>Gender
              <select name="gender" [(ngModel)]="detForm.gender">
                <option value="">--</option>
                @for (g of genders; track g) { <option [value]="g">{{ g }}</option> }
              </select>
            </label>
            <label>Civil status
              <select name="civilStatus" [(ngModel)]="detForm.civilStatus">
                <option value="">--</option>
                @for (c of civilStatuses; track c) { <option [value]="c">{{ c }}</option> }
              </select>
            </label>
            <label>Phone <input name="phone" [(ngModel)]="detForm.phone" placeholder="09XX XXX XXXX" /></label>
            <label class="wide">Home address <input name="address" [(ngModel)]="detForm.address" /></label>
          </div>

          <h3 class="section-title">Emergency contact</h3>
          <div class="grid">
            <label>Name <input name="emergencyName" [(ngModel)]="detForm.emergencyName" /></label>
            <label>Relationship <input name="emergencyRelation" [(ngModel)]="detForm.emergencyRelation" placeholder="e.g. Spouse, Mother" /></label>
            <label>Phone <input name="emergencyPhone" [(ngModel)]="detForm.emergencyPhone" /></label>
          </div>

          <h3 class="section-title">Government IDs</h3>
          <div class="grid">
            <label>SSS number <input name="sssNo" [(ngModel)]="detForm.sssNo" placeholder="00-0000000-0" /></label>
            <label>PhilHealth number <input name="philhealthNo" [(ngModel)]="detForm.philhealthNo" placeholder="00-000000000-0" /></label>
            <label>Pag-IBIG number <input name="pagibigNo" [(ngModel)]="detForm.pagibigNo" placeholder="0000-0000-0000" /></label>
            <label>TIN <input name="tin" [(ngModel)]="detForm.tin" placeholder="000-000-000" /></label>
          </div>

          @if (error()) { <p class="error">{{ error() }}</p> }
          <div class="actions">
            <button type="submit" class="btn primary">Save changes</button>
            <button type="button" class="btn" (click)="discard()">Discard changes</button>
            @if (saved()) {
              <span class="saved"><app-icon name="check" [size]="15" /> Saved</span>
            }
          </div>
        </form>
      </div>
    } @else {
      <div class="panel empty">Employee not found. They may have been deleted.</div>
    }
  `,
})
export class EmployeeProfile {
  private svc = inject(EmployeeService);
  private id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => Number(p.get('id')))),
    { initialValue: 0 }
  );

  badgeClass = badgeClass;
  statuses: Status[] = ['Active', 'On Leave', 'Inactive'];
  genders: Exclude<Gender, ''>[] = ['Male', 'Female', 'Other'];
  civilStatuses: Exclude<CivilStatus, ''>[] = ['Single', 'Married', 'Widowed', 'Separated'];

  employee = computed(() => this.svc.employees().find((e) => e.id === this.id()));
  details = computed(() => this.svc.detailsOf(this.id()));
  initials = computed(() => initialsOf(this.employee()?.name ?? ''));
  photoCss = computed(() => bgImage(this.details().photo));

  empForm: Employee = { id: 0, name: '', email: '', department: '', position: '', status: 'Active' };
  detForm: EmployeeDetails = this.svc.detailsOf(0);
  error = signal('');
  photoError = signal('');
  saved = signal(false);

  constructor() {
    effect(() => {
      const emp = this.employee();
      if (emp) untracked(() => this.resetForms(emp));
    });
  }

  tenure = computed(() => {
    const hired = this.details().hireDate;
    if (!hired) return '';
    const start = new Date(`${hired}T00:00:00`);
    if (Number.isNaN(start.getTime())) return '';

    const now = new Date();
    let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    if (now.getDate() < start.getDate()) months--;
    if (months < 0) return 'starting soon';

    const years = Math.floor(months / 12);
    const rem = months % 12;
    const parts = [];
    if (years) parts.push(`${years} yr${years > 1 ? 's' : ''}`);
    if (rem || !years) parts.push(`${rem} mo${rem === 1 ? '' : 's'}`);
    return `for ${parts.join(' ')}`;
  });

  stats = computed(() => {
    const id = this.id();
    const month = this.svc.today().slice(0, 7);
    return {
      present: this.svc.attendance().filter((r) => r.employeeId === id && r.date.startsWith(month)).length,
      leaves: this.svc.leaves().filter((l) => l.employeeId === id && l.status === 'Approved').length,
      incidents: this.svc.incidents().filter((i) => i.employeeId === id).length,
      documents: this.svc.documents().filter((d) => d.employeeId === id).length,
    };
  });

  private resetForms(emp: Employee) {
    this.empForm = { ...emp };
    this.detForm = { ...this.svc.detailsOf(emp.id) };
  }

  private badId(value: string, lengths: number[]): boolean {
    if (!value.trim()) return false;
    return /[^\d\s-]/.test(value) || !lengths.includes(value.replace(/\D/g, '').length);
  }

  private validate(id: number): string {
    const email = this.empForm.email.trim();
    if (!this.empForm.name.trim()) return 'Please enter a name.';
    if (!/^\S+@\S+\.\S+$/.test(email)) return 'Please enter a valid email address.';
    if (this.svc.employees().some((e) => e.id !== id && e.email.toLowerCase() === email.toLowerCase())) {
      return 'Another employee already uses that email.';
    }
    if (!this.empForm.department.trim() || !this.empForm.position.trim()) return 'Department and position are required.';
    if (this.detForm.birthDate && this.detForm.birthDate > this.svc.today()) return 'Birth date cannot be in the future.';

    const phoneRe = /^[\d\s+()-]{7,20}$/;
    if (this.detForm.phone.trim() && !phoneRe.test(this.detForm.phone.trim())) return 'Please enter a valid phone number.';
    if (this.detForm.emergencyPhone.trim() && !phoneRe.test(this.detForm.emergencyPhone.trim())) {
      return 'Please enter a valid emergency contact phone.';
    }

    if (this.badId(this.detForm.sssNo, [10])) return 'SSS number should have 10 digits.';
    if (this.badId(this.detForm.philhealthNo, [12])) return 'PhilHealth number should have 12 digits.';
    if (this.badId(this.detForm.pagibigNo, [12])) return 'Pag-IBIG number should have 12 digits.';
    if (this.badId(this.detForm.tin, [9, 12])) return 'TIN should have 9 or 12 digits.';
    return '';
  }

  save() {
    const emp = this.employee();
    if (!emp) return;

    const problem = this.validate(emp.id);
    if (problem) return this.error.set(problem);
    this.error.set('');

    this.svc.update({
      ...emp,
      name: this.empForm.name.trim(),
      email: this.empForm.email.trim(),
      department: this.empForm.department.trim(),
      position: this.empForm.position.trim(),
      status: this.empForm.status,
    });

    this.svc.saveDetails({
      ...this.detForm,
      employeeId: emp.id,
      photo: this.details().photo,
      phone: this.detForm.phone.trim(),
      address: this.detForm.address.trim(),
      emergencyName: this.detForm.emergencyName.trim(),
      emergencyRelation: this.detForm.emergencyRelation.trim(),
      emergencyPhone: this.detForm.emergencyPhone.trim(),
      sssNo: this.detForm.sssNo.trim(),
      philhealthNo: this.detForm.philhealthNo.trim(),
      pagibigNo: this.detForm.pagibigNo.trim(),
      tin: this.detForm.tin.trim(),
    });

    this.saved.set(true);
    setTimeout(() => this.saved.set(false), 2500);
  }

  discard() {
    const emp = this.employee();
    if (emp) this.resetForms(emp);
    this.error.set('');
  }

  async onPhoto(input: HTMLInputElement) {
    const emp = this.employee();
    const file = input.files?.[0];
    input.value = '';
    if (!emp || !file) return;
    if (file.size > 5 * 1024 * 1024) return this.photoError.set('Please choose an image under 5 MB.');

    try {
      const photo = await squareAvatar(file);
      if (this.id() === emp.id) {
        this.svc.saveDetails({ ...this.svc.detailsOf(emp.id), photo });
        this.photoError.set('');
      }
    } catch {
      if (this.id() === emp.id) this.photoError.set('That file could not be read as an image.');
    }
  }

  removePhoto() {
    const emp = this.employee();
    if (emp) this.svc.saveDetails({ ...this.svc.detailsOf(emp.id), photo: null });
  }
}
