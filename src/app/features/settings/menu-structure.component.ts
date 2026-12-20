import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { ALL_VIEWS_META, ALL_VIEW_IDS } from '../../core/data/nav-config';
import { MenuGroupConfig, MenuItemConfig, ViewId } from '../../core/models/pharmacy.models';
import { AppStateService } from '../../core/services/app-state.service';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { uid } from '../../shared/utils/format';
import {
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
} from '../../shared/utils/ui-classes';

const ICON_OPTIONS = [
  'LayoutDashboard',
  'ShoppingCart',
  'ReceiptText',
  'Package',
  'Pill',
  'Layers',
  'Tags',
  'Warehouse',
  'Users',
  'Truck',
  'Wallet',
  'BarChart3',
  'Settings',
  'Shield',
  'FileText',
  'Clock',
  'CalendarClock',
  'Percent',
  'Banknote',
];

@Component({
  selector: 'app-menu-structure',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, PageHeaderComponent, ModalComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة بنية القوائم', 'Menu Structure Manager')"
        [subtitle]="
          app.t(
            'يمكنك هنا نقل عناصر القائمة الجانبية بين الأقسام (التبويبات) والتحكم في ترتيب ظهورها. وللتحكم في من يرى كل عنصر (حسب الدور)، استخدم شاشة صلاحيات القوائم المنفصلة.',
            'Move sidebar items between sections and control their order and visibility. For role-based access, use the Menu Permissions screen.'
          )
        "
      >
        <div actions>
          <button type="button" (click)="openNewGroup()" [class]="btnPrimaryCls + ' bg-[#1E2B58] hover:bg-[#162044]'">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة قسم', 'Add Section') }}</span>
          </button>
        </div>
      </app-page-header>

      <!-- One Card Per Menu Group matching screenshot layout -->
      <div class="space-y-5">
        @for (group of groupedSections(); track group.id; let gIdx = $index) {
          <section [class]="cardCls + ' overflow-visible shadow-sm'">
            <!-- Section Header Bar -->
            <div class="px-4 sm:px-5 py-3 border-b border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#161B26] rounded-t-xl">
              <div class="flex items-center gap-2.5 min-w-0">
                @if (group.isSystem) {
                  <span class="px-3 py-1 rounded-full bg-[#00A8C6] text-white text-xs font-bold">
                    {{ app.t('نظامي', 'System') }}
                  </span>
                }
                <h2 class="text-sm sm:text-base font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                  {{ app.t(group.labelAr, group.labelEn) }}
                </h2>
                @if (!group.visible) {
                  <span class="px-2 py-0.5 rounded-full bg-[#EDEDF8] dark:bg-[#272C3B] text-[#737686] text-[10px] font-semibold">
                    {{ app.t('مخفي', 'Hidden') }}
                  </span>
                }
              </div>

              <!-- Section Action Toolbar -->
              <div class="flex items-center gap-1.5 flex-wrap">
                @if (!group.isSystem) {
                  <button
                    type="button"
                    [disabled]="gIdx === 0 || (gIdx === 1 && groupedSections()[0].isSystem)"
                    (click)="moveGroup(group.id, -1)"
                    [title]="app.t('نقل لأعلى', 'Move Up')"
                    class="w-8 h-8 rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#F2F3FE] dark:hover:bg-[#272C3B] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <lucide-icon name="ArrowUp" [size]="14" />
                  </button>
                  <button
                    type="button"
                    [disabled]="gIdx === groupedSections().length - 1"
                    (click)="moveGroup(group.id, 1)"
                    [title]="app.t('نقل لأسفل', 'Move Down')"
                    class="w-8 h-8 rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#F2F3FE] dark:hover:bg-[#272C3B] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <lucide-icon name="ArrowDown" [size]="14" />
                  </button>
                  <button
                    type="button"
                    (click)="openEditGroup(group)"
                    [title]="app.t('تعديل القسم', 'Edit Section')"
                    class="w-8 h-8 rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#F2F3FE] dark:hover:bg-[#272C3B] inline-flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <lucide-icon name="Edit3" [size]="14" />
                  </button>
                  <button
                    type="button"
                    (click)="toggleGroupVisible(group.id)"
                    [title]="group.visible ? app.t('إخفاء القسم', 'Hide Section') : app.t('إظهار القسم', 'Show Section')"
                    class="w-8 h-8 rounded-lg border inline-flex items-center justify-center cursor-pointer transition-colors"
                    [class]="
                      group.visible
                        ? 'border-[#C27868]/60 text-[#A14030] hover:bg-[#FDF2F0] dark:border-[#EF4444]/40 dark:text-[#FCA5A5] dark:hover:bg-[#EF4444]/10'
                        : 'border-[#0F7A43]/50 text-[#0F7A43] hover:bg-[#0F7A43]/10 dark:text-[#34D399]'
                    "
                  >
                    <lucide-icon [name]="group.visible ? 'EyeOff' : 'Eye'" [size]="14" />
                  </button>
                }
                <button
                  type="button"
                  (click)="openNewItem(group.id)"
                  class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E2B58]/40 dark:border-[#3B82F6]/40 text-xs font-bold text-[#1E2B58] dark:text-[#60A5FA] hover:bg-[#1E2B58]/5 dark:hover:bg-[#3B82F6]/10 cursor-pointer transition-colors"
                >
                  <lucide-icon name="Plus" [size]="14" />
                  <span>{{ app.t('إضافة عنصر', 'Add Item') }}</span>
                </button>
              </div>
            </div>

            <!-- Items Table -->
            <div class="overflow-x-auto">
              <table class="w-full">
                <thead>
                  <tr class="bg-[#F3EFE9] dark:bg-[#1D2230] border-b border-[#E5E0D8] dark:border-[#272C3B] text-xs font-bold text-[#524F4A] dark:text-[#C3C6D7]">
                    <th class="px-4 py-2.5 text-start w-[36%]">{{ app.t('العنصر', 'Item') }}</th>
                    <th class="px-4 py-2.5 text-start w-[28%]">{{ app.t('الوجهة', 'Route') }}</th>
                    <th class="px-4 py-2.5 text-center w-[14%]">{{ app.t('الحالة', 'Status') }}</th>
                    <th class="px-4 py-2.5 text-end w-[22%]">{{ app.t('إجراءات', 'Actions') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @if (group.items.length === 0) {
                    <tr>
                      <td colspan="4" class="px-4 py-6 text-center text-xs text-[#737686]">
                        {{ app.t('لا توجد عناصر في هذا القسم — اضغط "إضافة عنصر" أو انقل عنصراً من قسم آخر', 'No items in this section yet') }}
                      </td>
                    </tr>
                  }
                  @for (item of group.items; track item.id; let iIdx = $index) {
                    <tr class="border-b border-[#EDEDF8] dark:border-[#1D2230] last:border-b-0 hover:bg-[#FAFBFD] dark:hover:bg-[#1D2230]/50 transition-colors">
                      <td class="px-4 py-2.5 text-sm font-semibold text-[#191B23] dark:text-[#E1E2ED]">
                        <div class="flex items-center gap-2.5">
                          <lucide-icon [name]="item.icon" [size]="15" class="text-[#0057D9] dark:text-[#60A5FA]" />
                          <span>{{ app.t(item.labelAr, item.labelEn) }}</span>
                        </div>
                      </td>
                      <td class="px-4 py-2.5 text-xs font-data text-[#555A6B] dark:text-[#9CA3AF]" dir="ltr">
                        <span class="text-start inline-block">{{ item.routePath }}</span>
                      </td>
                      <td class="px-4 py-2.5 text-center">
                        <span
                          class="inline-flex items-center justify-center px-3 py-0.5 rounded-full text-[11px] font-bold"
                          [class]="
                            item.visible
                              ? 'bg-[#008C7E] text-white'
                              : 'bg-[#E5E7EB] text-[#4B5563] dark:bg-[#323747] dark:text-[#C3C6D7]'
                          "
                        >
                          {{ item.visible ? app.t('نشط', 'Active') : app.t('مخفي', 'Hidden') }}
                        </span>
                      </td>
                      <td class="px-4 py-2.5">
                        <div class="flex items-center justify-end gap-1.5 relative">
                          <button
                            type="button"
                            [disabled]="iIdx === 0"
                            (click)="moveItem(group.id, item.id, -1)"
                            [title]="app.t('تحريك لأعلى', 'Move Up')"
                            class="w-7 h-7 rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#F2F3FE] dark:hover:bg-[#272C3B] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                          >
                            <lucide-icon name="ArrowUp" [size]="13" />
                          </button>
                          <button
                            type="button"
                            [disabled]="iIdx === group.items.length - 1"
                            (click)="moveItem(group.id, item.id, 1)"
                            [title]="app.t('تحريك لأسفل', 'Move Down')"
                            class="w-7 h-7 rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#F2F3FE] dark:hover:bg-[#272C3B] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer"
                          >
                            <lucide-icon name="ArrowDown" [size]="13" />
                          </button>
                          <button
                            type="button"
                            (click)="openEditItem(item)"
                            [title]="app.t('تعديل العنصر', 'Edit Item')"
                            class="w-7 h-7 rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#F2F3FE] dark:hover:bg-[#272C3B] inline-flex items-center justify-center cursor-pointer"
                          >
                            <lucide-icon name="Edit3" [size]="13" />
                          </button>

                          <!-- Move to another section menu -->
                          <div class="relative">
                            <button
                              type="button"
                              (click)="toggleMoveMenu(item.id, $event)"
                              [title]="app.t('نقل إلى قسم آخر', 'Move to another section')"
                              class="h-7 px-2 rounded-lg border border-[#1E2B58]/40 dark:border-[#3B82F6]/40 bg-white dark:bg-[#1D2230] text-[#1E2B58] dark:text-[#60A5FA] hover:bg-[#1E2B58]/5 dark:hover:bg-[#3B82F6]/10 inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <lucide-icon name="ArrowLeftRight" [size]="12" />
                              <lucide-icon name="ChevronDown" [size]="11" />
                            </button>

                            @if (moveMenuItemId() === item.id) {
                              <div
                                (click)="$event.stopPropagation()"
                                class="absolute end-0 top-full mt-1 w-48 rounded-xl bg-white dark:bg-[#1D2230] border border-[#DFE2F3] dark:border-[#323747] shadow-xl z-50 py-1.5"
                              >
                                <div class="px-3 py-1 text-[10px] font-bold text-[#737686] border-b border-[#EDEDF8] dark:border-[#272C3B] mb-1">
                                  {{ app.t('نقل إلى قسم:', 'Move to section:') }}
                                </div>
                                @for (targetGroup of otherGroups(group.id); track targetGroup.id) {
                                  <button
                                    type="button"
                                    (click)="moveItemToGroup(item.id, targetGroup.id)"
                                    class="w-full text-start px-3 py-1.5 text-xs font-semibold text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#F2F3FE] dark:hover:bg-[#272C3B] cursor-pointer flex items-center justify-between"
                                  >
                                    <span>{{ app.t(targetGroup.labelAr, targetGroup.labelEn) }}</span>
                                    @if (targetGroup.isSystem) {
                                      <span class="text-[9px] text-[#00A8C6] font-bold">{{ app.t('نظامي', 'Sys') }}</span>
                                    }
                                  </button>
                                }
                              </div>
                            }
                          </div>

                          <button
                            type="button"
                            (click)="toggleItemVisible(item.id)"
                            [title]="item.visible ? app.t('إخفاء العنصر', 'Hide Item') : app.t('إظهار العنصر', 'Show Item')"
                            class="w-7 h-7 rounded-lg border inline-flex items-center justify-center cursor-pointer"
                            [class]="
                              item.visible
                                ? 'border-[#C27868]/60 text-[#A14030] hover:bg-[#FDF2F0] dark:border-[#EF4444]/40 dark:text-[#FCA5A5]'
                                : 'border-[#0F7A43]/50 text-[#0F7A43] hover:bg-[#0F7A43]/10 dark:text-[#34D399]'
                            "
                          >
                            <lucide-icon [name]="item.visible ? 'EyeOff' : 'Eye'" [size]="13" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }
      </div>

      <!-- Add / Edit Section Modal -->
      <app-modal
        [open]="groupModalOpen()"
        [title]="editingGroupId() ? app.t('تعديل القسم', 'Edit Section') : app.t('إضافة قسم جديد', 'Add New Section')"
        size="sm"
        (closed)="groupModalOpen.set(false)"
      >
        <form id="grp-form" (ngSubmit)="saveGroup()" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('اسم القسم (عربي)', 'Section Name (AR)') }}</label>
            <input required name="labelAr" [(ngModel)]="groupForm.labelAr" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('اسم القسم (إنجليزي)', 'Section Name (EN)') }}</label>
            <input required name="labelEn" [(ngModel)]="groupForm.labelEn" [class]="inputCls" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('الأيقونة', 'Icon') }}</label>
            <select name="icon" [(ngModel)]="groupForm.icon" [class]="inputCls">
              @for (ic of iconOptions; track ic) {
                <option [value]="ic">{{ ic }}</option>
              }
            </select>
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="groupModalOpen.set(false)" [class]="btnSecondaryCls">
            {{ app.t('إلغاء', 'Cancel') }}
          </button>
          <button type="submit" form="grp-form" [class]="btnPrimaryCls">
            {{ app.t('حفظ القسم', 'Save Section') }}
          </button>
        </div>
      </app-modal>

      <!-- Add / Edit Item Modal -->
      <app-modal
        [open]="itemModalOpen()"
        [title]="editingItemId() ? app.t('تعديل عنصر القائمة', 'Edit Menu Item') : app.t('إضافة عنصر للقسم', 'Add Menu Item')"
        size="md"
        (closed)="itemModalOpen.set(false)"
      >
        <form id="item-form" (ngSubmit)="saveItem()" class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('الاسم بالعربية', 'Arabic Name') }}</label>
              <input required name="itemAr" [(ngModel)]="itemForm.labelAr" [class]="inputCls" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('الاسم بالإنجليزية', 'English Name') }}</label>
              <input required name="itemEn" [(ngModel)]="itemForm.labelEn" [class]="inputCls" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('الشاشة المرتبطة', 'Target Screen') }}</label>
              <select name="viewId" [(ngModel)]="itemForm.viewId" (ngModelChange)="onSelectViewId($event)" [class]="inputCls">
                @for (vid of allViewIds; track vid) {
                  <option [value]="vid">{{ app.t(metaOf(vid).labelAr, metaOf(vid).labelEn) }}</option>
                }
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">{{ app.t('الأيقونة', 'Icon') }}</label>
              <select name="itemIcon" [(ngModel)]="itemForm.icon" [class]="inputCls">
                @for (ic of iconOptions; track ic) {
                  <option [value]="ic">{{ ic }}</option>
                }
              </select>
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">{{ app.t('مسار الوجهة (Route)', 'Route Path') }}</label>
            <input name="routePath" [(ngModel)]="itemForm.routePath" [class]="inputCls + ' font-data text-xs'" dir="ltr" />
          </div>
        </form>
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="itemModalOpen.set(false)" [class]="btnSecondaryCls">
            {{ app.t('إلغاء', 'Cancel') }}
          </button>
          <button type="submit" form="item-form" [class]="btnPrimaryCls">
            {{ app.t('حفظ العنصر', 'Save Item') }}
          </button>
        </div>
      </app-modal>
    </div>
  `,
})
export class MenuStructureComponent {
  readonly app = inject(AppStateService);

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly iconOptions = ICON_OPTIONS;
  readonly allViewIds = ALL_VIEW_IDS;

  readonly moveMenuItemId = signal<string | null>(null);

  readonly groupModalOpen = signal(false);
  readonly editingGroupId = signal<string | null>(null);
  groupForm = { labelAr: '', labelEn: '', icon: 'Package' };

  readonly itemModalOpen = signal(false);
  readonly editingItemId = signal<string | null>(null);
  readonly targetGroupForNewItem = signal<string>('catalog');
  itemForm: { viewId: ViewId; labelAr: string; labelEn: string; icon: string; routePath: string } = {
    viewId: 'products',
    labelAr: '',
    labelEn: '',
    icon: 'Package',
    routePath: 'Products/Index',
  };

  readonly groupedSections = computed(() => {
    const groups = [...this.app.state().menuGroups].sort((a, b) => a.order - b.order);
    const items = this.app.state().menuItems || [];
    return groups.map((g) => ({
      ...g,
      items: items.filter((it) => it.groupId === g.id).sort((a, b) => a.order - b.order),
    }));
  });

  @HostListener('document:click')
  closeMoveMenu(): void {
    if (this.moveMenuItemId()) {
      this.moveMenuItemId.set(null);
    }
  }

  metaOf(id: ViewId) {
    return ALL_VIEWS_META[id];
  }

  otherGroups(currentGroupId: string): MenuGroupConfig[] {
    return [...this.app.state().menuGroups]
      .filter((g) => g.id !== currentGroupId)
      .sort((a, b) => a.order - b.order);
  }

  toggleMoveMenu(itemId: string, event: Event): void {
    event.stopPropagation();
    this.moveMenuItemId.update((cur) => (cur === itemId ? null : itemId));
  }

  toggleGroupVisible(groupId: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      menuGroups: prev.menuGroups.map((g) => (g.id === groupId ? { ...g, visible: !g.visible } : g)),
    }));
  }

  moveGroup(groupId: string, dir: -1 | 1): void {
    const list = [...this.app.state().menuGroups].sort((a, b) => a.order - b.order);
    const idx = list.findIndex((g) => g.id === groupId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    if (list[target].isSystem) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    const updated = list.map((g, i) => ({ ...g, order: g.isSystem ? 0 : i + 1 }));
    this.app.updateState((prev) => ({ ...prev, menuGroups: updated }));
  }

  moveItem(groupId: string, itemId: string, dir: -1 | 1): void {
    const groupItems = this.app.state().menuItems
      .filter((it) => it.groupId === groupId)
      .sort((a, b) => a.order - b.order);
    const idx = groupItems.findIndex((it) => it.id === itemId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= groupItems.length) return;
    [groupItems[idx], groupItems[target]] = [groupItems[target], groupItems[idx]];
    const orderMap = new Map(groupItems.map((it, i) => [it.id, i + 1]));
    this.app.updateState((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((it) =>
        orderMap.has(it.id) ? { ...it, order: orderMap.get(it.id)! } : it
      ),
    }));
  }

  moveItemToGroup(itemId: string, targetGroupId: string): void {
    this.moveMenuItemId.set(null);
    const targetCount = this.app.state().menuItems.filter((it) => it.groupId === targetGroupId).length;
    this.app.updateState((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((it) =>
        it.id === itemId ? { ...it, groupId: targetGroupId, order: targetCount + 1 } : it
      ),
    }));
    const tg = this.app.state().menuGroups.find((g) => g.id === targetGroupId);
    this.app.notify(
      this.app.t(
        `تم نقل العنصر إلى قسم "${tg?.labelAr || ''}"`,
        `Item moved to "${tg?.labelEn || ''}"`
      ),
      'success'
    );
  }

  toggleItemVisible(itemId: string): void {
    this.app.updateState((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((it) =>
        it.id === itemId ? { ...it, visible: !it.visible } : it
      ),
    }));
  }

  openNewGroup(): void {
    this.editingGroupId.set(null);
    this.groupForm = { labelAr: '', labelEn: '', icon: 'Package' };
    this.groupModalOpen.set(true);
  }

  openEditGroup(g: MenuGroupConfig): void {
    this.editingGroupId.set(g.id);
    this.groupForm = { labelAr: g.labelAr, labelEn: g.labelEn, icon: g.icon || 'Package' };
    this.groupModalOpen.set(true);
  }

  saveGroup(): void {
    if (!this.groupForm.labelAr.trim()) return;
    const editId = this.editingGroupId();
    if (editId) {
      this.app.updateState((prev) => ({
        ...prev,
        menuGroups: prev.menuGroups.map((g) =>
          g.id === editId
            ? { ...g, labelAr: this.groupForm.labelAr.trim(), labelEn: this.groupForm.labelEn.trim() || this.groupForm.labelAr.trim(), icon: this.groupForm.icon }
            : g
        ),
      }));
      this.app.notify(this.app.t('تم تحديث القسم', 'Section updated'), 'success');
    } else {
      const nextOrder = Math.max(0, ...this.app.state().menuGroups.map((g) => g.order)) + 1;
      this.app.updateState((prev) => ({
        ...prev,
        menuGroups: [
          ...prev.menuGroups,
          {
            id: uid('grp'),
            labelAr: this.groupForm.labelAr.trim(),
            labelEn: this.groupForm.labelEn.trim() || this.groupForm.labelAr.trim(),
            icon: this.groupForm.icon,
            order: nextOrder,
            visible: true,
          },
        ],
      }));
      this.app.notify(this.app.t('تمت إضافة القسم الجديد بنجاح', 'New section added'), 'success');
    }
    this.groupModalOpen.set(false);
  }

  openNewItem(groupId: string): void {
    this.editingItemId.set(null);
    this.targetGroupForNewItem.set(groupId);
    const meta = ALL_VIEWS_META['products'];
    this.itemForm = {
      viewId: 'products',
      labelAr: meta.labelAr,
      labelEn: meta.labelEn,
      icon: 'Pill',
      routePath: 'Products/Index',
    };
    this.itemModalOpen.set(true);
  }

  openEditItem(item: MenuItemConfig): void {
    this.editingItemId.set(item.id);
    this.targetGroupForNewItem.set(item.groupId);
    this.itemForm = {
      viewId: item.viewId,
      labelAr: item.labelAr,
      labelEn: item.labelEn,
      icon: item.icon,
      routePath: item.routePath,
    };
    this.itemModalOpen.set(true);
  }

  onSelectViewId(viewId: ViewId): void {
    const meta = ALL_VIEWS_META[viewId];
    if (meta && !this.editingItemId()) {
      this.itemForm.labelAr = meta.labelAr;
      this.itemForm.labelEn = meta.labelEn;
      this.itemForm.routePath = viewId;
    }
  }

  saveItem(): void {
    if (!this.itemForm.labelAr.trim()) return;
    const editId = this.editingItemId();
    if (editId) {
      this.app.updateState((prev) => ({
        ...prev,
        menuItems: prev.menuItems.map((it) =>
          it.id === editId
            ? {
                ...it,
                viewId: this.itemForm.viewId,
                labelAr: this.itemForm.labelAr.trim(),
                labelEn: this.itemForm.labelEn.trim() || this.itemForm.labelAr.trim(),
                icon: this.itemForm.icon,
                routePath: this.itemForm.routePath.trim() || this.itemForm.viewId,
              }
            : it
        ),
      }));
      this.app.notify(this.app.t('تم تعديل عنصر القائمة', 'Menu item updated'), 'success');
    } else {
      const groupId = this.targetGroupForNewItem();
      const count = this.app.state().menuItems.filter((it) => it.groupId === groupId).length;
      this.app.updateState((prev) => ({
        ...prev,
        menuItems: [
          ...prev.menuItems,
          {
            id: uid('mi'),
            viewId: this.itemForm.viewId,
            groupId,
            labelAr: this.itemForm.labelAr.trim(),
            labelEn: this.itemForm.labelEn.trim() || this.itemForm.labelAr.trim(),
            icon: this.itemForm.icon,
            routePath: this.itemForm.routePath.trim() || this.itemForm.viewId,
            order: count + 1,
            visible: true,
          },
        ],
      }));
      this.app.notify(this.app.t('تمت إضافة العنصر للقسم بنجاح', 'Item added to section'), 'success');
    }
    this.itemModalOpen.set(false);
  }
}
