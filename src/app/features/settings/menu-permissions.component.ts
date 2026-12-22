import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ALL_VIEWS_META, ALL_VIEW_IDS } from '../../core/data/nav-config';
import { ViewId } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { PickerItem } from '../../shared/components/entity-picker.component';
import { SearchLookupButtonComponent } from '../../shared/components/search-lookup-button.component';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputIconCls,
} from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-menu-permissions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent, SearchLookupButtonComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('صلاحيات القوائم والشاشات', 'Menu Permissions Matrix')"
        [subtitle]="
          app.t(
            'اختر الدور الوظيفي من البطاقات الجانبية ثم تحكم في الوصول لكل قسم أو شاشة بضغطة واحدة',
            'Select a role card and toggle access by section or individual screen'
          )
        "
      >
        <div actions>
          <button type="button" (click)="app.navigate('roles')" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إدارة وإضافة الأدوار', 'Manage Roles') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- Master-Detail Layout (NO dropdown list!) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- Roles Sidebar Cards -->
        <aside class="lg:col-span-4 xl:col-span-3 space-y-2.5">
          <div class="text-xs font-bold text-[#424654] dark:text-[#C3C6D7] px-1">
            {{ app.t('الأدوار الوظيفية (' + roleCards().length + ')', 'Job Roles (' + roleCards().length + ')') }}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            @for (r of roleCards(); track r.id) {
              <button
                type="button"
                (click)="selectedRoleId.set(r.id)"
                class="w-full text-start p-3.5 rounded-xl border-2 transition-colors cursor-pointer space-y-2"
                [class]="
                  selectedRoleId() === r.id
                    ? 'border-[#0057D9] bg-[#0057D9]/[0.06] dark:bg-[#0057D9]/20 shadow-sm'
                    : 'border-[#DFE2F3] dark:border-[#272C3B] bg-white dark:bg-[#161B26] hover:border-[#0057D9]/40'
                "
              >
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span
                      class="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                      [style.background-color]="r.color"
                    >
                      <lucide-icon name="ShieldCheck" [size]="16" />
                    </span>
                    <div class="min-w-0">
                      <div class="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                        {{ app.t(r.nameAr, r.nameEn) }}
                      </div>
                      <div class="text-[10px] text-[#737686]">
                        {{ r.usersCount }} {{ app.t('مستخدم', 'users') }}
                      </div>
                    </div>
                  </div>
                  <span class="text-[11px] font-data font-bold text-[#0057D9] dark:text-[#60A5FA] shrink-0">
                    {{ r.permsCount }}/{{ totalViews }}
                  </span>
                </div>
                <div class="h-1.5 w-full rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] overflow-hidden">
                  <div
                    class="h-full rounded-full transition-[width]"
                    [style.background-color]="r.color"
                    [style.width.%]="r.permsPercent"
                  ></div>
                </div>
              </button>
            }
          </div>
          <button
            type="button"
            (click)="app.navigate('roles')"
            [class]="btnSecondaryCls + ' w-full text-xs'"
          >
            <lucide-icon name="Plus" [size]="14" />
            <span>{{ app.t('إضافة دور وظيفي جديد', 'Create New Role') }}</span>
          </button>
        </aside>

        <!-- Permissions Workspace -->
        <div class="lg:col-span-8 xl:col-span-9 space-y-4">
          @if (selectedRole(); as role) {
            <!-- Active Role Header & Quick Actions -->
            <div [class]="cardCls + ' p-4 sm:p-5 space-y-3'">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <span
                    class="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    [style.background-color]="role.color"
                  >
                    <lucide-icon name="Shield" [size]="20" />
                  </span>
                  <div class="min-w-0">
                    <h2 class="text-base font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                      {{ app.t(role.nameAr, role.nameEn) }}
                    </h2>
                    <p class="text-xs text-[#737686] truncate">
                      {{ role.description || app.t('تحكم في صلاحيات الشاشات لهذا الدور', 'Manage screen permissions for this role') }}
                    </p>
                  </div>
                </div>

                @if (!isAdminRole()) {
                  <div class="flex items-center gap-2 flex-wrap shrink-0">
                    <button type="button" (click)="grantAll()" [class]="btnSecondaryCls + ' text-xs px-3 py-1.5'">
                      <lucide-icon name="CheckCheck" [size]="14" />
                      <span>{{ app.t('تحديد الكل', 'Select All') }}</span>
                    </button>
                    <button type="button" (click)="revokeAll()" [class]="btnSecondaryCls + ' text-xs px-3 py-1.5'">
                      <lucide-icon name="X" [size]="14" />
                      <span>{{ app.t('إلغاء الكل', 'Clear All') }}</span>
                    </button>
                  </div>
                }
              </div>

              @if (isAdminRole()) {
                <div class="rounded-xl bg-[#0057D9]/10 border border-[#0057D9]/25 px-3.5 py-2.5 text-xs font-semibold text-[#0057D9] dark:text-[#60A5FA] flex items-center gap-2">
                  <lucide-icon name="Info" [size]="16" />
                  <span>{{ app.t('يمتلك مدير النظام جميع الصلاحيات تلقائياً ولا يمكن تقييده.', 'System Admin has full access to all modules by default.') }}</span>
                </div>
              } @else {
                <div class="relative">
                  <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
                    <lucide-icon name="Search" [size]="15" class="flex items-center" />
                  </span>
                  <input
                    type="text"
                    [ngModel]="screenQuery()"
                    (ngModelChange)="screenQuery.set($event)"
                    [placeholder]="app.t('ابحث عن شاشة أو قسم...', 'Search screens or sections...')"
                    [class]="inputIconCls + ' py-2 pe-11 text-xs'"
                  />
                  <div class="absolute inset-y-0 end-1.5 flex items-center">
                    <app-search-lookup-button
                      [items]="screenLookupItems()"
                      [title]="app.t('دليل البحث في الشاشات والأقسام', 'Browse Screens & Sections')"
                      (picked)="screenQuery.set($event.label)"
                    />
                  </div>
                </div>
              }
            </div>

            <!-- Grouped Permissions Sections -->
            <div class="space-y-3">
              @for (section of groupedScreens(); track section.groupId) {
                <div [class]="cardCls + ' overflow-hidden'">
                  <div class="px-4 py-3 bg-[#F4F6FC] dark:bg-[#1D2230] border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <lucide-icon [name]="section.icon" [size]="16" class="text-[#0057D9] dark:text-[#60A5FA]" />
                      <span class="text-xs sm:text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                        {{ app.t(section.labelAr, section.labelEn) }}
                      </span>
                      <span class="text-[11px] font-data text-[#737686]">
                        ({{ section.checkedCount }}/{{ section.items.length }})
                      </span>
                    </div>
                    @if (!isAdminRole()) {
                      <button
                        type="button"
                        (click)="toggleSection(section.items)"
                        class="text-xs font-semibold text-[#0057D9] dark:text-[#60A5FA] hover:underline cursor-pointer shrink-0"
                      >
                        {{
                          section.checkedCount === section.items.length
                            ? app.t('إلغاء القسم', 'Uncheck all')
                            : app.t('تحديد القسم', 'Check all')
                        }}
                      </button>
                    }
                  </div>
                  <div class="p-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                    @for (it of section.items; track it.id) {
                      <label
                        class="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg border transition-colors"
                        [class]="
                          it.checked
                            ? 'border-[#0057D9]/40 bg-[#0057D9]/[0.05] dark:bg-[#0057D9]/15'
                            : 'border-[#DFE2F3] dark:border-[#272C3B]'
                        "
                        [class.cursor-pointer]="!isAdminRole()"
                        [class.opacity-80]="isAdminRole()"
                      >
                        <div class="min-w-0 flex items-center gap-2">
                          <lucide-icon [name]="it.icon" [size]="14" class="text-[#737686] shrink-0" />
                          <span class="text-xs font-semibold truncate text-[#191B23] dark:text-[#E1E2ED]">
                            {{ app.t(it.labelAr, it.labelEn) }}
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          [checked]="it.checked"
                          [disabled]="isAdminRole()"
                          (change)="toggle(it.id)"
                          class="rounded text-[#0057D9] shrink-0"
                        />
                      </label>
                    }
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class MenuPermissionsComponent {
  readonly app = inject(AppStateService);

  readonly selectedRoleId = signal<string>('senior_pharmacist');
  readonly screenQuery = signal('');

  readonly cardCls = cardCls;
  readonly inputIconCls = inputIconCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly totalViews = ALL_VIEW_IDS.length;

  constructor() {
    effect(() => {
      const intent = this.app.navIntent();
      if (intent?.selectedRoleId) {
        this.selectedRoleId.set(intent.selectedRoleId);
        this.app.clearNavIntent();
      }
    });
  }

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

  readonly selectedRole = computed(() =>
    this.app.state().roles.find((r) => r.id === this.selectedRoleId()) || this.app.state().roles[0]
  );

  readonly isAdminRole = computed(() => this.selectedRole()?.id === 'admin');

  readonly groupedScreens = computed(() => {
    const s = this.app.state();
    const roleId = this.selectedRole()?.id || '';
    const isAdmin = roleId === 'admin';
    const perms = isAdmin ? ALL_VIEW_IDS : s.rolePermissions[roleId] || [];
    const q = this.screenQuery().trim().toLowerCase();

    const groups = [...s.menuGroups].sort((a, b) => a.order - b.order);
    const seen = new Set<ViewId>();

    const sections = groups
      .map((g) => {
        const groupItems = s.menuItems
          .filter((it) => it.groupId === g.id)
          .sort((a, b) => a.order - b.order)
          .filter((it) => {
            if (seen.has(it.viewId)) return false;
            seen.add(it.viewId);
            if (!q) return true;
            return (
              it.labelAr.toLowerCase().includes(q) ||
              it.labelEn.toLowerCase().includes(q) ||
              g.labelAr.toLowerCase().includes(q) ||
              g.labelEn.toLowerCase().includes(q)
            );
          })
          .map((it) => ({
            id: it.viewId,
            labelAr: it.labelAr,
            labelEn: it.labelEn,
            icon: it.icon,
            checked: perms.includes(it.viewId),
          }));

        return {
          groupId: g.id,
          labelAr: g.labelAr,
          labelEn: g.labelEn,
          icon: g.icon || 'Package',
          items: groupItems,
          checkedCount: groupItems.filter((x) => x.checked).length,
        };
      })
      .filter((sec) => sec.items.length > 0);

    // Append any ungrouped view IDs not yet placed inside menuItems
    const ungrouped = ALL_VIEW_IDS.filter((vid) => !seen.has(vid))
      .map((vid) => ({ vid, meta: ALL_VIEWS_META[vid] }))
      .filter(({ meta }) => !q || meta.labelAr.toLowerCase().includes(q) || meta.labelEn.toLowerCase().includes(q))
      .map(({ vid, meta }) => ({
        id: vid,
        labelAr: meta.labelAr,
        labelEn: meta.labelEn,
        icon: 'FileText',
        checked: perms.includes(vid),
      }));

    if (ungrouped.length > 0) {
      sections.push({
        groupId: 'other',
        labelAr: 'شاشات أخرى',
        labelEn: 'Other Screens',
        icon: 'Layers',
        items: ungrouped,
        checkedCount: ungrouped.filter((x) => x.checked).length,
      });
    }

    return sections;
  });

  readonly screenLookupItems = computed<PickerItem[]>(() =>
    this.app.state().menuItems.map((it) => ({
      id: it.viewId,
      label: this.app.lang() === 'ar' ? it.labelAr : it.labelEn,
      sublabel: it.viewId,
    }))
  );

  toggle(viewId: ViewId): void {
    const r = this.selectedRole()?.id;
    if (!r || r === 'admin') return;
    this.app.updateState((prev) => {
      const cur = prev.rolePermissions[r] || [];
      const next = cur.includes(viewId) ? cur.filter((x) => x !== viewId) : [...cur, viewId];
      return { ...prev, rolePermissions: { ...prev.rolePermissions, [r]: next } };
    });
  }

  toggleSection(items: { id: ViewId; checked: boolean }[]): void {
    const r = this.selectedRole()?.id;
    if (!r || r === 'admin') return;
    const allChecked = items.every((i) => i.checked);
    const ids = new Set(items.map((i) => i.id));
    this.app.updateState((prev) => {
      const cur = prev.rolePermissions[r] || [];
      const next = allChecked
        ? cur.filter((x) => !ids.has(x))
        : Array.from(new Set([...cur, ...ids]));
      return { ...prev, rolePermissions: { ...prev.rolePermissions, [r]: next } };
    });
  }

  grantAll(): void {
    const r = this.selectedRole()?.id;
    if (!r || r === 'admin') return;
    this.app.updateState((prev) => ({
      ...prev,
      rolePermissions: { ...prev.rolePermissions, [r]: [...ALL_VIEW_IDS] },
    }));
    this.app.notify(this.app.t('تم منح جميع الصلاحيات للدور', 'All permissions granted'), 'success');
  }

  revokeAll(): void {
    const r = this.selectedRole()?.id;
    if (!r || r === 'admin') return;
    this.app.updateState((prev) => ({
      ...prev,
      rolePermissions: { ...prev.rolePermissions, [r]: ['dashboard'] },
    }));
    this.app.notify(this.app.t('تمت إزالة الصلاحيات مع الإبقاء على الرئيسية', 'Permissions cleared (Dashboard kept)'), 'info');
  }
}
