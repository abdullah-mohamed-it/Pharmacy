import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { uid } from '../../shared/utils/format';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-users',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    LucideAngularModule,
    PageHeaderComponent,
    StatusLabelComponent,
    ModalComponent,
  ],
  template: `
    <div class="space-y-5">
      <app-page-header [title]="app.t('المستخدمون والصلاحيات', 'Users & Roles')">
        <div actions>
          <button type="button" (click)="open.set(true)" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة مستخدم', 'Add User') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('المستخدم', 'User') }}</th>
                <th [class]="tableThCls">{{ app.t('البريد الإلكتروني', 'Email') }}</th>
                <th [class]="tableThCls">{{ app.t('الدور الوظيفي', 'Role') }}</th>
                <th [class]="tableThCls">{{ app.t('الفرع', 'Branch') }}</th>
                <th [class]="tableThCls">{{ app.t('آخر دخول', 'Last Login') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراء', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (u of app.state().users; track u.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-semibold'">{{ u.name }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ u.email }}</td>
                  <td [class]="tableTdCls">{{ app.t(u.roleLabelAr, u.roleLabelEn) }}</td>
                  <td [class]="tableTdCls">{{ u.branch }}</td>
                  <td [class]="tableTdCls + ' text-xs text-[#737686]'">{{ u.lastLogin }}</td>
                  <td [class]="tableTdCls">
                    <app-status-label
                      [tone]="u.active ? 'success' : 'neutral'"
                      [label]="u.active ? app.t('نشط', 'Active') : app.t('معطل', 'Disabled')"
                    />
                  </td>
                  <td [class]="tableTdCls">
                    <button
                      type="button"
                      (click)="toggleActive(u.id)"
                      [class]="btnSecondaryCls + ' px-3 py-1 text-xs'"
                    >
                      {{ u.active ? app.t('تعطيل', 'Disable') : app.t('تفعيل', 'Enable') }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal
        [open]="open()"
        [title]="app.t('إضافة مستخدم جديد', 'Add User')"
        size="sm"
        (closed)="open.set(false)"
      >
        <form id="usr-f" (ngSubmit)="addUser()" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('الاسم الكامل', 'Full Name') }}
            </label>
            <input required name="name" [(ngModel)]="form.name" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('البريد الإلكتروني', 'Email') }}
            </label>
            <input type="email" required name="email" [(ngModel)]="form.email" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('الدور الوظيفي', 'Role') }}
            </label>
            <select name="role" [(ngModel)]="form.role" [class]="inputCls">
              @for (r of app.state().roles; track r.id) {
                <option [value]="r.id">{{ app.t(r.nameAr, r.nameEn) }}</option>
              }
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('الفرع', 'Branch') }}
            </label>
            <input name="branch" [(ngModel)]="form.branch" [class]="inputCls" />
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="open.set(false)" [class]="btnSecondaryCls">
            {{ app.t('إلغاء', 'Cancel') }}
          </button>
          <button type="submit" form="usr-f" [class]="btnPrimaryCls">
            {{ app.t('حفظ', 'Save') }}
          </button>
        </div>
      </app-modal>
    </div>
  `,
})
export class UsersComponent {
  readonly app = inject(AppStateService);
  readonly open = signal(false);

  form: { name: string; email: string; role: string; branch: string } = {
    name: '',
    email: '',
    role: 'pharmacist',
    branch: 'الفرع الرئيسي',
  };

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  toggleActive(id: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      users: prev.users.map((x) => (x.id === id ? { ...x, active: !x.active } : x)),
    }));
  }

  addUser(): void {
    if (!this.form.name.trim() || !this.form.email.trim()) return;
    const matchedRole = this.app.state().roles.find((r) => r.id === this.form.role);
    const initials =
      this.form.name
        .split(' ')
        .filter((w) => !w.includes('.') && w.length > 0)
        .slice(0, 2)
        .map((w) => w[0])
        .join('') || 'AR';

    this.app.updateState((prev) => ({
      ...prev,
      users: [
        ...prev.users,
        {
          id: uid('u'),
          name: this.form.name.trim(),
          email: this.form.email.trim(),
          role: this.form.role,
          roleLabelAr: matchedRole?.nameAr || this.form.role,
          roleLabelEn: matchedRole?.nameEn || this.form.role,
          branch: this.form.branch,
          lastLogin: this.app.t('لم يدخل بعد', 'Never'),
          active: true,
          initials,
        },
      ],
    }));
    this.app.notify(this.app.t('تمت إضافة المستخدم', 'User added'));
    this.form = { name: '', email: '', role: 'pharmacist', branch: 'الفرع الرئيسي' };
    this.open.set(false);
  }
}
