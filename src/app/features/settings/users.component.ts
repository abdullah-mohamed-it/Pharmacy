import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppUser } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { KpiCardComponent } from '../../shared/components/kpi-card.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import {
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  iconBtnCls,
  iconBtnDangerCls,
  iconBtnEditCls,
  iconBtnViewCls,
  inputBothIconsCls,
  inputCls,
  inputIconCls,
  tableTdCls,
  tableThCls,
} from '../../shared/utils/ui-classes';

const AVATAR_TONES = [
  'bg-[#0057D9]/15 text-[#0057D9] dark:bg-[#0057D9]/30 dark:text-[#84CFFF]',
  'bg-[#0F7A43]/15 text-[#0F7A43] dark:bg-[#0F7A43]/30 dark:text-[#6EE7B7]',
  'bg-[#007FB2]/15 text-[#007FB2] dark:bg-[#007FB2]/30 dark:text-[#7DD3FC]',
  'bg-[#A14A05]/15 text-[#A14A05] dark:bg-[#A14A05]/30 dark:text-[#FCD34D]',
  'bg-[#6366F1]/15 text-[#4F46E5] dark:bg-[#6366F1]/30 dark:text-[#A5B4FC]',
];

@Component({
  selector: 'app-users',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    LucideAngularModule,
    PageHeaderComponent,
    PaginationComponent,
    KpiCardComponent,
    StatusLabelComponent,
    ModalComponent,
    SearchLookupButtonComponent,
  ],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة المستخدمين وكلمات المرور', 'Users & Passwords')"
        [subtitle]="app.t('إضافة وتعديل حسابات الموظفين، تعيين كلمات المرور، وإدارة حالات التفعيل والأدوار', 'Add, edit employee accounts, manage passwords, status and roles')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <button type="button" (click)="app.navigate('roles')" [class]="btnSecondaryCls">
            <lucide-icon name="ShieldCheck" [size]="15" />
            <span>{{ app.t('الأدوار الوظيفية', 'Roles') }}</span>
          </button>
          <button type="button" (click)="openAddModal()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة مستخدم جديد', 'Add New User') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- Summary KPI Strip -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <app-kpi-card
          [label]="app.t('إجمالي المستخدمين', 'Total Users')"
          [value]="stats().total.toString()"
          icon="Users"
          tone="blue"
        />
        <app-kpi-card
          [label]="app.t('الحسابات النشطة', 'Active Accounts')"
          [value]="stats().active.toString()"
          icon="UserCheck"
          tone="green"
        />
        <app-kpi-card
          [label]="app.t('الحسابات المعطّلة', 'Disabled Accounts')"
          [value]="stats().disabled.toString()"
          icon="Lock"
          tone="amber"
        />
        <app-kpi-card
          [label]="app.t('الأدوار الوظيفية', 'Available Roles')"
          [value]="app.state().roles.length.toString()"
          icon="Shield"
          tone="cyan"
        />
      </div>

      <!-- Search & Filter Bar -->
      <div [class]="cardCls + ' p-4 flex flex-col md:flex-row gap-3'">
        <div class="relative flex-1">
          <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
            <lucide-icon name="Search" [size]="16" class="flex items-center" />
          </span>
          <input
            type="text"
            [ngModel]="search()"
            (ngModelChange)="search.set($event); page.set(1)"
            [placeholder]="app.t('ابحث بالاسم أو البريد الإلكتروني أو الفرع...', 'Search by name, email or branch...')"
            [class]="inputIconCls + ' pe-11'"
          />
          <div class="absolute inset-y-0 end-1.5 flex items-center">
            <app-search-lookup-button
              [items]="userLookupItems()"
              [title]="app.t('دليل البحث في المستخدمين', 'Browse Users')"
              (picked)="search.set($event.label); page.set(1)"
            />
          </div>
        </div>
        <select [ngModel]="roleFilter()" (ngModelChange)="roleFilter.set($event); page.set(1)" [class]="inputCls + ' md:w-52'">
          <option value="all">{{ app.t('كل الأدوار الوظيفية', 'All Roles') }}</option>
          @for (r of app.state().roles; track r.id) {
            <option [value]="r.id">{{ app.t(r.nameAr, r.nameEn) }}</option>
          }
        </select>
        <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)" [class]="inputCls + ' md:w-44'">
          <option value="all">{{ app.t('كل الحالات', 'All Statuses') }}</option>
          <option value="active">{{ app.t('نشط فقط', 'Active Only') }}</option>
          <option value="disabled">{{ app.t('معطّل فقط', 'Disabled Only') }}</option>
        </select>
      </div>

      <!-- Users Table -->
      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('المستخدم', 'User') }}</th>
                <th [class]="tableThCls">{{ app.t('الدور الوظيفي', 'Role') }}</th>
                <th [class]="tableThCls">{{ app.t('الفرع', 'Branch') }}</th>
                <th [class]="tableThCls">{{ app.t('كلمة المرور', 'Password') }}</th>
                <th [class]="tableThCls">{{ app.t('آخر دخول', 'Last Login') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('الإجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @if (filteredUsers().length === 0) {
                <tr>
                  <td colspan="7" class="py-12 text-center text-sm text-[#737686]">
                    {{ app.t('لا توجد حسابات مطابقة لمعايير البحث الحالية', 'No users match the current filter') }}
                  </td>
                </tr>
              } @else {
                @for (u of pagedUsers(); track u.id; let i = $index) {
                  <tr class="hover:bg-[#F4F6FC]/70 dark:hover:bg-[#1D2230]/60 transition-colors">
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-3 min-w-[200px]">
                        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0" [class]="avatarTone(i)">
                          {{ u.initials }}
                        </div>
                        <div class="min-w-0">
                          <div class="flex items-center gap-1.5">
                            <span class="font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">{{ u.name }}</span>
                            @if (app.currentUser()?.id === u.id) {
                              <span class="px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-[#0057D9]/10 text-[#0057D9] dark:text-[#84CFFF] shrink-0">
                                {{ app.t('أنت', 'You') }}
                              </span>
                            }
                          </div>
                          <div class="text-xs font-data text-[#737686] dark:text-[#8D90A0] truncate">{{ u.email }}</div>
                        </div>
                      </div>
                    </td>
                    <td [class]="tableTdCls">
                      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#323747] text-xs font-semibold text-[#191B23] dark:text-[#E1E2ED] whitespace-nowrap">
                        <lucide-icon name="UserCog" [size]="13" class="text-[#0057D9] dark:text-[#38E1FF]" />
                        {{ app.t(u.roleLabelAr, u.roleLabelEn) }}
                      </span>
                    </td>
                    <td [class]="tableTdCls + ' text-xs font-medium whitespace-nowrap'">{{ u.branch }}</td>
                    <td [class]="tableTdCls">
                      <button
                        type="button"
                        (click)="openResetModal(u)"
                        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:border-[#0057D9] hover:text-[#0057D9] dark:hover:text-[#84CFFF] transition-colors whitespace-nowrap cursor-pointer"
                        [title]="app.t('تغيير كلمة المرور', 'Reset Password')"
                      >
                        <lucide-icon name="KeyRound" [size]="13" />
                        <span>{{ app.t('تعيين / تغيير', 'Reset') }}</span>
                      </button>
                    </td>
                    <td [class]="tableTdCls + ' text-xs text-[#737686] whitespace-nowrap'">{{ u.lastLogin }}</td>
                    <td [class]="tableTdCls">
                      <button type="button" (click)="toggleActive(u)" class="cursor-pointer" [title]="app.t('تبديل حالة التفعيل', 'Toggle active status')">
                        <app-status-label
                          [tone]="u.active ? 'success' : 'neutral'"
                          [label]="u.active ? app.t('نشط', 'Active') : app.t('معطّل', 'Disabled')"
                        />
                      </button>
                    </td>
                    <td [class]="tableTdCls">
                      <div class="flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="previewTarget.set(u)"
                          [class]="iconBtnViewCls"
                          [title]="app.t('معاينة المستخدم', 'Preview User')"
                          [attr.aria-label]="app.t('معاينة المستخدم', 'Preview User')"
                        >
                          <lucide-icon name="Eye" [size]="15" />
                        </button>
                        <button
                          type="button"
                          (click)="openEditModal(u)"
                          [class]="iconBtnEditCls"
                          [title]="app.t('تعديل المستخدم', 'Edit User')"
                          [attr.aria-label]="app.t('تعديل المستخدم', 'Edit User')"
                        >
                          <lucide-icon name="Edit3" [size]="15" />
                        </button>
                        <button
                          type="button"
                          (click)="toggleActive(u)"
                          [class]="iconBtnCls"
                          [title]="u.active ? app.t('تعطيل الحساب', 'Disable') : app.t('تفعيل الحساب', 'Enable')"
                          [attr.aria-label]="u.active ? app.t('تعطيل الحساب', 'Disable') : app.t('تفعيل الحساب', 'Enable')"
                        >
                          <lucide-icon [name]="u.active ? 'Lock' : 'LockOpen'" [size]="15" />
                        </button>
                        <button
                          type="button"
                          [disabled]="app.currentUser()?.id === u.id"
                          (click)="deleteTarget.set(u)"
                          [class]="iconBtnDangerCls + ' disabled:opacity-35 disabled:cursor-not-allowed'"
                          [title]="app.t('حذف المستخدم', 'Delete User')"
                          [attr.aria-label]="app.t('حذف المستخدم', 'Delete User')"
                        >
                          <lucide-icon name="Trash2" [size]="15" />
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
        <app-pagination
          [totalItems]="filteredUsers().length"
          [page]="page()"
          [pageSize]="pageSize()"
          (pageChange)="page.set($event)"
          (pageSizeChange)="pageSize.set($event)"
        />
      </div>

      <!-- Add / Edit User Modal -->
      <app-modal
        [open]="formOpen()"
        [title]="editingId() ? app.t('تعديل بيانات المستخدم', 'Edit User Account') : app.t('إضافة مستخدم جديد', 'Create New User')"
        [subtitle]="editingId() ? app.t('عدّل البيانات أو اترك كلمة المرور فارغة للإبقاء عليها كما هي', 'Update details or leave password blank to keep current') : app.t('أدخل البيانات وحدد كلمة المرور والدور الوظيفي', 'Fill user info, password, and assigned role')"
        size="md"
        (closed)="formOpen.set(false)"
      >
        <form id="user-form" (ngSubmit)="saveUser()" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('الاسم الكامل', 'Full Name') }} *
              </label>
              <input required name="name" [ngModel]="formName()" (ngModelChange)="formName.set($event)" [placeholder]="app.t('مثال: د. محمد سعيد', 'e.g. Dr. Mohamed')" [class]="inputCls" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('البريد الإلكتروني أو اسم المستخدم', 'Email / Username') }} *
              </label>
              <input type="text" required name="email" dir="ltr" [ngModel]="formEmail()" (ngModelChange)="formEmail.set($event)" placeholder="user@artech-pharma.com" [class]="inputCls + ' font-data'" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('الدور الوظيفي', 'Role') }}
              </label>
              <select name="role" [ngModel]="formRole()" (ngModelChange)="formRole.set($event)" [class]="inputCls">
                @for (r of app.state().roles; track r.id) {
                  <option [value]="r.id">{{ app.t(r.nameAr, r.nameEn) }}</option>
                }
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1 text-[#424654] dark:text-[#C3C6D7]">
                {{ app.t('الفرع', 'Branch') }}
              </label>
              <input name="branch" [ngModel]="formBranch()" (ngModelChange)="formBranch.set($event)" [placeholder]="app.t('الفرع الرئيسي', 'Main Branch')" [class]="inputCls" />
            </div>
          </div>

          <!-- Password Section -->
          <div class="p-3.5 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED] flex items-center gap-1.5">
                <lucide-icon name="KeyRound" [size]="14" class="text-[#0057D9] dark:text-[#38E1FF]" />
                {{ editingId() ? app.t('تغيير كلمة المرور (اختياري)', 'Change Password (Optional)') : app.t('كلمة المرور للدخول', 'Login Password') + ' *' }}
              </span>
              <button
                type="button"
                (click)="generatePassword()"
                class="text-[11px] font-bold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer"
              >
                {{ app.t('توليد كلمة مرور قوية', 'Generate strong') }}
              </button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="relative">
                <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                  <lucide-icon name="Lock" [size]="15" />
                </span>
                <input
                  [type]="showPwd() ? 'text' : 'password'"
                  name="password"
                  dir="ltr"
                  [required]="!editingId()"
                  [ngModel]="formPassword()"
                  (ngModelChange)="formPassword.set($event)"
                  [placeholder]="editingId() ? app.t('اتركه فارغاً للإبقاء', 'Keep current') : app.t('6 أحرف على الأقل', 'Min 6 chars')"
                  [class]="inputBothIconsCls + ' font-data'"
                />
                <button
                  type="button"
                  (click)="showPwd.set(!showPwd())"
                  class="absolute inset-y-0 end-0 flex items-center pe-3 text-[#737686] hover:text-[#191B23] dark:hover:text-white cursor-pointer"
                >
                  <lucide-icon [name]="showPwd() ? 'EyeOff' : 'Eye'" [size]="15" />
                </button>
              </div>
              <div class="relative">
                <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                  <lucide-icon name="ShieldCheck" [size]="15" />
                </span>
                <input
                  [type]="showPwd() ? 'text' : 'password'"
                  name="confirmPwd"
                  dir="ltr"
                  [required]="!editingId() || !!formPassword()"
                  [ngModel]="formConfirmPassword()"
                  (ngModelChange)="formConfirmPassword.set($event)"
                  [placeholder]="app.t('تأكيد كلمة المرور', 'Confirm password')"
                  [class]="inputIconCls + ' font-data'"
                />
              </div>
            </div>
          </div>

          <label class="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-[#191B23] dark:text-[#E1E2ED]">
            <input
              type="checkbox"
              name="active"
              [ngModel]="formActive()"
              (ngModelChange)="formActive.set($event)"
              class="w-4 h-4 rounded border-[#C3C6D7] text-[#0057D9]"
            />
            <span>{{ app.t('الحساب نشط ومسموح له بتسجيل الدخول للنظام', 'Account is active and allowed to sign in') }}</span>
          </label>

          @if (formError()) {
            <div class="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#BA1A1A]/30 bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB] text-xs font-semibold">
              <lucide-icon name="AlertCircle" [size]="15" />
              <span>{{ formError() }}</span>
            </div>
          }
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="formOpen.set(false)" [class]="btnSecondaryCls">
            {{ app.t('إلغاء', 'Cancel') }}
          </button>
          <button type="submit" form="user-form" [class]="btnPrimaryCls">
            <lucide-icon name="Save" [size]="15" />
            <span>{{ editingId() ? app.t('حفظ التعديلات', 'Save Changes') : app.t('إضافة المستخدم', 'Create User') }}</span>
          </button>
        </div>
      </app-modal>

      <!-- Quick Reset Password Modal -->
      <app-modal
        [open]="!!resetTarget()"
        [title]="app.t('تعيين كلمة مرور جديدة', 'Reset Password')"
        [subtitle]="resetTarget() ? resetTarget()!.name + ' · ' + resetTarget()!.email : ''"
        size="sm"
        (closed)="resetTarget.set(null)"
      >
        <form id="reset-pwd-form" (ngSubmit)="confirmResetPassword()" class="space-y-3">
          <div class="flex items-center justify-between">
            <label class="text-xs font-semibold text-[#424654] dark:text-[#C3C6D7]">
              {{ app.t('كلمة المرور الجديدة', 'New Password') }}
            </label>
            <button type="button" (click)="generateResetPassword()" class="text-[11px] font-bold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer">
              {{ app.t('توليد تلقائي', 'Auto generate') }}
            </button>
          </div>
          <div class="relative">
            <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
              <lucide-icon name="KeyRound" [size]="15" />
            </span>
            <input
              [type]="showResetPwd() ? 'text' : 'password'"
              required
              minlength="4"
              name="newPwd"
              dir="ltr"
              [ngModel]="resetPasswordValue()"
              (ngModelChange)="resetPasswordValue.set($event)"
              [placeholder]="app.t('أدخل كلمة المرور الجديدة', 'Enter new password')"
              [class]="inputBothIconsCls + ' font-data'"
            />
            <button
              type="button"
              (click)="showResetPwd.set(!showResetPwd())"
              class="absolute inset-y-0 end-0 flex items-center pe-3 text-[#737686] hover:text-[#191B23] cursor-pointer"
            >
              <lucide-icon [name]="showResetPwd() ? 'EyeOff' : 'Eye'" [size]="15" />
            </button>
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="resetTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="reset-pwd-form" [class]="btnPrimaryCls">{{ app.t('حفظ كلمة المرور', 'Update Password') }}</button>
        </div>
      </app-modal>

      <!-- Delete Confirmation Modal -->
      <app-modal
        [open]="!!deleteTarget()"
        [title]="app.t('تأكيد حذف المستخدم', 'Confirm Delete User')"
        [subtitle]="deleteTarget() ? deleteTarget()!.name + ' (' + deleteTarget()!.email + ')' : ''"
        size="sm"
        (closed)="deleteTarget.set(null)"
      >
        <div class="flex items-start gap-3 text-sm text-[#424654] dark:text-[#C3C6D7]">
          <lucide-icon name="AlertTriangle" [size]="20" class="text-[#BA1A1A] shrink-0 mt-0.5" />
          <p>{{ app.t('سيتم حذف حساب هذا المستخدم نهائياً ولن يتمكن من تسجيل الدخول إلى النظام مجدداً.', 'This user account will be permanently removed and lose access.') }}</p>
        </div>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="deleteTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="button" (click)="confirmDelete()" [class]="btnDangerCls">{{ app.t('تأكيد الحذف', 'Delete User') }}</button>
        </div>
      </app-modal>

      <!-- User Preview Modal -->
      <app-modal
        [open]="!!previewTarget()"
        [title]="app.t('معاينة ملف المستخدم', 'User Profile Preview')"
        [subtitle]="previewTarget()?.email || ''"
        size="sm"
        (closed)="previewTarget.set(null)"
      >
        @if (previewTarget(); as u) {
          <div class="space-y-3 text-sm">
            <div class="p-4 rounded-xl bg-[#F4F6FC] dark:bg-[#0F131D] border border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-3">
              <div class="w-12 h-12 rounded-xl flex items-center justify-center text-sm font-extrabold bg-[#0057D9]/15 text-[#0057D9] dark:text-[#84CFFF] shrink-0">
                {{ u.initials }}
              </div>
              <div class="min-w-0 flex-1">
                <div class="font-extrabold text-[#191B23] dark:text-[#E1E2ED] truncate">{{ u.name }}</div>
                <div class="text-xs font-data text-[#737686] truncate">{{ u.email }}</div>
              </div>
              <app-status-label [tone]="u.active ? 'success' : 'neutral'" [label]="u.active ? app.t('نشط', 'Active') : app.t('معطّل', 'Disabled')" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('الدور الوظيفي', 'Role') }}</div>
                <div class="font-semibold mt-0.5">{{ app.t(u.roleLabelAr, u.roleLabelEn) }}</div>
              </div>
              <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
                <div class="text-[11px] text-[#737686]">{{ app.t('الفرع', 'Branch') }}</div>
                <div class="font-semibold mt-0.5">{{ u.branch }}</div>
              </div>
            </div>
            <div class="p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between text-xs">
              <span class="text-[#737686]">{{ app.t('آخر تسجيل دخول', 'Last Login') }}</span>
              <span class="font-data font-bold">{{ u.lastLogin }}</span>
            </div>
          </div>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="previewTarget.set(null)" [class]="btnSecondaryCls">{{ app.t('إغلاق', 'Close') }}</button>
          @if (previewTarget(); as u) {
            <button type="button" (click)="previewTarget.set(null); openResetModal(u)" [class]="btnSecondaryCls">
              <lucide-icon name="KeyRound" [size]="14" />
              <span>{{ app.t('كلمة المرور', 'Password') }}</span>
            </button>
            <button type="button" (click)="previewTarget.set(null); openEditModal(u)" [class]="btnPrimaryCls">
              <lucide-icon name="Edit3" [size]="14" />
              <span>{{ app.t('تعديل', 'Edit') }}</span>
            </button>
          }
        </div>
      </app-modal>
    </div>
  `,
})
export class UsersComponent {
  readonly app = inject(AppStateService);

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly inputIconCls = inputIconCls;
  readonly inputBothIconsCls = inputBothIconsCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly btnDangerCls = btnDangerCls;
  readonly iconBtnCls = iconBtnCls;
  readonly iconBtnViewCls = iconBtnViewCls;
  readonly iconBtnEditCls = iconBtnEditCls;
  readonly iconBtnDangerCls = iconBtnDangerCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly search = signal('');
  readonly roleFilter = signal('all');
  readonly statusFilter = signal<'all' | 'active' | 'disabled'>('all');
  readonly page = signal(1);
  readonly pageSize = signal(10);

  readonly formOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly formName = signal('');
  readonly formEmail = signal('');
  readonly formRole = signal('pharmacist');
  readonly formBranch = signal('');
  readonly formPassword = signal('');
  readonly formConfirmPassword = signal('');
  readonly formActive = signal(true);
  readonly formError = signal('');
  readonly showPwd = signal(false);

  readonly resetTarget = signal<AppUser | null>(null);
  readonly resetPasswordValue = signal('');
  readonly showResetPwd = signal(true);

  readonly deleteTarget = signal<AppUser | null>(null);
  readonly previewTarget = signal<AppUser | null>(null);

  readonly stats = computed(() => {
    const users = this.app.state().users;
    const active = users.filter((u) => u.active).length;
    return {
      total: users.length,
      active,
      disabled: users.length - active,
    };
  });

  readonly filteredUsers = computed(() => {
    const q = this.search().trim().toLowerCase();
    const role = this.roleFilter();
    const status = this.statusFilter();
    return this.app.state().users.filter((u) => {
      if (role !== 'all' && u.role !== role) return false;
      if (status === 'active' && !u.active) return false;
      if (status === 'disabled' && u.active) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.branch.toLowerCase().includes(q)
      );
    });
  });

  readonly pagedUsers = computed(() => {
    const list = this.filteredUsers();
    const size = this.pageSize();
    const maxPage = Math.max(1, Math.ceil(list.length / size));
    const p = Math.min(this.page(), maxPage);
    const start = (p - 1) * size;
    return list.slice(start, start + size);
  });

  readonly userLookupItems = computed<PickerItem[]>(() =>
    this.app.state().users.map((u) => ({
      id: u.id,
      label: u.name,
      sublabel: u.email,
      badge: u.active ? this.app.t('نشط', 'Active') : this.app.t('معطّل', 'Disabled'),
      meta: u.branch,
    }))
  );

  avatarTone(index: number): string {
    return AVATAR_TONES[index % AVATAR_TONES.length];
  }

  openAddModal(): void {
    this.editingId.set(null);
    this.formName.set('');
    this.formEmail.set('');
    this.formRole.set(this.app.state().roles[0]?.id || 'pharmacist');
    this.formBranch.set(this.app.state().storeSettings.branchName || 'الفرع الرئيسي');
    this.formPassword.set('');
    this.formConfirmPassword.set('');
    this.formActive.set(true);
    this.formError.set('');
    this.showPwd.set(false);
    this.formOpen.set(true);
  }

  openEditModal(u: AppUser): void {
    this.editingId.set(u.id);
    this.formName.set(u.name);
    this.formEmail.set(u.email);
    this.formRole.set(u.role);
    this.formBranch.set(u.branch);
    this.formPassword.set('');
    this.formConfirmPassword.set('');
    this.formActive.set(u.active);
    this.formError.set('');
    this.showPwd.set(false);
    this.formOpen.set(true);
  }

  private randomPwd(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$';
    let out = '';
    for (let i = 0; i < 10; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  generatePassword(): void {
    const pwd = this.randomPwd();
    this.formPassword.set(pwd);
    this.formConfirmPassword.set(pwd);
    this.showPwd.set(true);
  }

  saveUser(): void {
    this.formError.set('');
    const name = this.formName().trim();
    const email = this.formEmail().trim();
    const pwd = this.formPassword().trim();
    const confirm = this.formConfirmPassword().trim();
    const id = this.editingId();

    if (!name || !email) {
      this.formError.set(this.app.t('يرجى إدخال الاسم والبريد الإلكتروني', 'Please fill name and email'));
      return;
    }

    const duplicate = this.app
      .state()
      .users.some((u) => u.email.toLowerCase() === email.toLowerCase() && u.id !== id);
    if (duplicate) {
      this.formError.set(this.app.t('هذا البريد الإلكتروني مستخدم بالفعل لحساب آخر', 'Email is already registered'));
      return;
    }

    if (!id && pwd.length < 4) {
      this.formError.set(this.app.t('كلمة المرور يجب أن تكون 4 أحرف على الأقل', 'Password must be at least 4 characters'));
      return;
    }
    if (pwd && pwd !== confirm) {
      this.formError.set(this.app.t('كلمتا المرور غير متطابقتين', 'Passwords do not match'));
      return;
    }

    this.app.upsertUser({
      id: id || undefined,
      name,
      email,
      password: pwd || undefined,
      role: this.formRole(),
      branch: this.formBranch(),
      active: this.formActive(),
    });
    this.formOpen.set(false);
  }

  openResetModal(u: AppUser): void {
    this.resetTarget.set(u);
    this.resetPasswordValue.set('');
    this.showResetPwd.set(true);
  }

  generateResetPassword(): void {
    this.resetPasswordValue.set(this.randomPwd());
    this.showResetPwd.set(true);
  }

  confirmResetPassword(): void {
    const target = this.resetTarget();
    const pwd = this.resetPasswordValue().trim();
    if (!target || pwd.length < 4) return;
    this.app.resetUserPassword(target.id, pwd);
    this.resetTarget.set(null);
  }

  toggleActive(u: AppUser): void {
    if (this.app.currentUser()?.id === u.id && u.active) {
      this.app.notify(this.app.t('لا يمكنك تعطيل حسابك الحالي أثناء تسجيل الدخول', 'Cannot disable your own active account'), 'warning');
      return;
    }
    this.app.updateState((prev) => ({
      ...prev,
      users: prev.users.map((x) => (x.id === u.id ? { ...x, active: !x.active } : x)),
    }));
    this.app.notify(
      u.active ? this.app.t('تم تعطيل الحساب', 'Account disabled') : this.app.t('تم تفعيل الحساب', 'Account enabled'),
      'info'
    );
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) return;
    this.app.deleteUser(target.id);
    this.deleteTarget.set(null);
  }
}
