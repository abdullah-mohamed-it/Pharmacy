import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ALL_VIEW_IDS } from '../../core/data/nav-config';
import { RoleDef, ViewId } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { uid } from '../../shared/utils/format';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
} from '../../shared/utils/ui-classes';

const COLOR_SWATCHES = ['#0057D9', '#007FB2', '#0F7A43', '#A14A05', '#6366F1', '#BA1A1A', '#008C7E'];

@Component({
  selector: 'app-roles',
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
      <app-page-header
        [title]="app.t('إدارة الأدوار الوظيفية', 'Job Roles Management')"
        [subtitle]="
          app.t(
            'أنشئ الأدوار الوظيفية للصيدلية ونسخ صلاحياتها ثم خصّص الشاشات لكل دور',
            'Create pharmacy roles, clone permissions, and manage screen access for each role'
          )
        "
      >
        <div actions>
          <button type="button" (click)="openNew()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة دور وظيفي', 'Add Role') }}</span>
          </button>
        </div>
      </app-page-header>

      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        @for (r of roleCards(); track r.id) {
          <div [class]="cardCls + ' p-5 flex flex-col gap-4'">
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                  [style.background-color]="r.color"
                >
                  <lucide-icon name="ShieldCheck" [size]="20" />
                </span>
                <div class="min-w-0">
                  <div class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                    {{ app.t(r.nameAr, r.nameEn) }}
                  </div>
                  <div class="text-[11px] font-data text-[#737686]">{{ r.code }}</div>
                </div>
              </div>
              <app-status-label
                [tone]="r.active ? 'success' : 'neutral'"
                [label]="r.active ? app.t('نشط', 'Active') : app.t('معطل', 'Disabled')"
              />
            </div>

            <p class="text-xs text-[#424654] dark:text-[#C3C6D7] min-h-[32px]">
              {{ r.description || app.t('دور وظيفي مخصص', 'Custom job role') }}
            </p>

            <!-- Metrics -->
            <div class="space-y-2 pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]">
              <div class="flex items-center justify-between text-xs">
                <span class="text-[#737686]">{{ app.t('الشاشات المسموح بها', 'Screens Granted') }}</span>
                <span class="font-data font-bold text-[#191B23] dark:text-[#E1E2ED]">
                  {{ r.permsCount }} / {{ totalViews }}
                </span>
              </div>
              <div class="h-1.5 w-full rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] overflow-hidden">
                <div
                  class="h-full rounded-full transition-[width]"
                  [style.background-color]="r.color"
                  [style.width.%]="r.permsPercent"
                ></div>
              </div>
              <div class="flex items-center justify-between text-xs text-[#737686]">
                <span>{{ app.t('عدد المستخدمين المرتبطين', 'Assigned Users') }}</span>
                <span class="font-data font-semibold text-[#191B23] dark:text-[#E1E2ED]">{{ r.usersCount }}</span>
              </div>
            </div>

            <!-- Actions -->
            <div class="flex items-center gap-2 pt-1">
              <button
                type="button"
                (click)="openPermissions(r.id)"
                [class]="btnPrimaryCls + ' flex-1 text-xs py-1.5'"
              >
                <lucide-icon name="Shield" [size]="14" />
                <span>{{ app.t('الصلاحيات', 'Permissions') }}</span>
              </button>
              <button
                type="button"
                (click)="openEdit(r)"
                [title]="app.t('تعديل الدور', 'Edit Role')"
                class="w-9 h-8 rounded-lg border border-[#DFE2F3] dark:border-[#323747] flex items-center justify-center text-[#424654] dark:text-[#C3C6D7] hover:bg-[#F2F3FE] dark:hover:bg-[#272C3B] cursor-pointer"
              >
                <lucide-icon name="Edit3" [size]="14" />
              </button>
              @if (!r.isSystem) {
                <button
                  type="button"
                  (click)="deleteRole(r.id)"
                  [title]="app.t('حذف الدور', 'Delete Role')"
                  class="w-9 h-8 rounded-lg border border-[#BA1A1A]/30 flex items-center justify-center text-[#BA1A1A] hover:bg-[#BA1A1A]/10 cursor-pointer"
                >
                  <lucide-icon name="Trash2" [size]="14" />
                </button>
              }
            </div>
          </div>
        }
      </div>

      <!-- Add / Edit Role Modal -->
      <app-modal
        [open]="modalOpen()"
        [title]="editingId() ? app.t('تعديل الدور الوظيفي', 'Edit Role') : app.t('إضافة دور وظيفي جديد', 'Add New Role')"
        size="md"
        (closed)="modalOpen.set(false)"
      >
        <form id="role-form" (ngSubmit)="saveRole()" class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('اسم الدور (عربي)', 'Role Name (AR)') }}</label>
              <input required name="nameAr" [(ngModel)]="form.nameAr" [placeholder]="app.t('مثال: محاسب صيدلية', 'e.g. Accountant')" [class]="inputCls" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('اسم الدور (إنجليزي)', 'Role Name (EN)') }}</label>
              <input required name="nameEn" [(ngModel)]="form.nameEn" placeholder="e.g. Accountant" [class]="inputCls" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('وصف الدور ومسؤولياته', 'Description') }}</label>
            <textarea rows="2" name="description" [(ngModel)]="form.description" [class]="inputCls"></textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1.5">{{ app.t('لون الشارة المميز', 'Badge Color') }}</label>
            <div class="flex items-center gap-2 flex-wrap">
              @for (c of colorSwatches; track c) {
                <button
                  type="button"
                  (click)="form.color = c"
                  class="w-7 h-7 rounded-full cursor-pointer transition-transform"
                  [style.background-color]="c"
                  [class]="form.color === c ? 'ring-2 ring-offset-2 ring-[#0057D9] scale-110' : 'opacity-80 hover:opacity-100'"
                ></button>
              }
            </div>
          </div>
          @if (!editingId()) {
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('نسخ الصلاحيات المبدئية من دور', 'Clone initial permissions from') }}</label>
              <select name="cloneFrom" [(ngModel)]="form.cloneFrom" [class]="inputCls">
                <option value="">{{ app.t('بدون صلاحيات (فارغ)', 'Empty (no permissions)') }}</option>
                @for (r of app.state().roles; track r.id) {
                  <option [value]="r.id">{{ app.t(r.nameAr, r.nameEn) }}</option>
                }
              </select>
            </div>
          }
          <label class="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer pt-1">
            <input type="checkbox" name="active" [(ngModel)]="form.active" class="rounded text-[#0057D9]" />
            <span>{{ app.t('دور نشط ومتاح للتعيين للمستخدمين', 'Active and assignable to users') }}</span>
          </label>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="modalOpen.set(false)" [class]="btnSecondaryCls">
            {{ app.t('إلغاء', 'Cancel') }}
          </button>
          <button type="submit" form="role-form" [class]="btnPrimaryCls">
            {{ app.t('حفظ الدور', 'Save Role') }}
          </button>
        </div>
      </app-modal>
    </div>
  `,
})
export class RolesComponent {
  readonly app = inject(AppStateService);

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly colorSwatches = COLOR_SWATCHES;
  readonly totalViews = ALL_VIEW_IDS.length;

  readonly modalOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  form = {
    nameAr: '',
    nameEn: '',
    description: '',
    color: '#0057D9',
    cloneFrom: 'cashier',
    active: true,
  };

  readonly roleCards = computed(() => {
    const s = this.app.state();
    return s.roles.map((r) => {
      const permsCount = r.id === 'admin' ? this.totalViews : (s.rolePermissions[r.id] || []).length;
      const usersCount = s.users.filter((u) => u.role === r.id).length;
      return {
        ...r,
        permsCount,
        permsPercent: Math.round((permsCount / Math.max(1, this.totalViews)) * 100),
        usersCount,
      };
    });
  });

  openPermissions(roleId: string): void {
    this.app.navigate('menu-permissions', { selectedRoleId: roleId });
  }

  openNew(): void {
    this.editingId.set(null);
    this.form = {
      nameAr: '',
      nameEn: '',
      description: '',
      color: '#007FB2',
      cloneFrom: 'pharmacist',
      active: true,
    };
    this.modalOpen.set(true);
  }

  openEdit(r: RoleDef): void {
    this.editingId.set(r.id);
    this.form = {
      nameAr: r.nameAr,
      nameEn: r.nameEn,
      description: r.description,
      color: r.color,
      cloneFrom: '',
      active: r.active,
    };
    this.modalOpen.set(true);
  }

  saveRole(): void {
    if (!this.form.nameAr.trim()) return;
    const editId = this.editingId();
    if (editId) {
      this.app.updateState(
        (prev) => ({
          ...prev,
          roles: prev.roles.map((r) =>
            r.id === editId
              ? {
                  ...r,
                  nameAr: this.form.nameAr.trim(),
                  nameEn: this.form.nameEn.trim() || this.form.nameAr.trim(),
                  description: this.form.description.trim(),
                  color: this.form.color,
                  active: this.form.active,
                }
              : r
          ),
          users: prev.users.map((u) =>
            u.role === editId
              ? {
                  ...u,
                  roleLabelAr: this.form.nameAr.trim(),
                  roleLabelEn: this.form.nameEn.trim() || this.form.nameAr.trim(),
                }
              : u
          ),
        }),
        { action: 'تعديل دور وظيفي', module: 'الأدوار الوظيفية', details: this.form.nameAr.trim(), severity: 'info' }
      );
      this.app.notify(this.app.t('تم تحديث الدور الوظيفي', 'Role updated'), 'success');
    } else {
      const id = uid('role');
      const code = `ROLE-${(this.app.state().roles.length + 1).toString().padStart(2, '0')}`;
      const cloned: ViewId[] = this.form.cloneFrom
        ? [...(this.app.state().rolePermissions[this.form.cloneFrom] || [])]
        : ['dashboard'];
      this.app.updateState(
        (prev) => ({
          ...prev,
          roles: [
            ...prev.roles,
            {
              id,
              code,
              nameAr: this.form.nameAr.trim(),
              nameEn: this.form.nameEn.trim() || this.form.nameAr.trim(),
              description: this.form.description.trim(),
              color: this.form.color,
              isSystem: false,
              active: this.form.active,
            },
          ],
          rolePermissions: {
            ...prev.rolePermissions,
            [id]: cloned,
          },
        }),
        { action: 'إضافة دور وظيفي', module: 'الأدوار الوظيفية', details: this.form.nameAr.trim(), severity: 'success' }
      );
      this.app.notify(this.app.t('تمت إضافة الدور الوظيفي بنجاح', 'New role created'), 'success');
    }
    this.modalOpen.set(false);
  }

  deleteRole(roleId: string): void {
    const role = this.app.state().roles.find((r) => r.id === roleId);
    if (!role || role.isSystem) return;
    const assigned = this.app.state().users.filter((u) => u.role === roleId).length;
    if (assigned > 0) {
      this.app.notify(
        this.app.t(
          'لا يمكن حذف دور مرتبط بمستخدمين حاليين — انقل المستخدمين أولاً',
          'Cannot delete a role currently assigned to users'
        ),
        'warning'
      );
      return;
    }
    this.app.updateState(
      (prev) => {
        const nextPerms = { ...prev.rolePermissions };
        delete nextPerms[roleId];
        return {
          ...prev,
          roles: prev.roles.filter((r) => r.id !== roleId),
          rolePermissions: nextPerms,
        };
      },
      { action: 'حذف دور وظيفي', module: 'الأدوار الوظيفية', details: role.nameAr, severity: 'warning' }
    );
    this.app.notify(this.app.t('تم حذف الدور الوظيفي', 'Role deleted'), 'info');
  }
}
