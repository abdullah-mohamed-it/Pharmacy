import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { filter } from 'rxjs';
import { AppStateService } from '../core/services/app-state.service';
import { ALL_VIEWS_META, ALL_VIEW_IDS } from '../core/data/nav-config';
import { MenuGroupConfig, MenuItemConfig, ViewId } from '../core/models/pharmacy.models';
import { daysUntil } from '../shared/utils/format';
import { BrandLogoComponent } from '../shared/components/brand-logo.component';
import { LiveClockComponent } from '../shared/components/live-clock.component';
import { ModalComponent } from '../shared/components/modal.component';

interface NotificationItem {
  id: string;
  kind: 'stock' | 'expiry' | 'license';
  productId: string;
  title: string;
  detail: string;
  barcode: string;
  isRead: boolean;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterOutlet, LucideAngularModule, BrandLogoComponent, LiveClockComponent, ModalComponent],
  template: `
    <div class="min-h-screen flex bg-[#F4F6FC] dark:bg-[#0F131D]">
      <!-- Desktop Deep-Navy Sidebar with Floating Circular Collapse Toggle -->
      <aside
        class="hidden lg:block shrink-0 sticky top-0 h-screen z-40 transition-[width] duration-150 no-print"
        [class]="collapsed() ? 'w-[78px]' : 'w-[276px]'"
      >
        <ng-container *ngTemplateOutlet="sidebarTpl; context: { isDrawer: false }" />
        <button
          type="button"
          (click)="collapsed.set(!collapsed())"
          [attr.aria-label]="collapsed() ? app.t('توسيع القائمة', 'Expand menu') : app.t('طي القائمة', 'Collapse menu')"
          class="absolute top-6 -end-3.5 w-7 h-7 rounded-full bg-white dark:bg-[#1D2230] text-[#061A4D] dark:text-[#E1E2ED] border border-[#DFE2F3] dark:border-[#323747] shadow-md flex items-center justify-center hover:bg-[#E4F3FF] dark:hover:bg-[#272C3B] transition-colors cursor-pointer z-50"
        >
          <lucide-icon [name]="collapseArrowIcon()" [size]="16" />
        </button>
      </aside>

      <!-- Mobile Drawer -->
      @if (mobileOpen()) {
        <div class="fixed inset-0 z-50 lg:hidden flex no-print">
          <div class="fixed inset-0 bg-[#061A4D]/65" (click)="mobileOpen.set(false)"></div>
          <div class="relative w-[280px] max-w-[85vw] h-full shadow-2xl animate-fade-in">
            <ng-container *ngTemplateOutlet="sidebarTpl; context: { isDrawer: true }" />
          </div>
        </div>
      }

      <!-- Sidebar Shared Template -->
      <ng-template #sidebarTpl let-isDrawer="isDrawer">
        <div data-no-spinner="1" class="relative flex flex-col h-full bg-gradient-to-b from-[#041438] via-[#061A4D] to-[#081F57] text-white select-none">
          <!-- Top Brand Area (matched to reference card with login ARTech emblem) -->
          <div
            class="border-b border-white/10 shrink-0 py-3.5"
            [class]="collapsed() && !isDrawer ? 'px-2.5 flex justify-center' : 'px-3.5'"
          >
            <div
              class="flex items-center gap-2"
              [class]="collapsed() && !isDrawer ? 'justify-center' : 'justify-between rounded-2xl bg-white/[0.04] border border-[#0094FF]/30 px-3 py-2.5 hover:border-[#38E1FF]/55 transition-colors'"
            >
              <button
                type="button"
                (click)="go('dashboard')"
                title="ARTech"
                class="flex items-center text-start cursor-pointer group focus:outline-none min-w-0"
                [class]="collapsed() && !isDrawer ? 'justify-center' : 'gap-3 flex-1'"
              >
                <div class="w-11 h-11 rounded-xl bg-white p-1.5 shadow-md shadow-[#0066FF]/20 flex items-center justify-center shrink-0 overflow-hidden transition-transform duration-150 group-hover:scale-[1.04]">
                  <app-brand-logo
                    slot="sidebar"
                    variant="full"
                    [forceLight]="true"
                    class="w-full h-full flex items-center justify-center overflow-hidden"
                    imgClass="w-full h-full max-w-full max-h-full object-contain"
                  />
                </div>
                @if (!(collapsed() && !isDrawer)) {
                  <div class="min-w-0">
                    <div class="text-[17px] font-extrabold tracking-tight text-white leading-none truncate">
                      AR<span class="text-[#38E1FF]">Tech</span>
                    </div>
                    <div class="text-[11px] font-semibold text-[#7DD3FC]/90 truncate mt-1.5">
                      {{ app.t('نظام إدارة الصيدلية', 'Pharmacy ERP') }}
                    </div>
                  </div>
                }
              </button>
              @if (isDrawer) {
                <button
                  type="button"
                  (click)="mobileOpen.set(false)"
                  [attr.aria-label]="app.t('إغلاق القائمة', 'Close menu')"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-white/75 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
                >
                  <lucide-icon name="X" [size]="16" />
                </button>
              }
            </div>
          </div>

          <!-- Sidebar Search (expanded only) -->
          @if (!(collapsed() && !isDrawer)) {
            <div class="px-3.5 py-3 shrink-0">
              <div class="relative">
                <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#7DD3FC]/75">
                  <lucide-icon name="Search" [size]="15" class="flex items-center" />
                </span>
                <input
                  type="text"
                  [ngModel]="sidebarSearch()"
                  (ngModelChange)="sidebarSearch.set($event)"
                  [placeholder]="app.t('بحث في القائمة...', 'Search menu...')"
                  class="w-full ps-10 pe-10 py-2 text-xs rounded-xl border border-white/15 bg-white/[0.06] text-white placeholder:text-white/50 focus:border-[#00B8FF] focus:bg-white/[0.1] transition-colors outline-none"
                />
                <button
                  type="button"
                  (click)="cmdOpen.set(true)"
                  class="absolute inset-y-0 end-1.5 flex items-center cursor-pointer"
                  [title]="app.t('فتح نافذة البحث الشامل', 'Open full search popup')"
                >
                  <span class="w-6 h-6 rounded-lg bg-white/10 hover:bg-[#00B8FF] text-[#7DD3FC] hover:text-white flex items-center justify-center transition-colors">
                    <lucide-icon name="Search" [size]="13" class="flex items-center" />
                  </span>
                </button>
              </div>
            </div>
          }

          <!-- Navigation Scroll List -->
          <nav
            [attr.aria-label]="app.t('القائمة الرئيسية', 'Main navigation')"
            class="flex-1 overflow-y-auto pb-4"
            [class]="collapsed() && !isDrawer ? 'px-2.5 py-3 space-y-2' : 'px-3 py-2 space-y-1.5'"
          >
            <!-- Quick Links -->
            @for (item of filteredQuick(); track item.id) {
              @if (collapsed() && !isDrawer) {
                <button
                  type="button"
                  [title]="app.t(item.labelAr, item.labelEn)"
                  (click)="go(item.viewId)"
                  class="relative mx-auto w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-150 cursor-pointer"
                  [class]="activeView() === item.viewId ? 'bg-[#0066FF] text-[#38E1FF] shadow-lg shadow-[#0066FF]/40' : 'text-[#B8C7E8] hover:bg-white/10 hover:text-[#38E1FF]'"
                >
                  <lucide-icon [name]="item.icon" [size]="20" />
                  @if (item.viewId === 'rasd-alerts' && pendingRasdCount() > 0) {
                    <span class="absolute -top-0.5 -start-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00B8FF] text-[#061A4D] text-[10px] font-bold font-data flex items-center justify-center shadow">
                      {{ pendingRasdCount() }}
                    </span>
                  }
                </button>
              } @else {
                <button
                  type="button"
                  (click)="go(item.viewId)"
                  class="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-150 cursor-pointer"
                  [class]="activeView() === item.viewId ? 'bg-[#0066FF] text-white shadow-lg shadow-[#0066FF]/35' : 'text-[#E1ECFF] hover:bg-white/[0.08] hover:text-white'"
                >
                  <span class="flex items-center gap-2.5 min-w-0">
                    <lucide-icon
                      [name]="item.icon"
                      [size]="18"
                      [class]="activeView() === item.viewId ? 'text-[#7CE8FF] shrink-0' : 'text-[#00B8FF] shrink-0'"
                    />
                    <span class="truncate">{{ app.t(item.labelAr, item.labelEn) }}</span>
                  </span>
                  @if (item.viewId === 'rasd-alerts' && pendingRasdCount() > 0) {
                    <span class="min-w-[20px] h-5 px-1.5 rounded-full bg-[#00B8FF] text-[#061A4D] text-[11px] font-bold font-data flex items-center justify-center shrink-0">
                      {{ pendingRasdCount() }}
                    </span>
                  }
                </button>
              }
            }

            <div class="my-3 border-t border-white/10"></div>

            <!-- Collapsible Groups -->
            @for (group of filteredGroups(); track group.id) {
              @if (collapsed() && !isDrawer) {
                <button
                  type="button"
                  [title]="app.t(group.labelAr, group.labelEn)"
                  (click)="expandAndOpenGroup(group.id)"
                  class="relative mx-auto w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-150 cursor-pointer"
                  [class]="groupHasActive(group.items) ? 'bg-[#0066FF] text-[#38E1FF] shadow-lg shadow-[#0066FF]/40' : 'text-[#B8C7E8] hover:bg-white/10 hover:text-[#38E1FF]'"
                >
                  <lucide-icon [name]="group.icon" [size]="20" />
                  @if (getGroupBadgeCount(group.id) > 0) {
                    <span class="absolute -top-0.5 -start-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00B8FF] text-[#061A4D] text-[10px] font-bold font-data flex items-center justify-center shadow">
                      {{ getGroupBadgeCount(group.id) }}
                    </span>
                  }
                </button>
              } @else {
                <div class="space-y-1">
                  <button
                    type="button"
                    (click)="toggleGroup(group.id)"
                    class="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-colors duration-100 cursor-pointer border"
                    [class]="isGroupOpen(group.id) || groupHasActive(group.items) ? 'bg-[#0057D9]/25 border-[#0094FF]/45 text-white' : 'border-transparent text-[#E1ECFF] hover:bg-white/[0.06] hover:border-white/10'"
                  >
                    <span class="flex items-center gap-2.5 min-w-0">
                      <lucide-icon [name]="group.icon" [size]="18" class="text-[#00C8FF] shrink-0" />
                      <span class="truncate">{{ app.t(group.labelAr, group.labelEn) }}</span>
                    </span>
                    <span class="flex items-center gap-2 shrink-0">
                      <span class="text-[11px] font-data text-[#93C5FD]">{{ group.items.length }}</span>
                      <lucide-icon
                        name="ChevronDown"
                        [size]="16"
                        class="text-[#93C5FD] transition-transform duration-150"
                        [class.rotate-180]="isGroupOpen(group.id)"
                      />
                    </span>
                  </button>

                  @if (isGroupOpen(group.id)) {
                    <div class="mt-1 ms-3 ps-3 border-s border-[#0094FF]/30 space-y-1 py-0.5">
                      @for (item of group.items; track item.id) {
                        <button
                          type="button"
                          (click)="go(item.viewId)"
                          class="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors duration-100 cursor-pointer"
                          [class]="activeView() === item.viewId ? 'bg-[#0066FF] text-white shadow-lg shadow-[#0066FF]/35' : 'text-[#C8DAFF] hover:bg-white/[0.08] hover:text-white'"
                        >
                          <lucide-icon
                            [name]="item.icon"
                            [size]="16"
                            [class]="activeView() === item.viewId ? 'text-white shrink-0' : 'text-[#00B8FF] shrink-0'"
                          />
                          <span class="truncate">{{ app.t(item.labelAr, item.labelEn) }}</span>
                        </button>
                      }
                    </div>
                  }
                </div>
              }
            }
          </nav>

          <!-- Bottom User Card -->
          <div class="p-3 border-t border-white/10 shrink-0">
            <div class="flex items-center gap-2" [class]="collapsed() && !isDrawer ? 'justify-center' : 'justify-between'">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-9 h-9 rounded-xl bg-[#0066FF] text-white text-xs font-bold flex items-center justify-center shrink-0 shadow">
                  {{ app.currentUser()?.initials || 'AR' }}
                </div>
                @if (!(collapsed() && !isDrawer)) {
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-white truncate">
                      {{ app.currentUser()?.name }}
                    </div>
                    <div class="text-[11px] text-[#7DD3FC] truncate">
                      {{ app.t(app.currentUser()?.roleLabelAr || '', app.currentUser()?.roleLabelEn || '') }}
                    </div>
                  </div>
                }
              </div>
              @if (!(collapsed() && !isDrawer)) {
                <button
                  type="button"
                  (click)="app.logout()"
                  [title]="app.t('تسجيل الخروج', 'Sign out')"
                  [attr.aria-label]="app.t('تسجيل الخروج', 'Sign out')"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-[#FFB4AB] hover:bg-[#BA1A1A]/30 transition-colors shrink-0 cursor-pointer"
                >
                  <lucide-icon name="LogOut" [size]="16" />
                </button>
              }
            </div>
          </div>
        </div>
      </ng-template>

      <!-- Main Content Area -->
      <div class="flex-1 flex flex-col min-w-0">
        <!-- Sticky Top Header -->
        <header class="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white dark:bg-[#161B26] border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-4 no-print">
          <div class="flex items-center gap-3 min-w-0">
            <button
              type="button"
              (click)="mobileOpen.set(true)"
              [attr.aria-label]="app.t('فتح القائمة', 'Open menu')"
              class="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center border border-[#DFE2F3] dark:border-[#323747] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] shrink-0 cursor-pointer"
            >
              <lucide-icon name="Menu" [size]="20" />
            </button>
            <div class="min-w-0">
              <div class="text-sm sm:text-base font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                {{ app.t(activeMeta().labelAr, activeMeta().labelEn) }}
              </div>
              <div class="text-[11px] text-[#737686] dark:text-[#8D90A0] truncate hidden sm:block">
                {{ app.t(activeMeta().groupAr, activeMeta().groupEn) }} · {{ app.state().storeSettings.branchName }} ·
                <button
                  type="button"
                  (click)="go('shifts')"
                  class="font-semibold hover:underline cursor-pointer"
                  [class]="app.openShiftsCount() > 0 ? 'text-[#0F7A43] dark:text-[#6EE7B7]' : 'text-[#A14A05] dark:text-[#FCD34D]'"
                >
                  <span class="font-data">{{ app.openShiftsCount() }}</span> {{ app.t('وردية نشطة', 'active shifts') }}
                </button>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              (click)="cmdOpen.set(true)"
              class="hidden md:inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-[#F4F6FC] dark:bg-[#0F131D] text-[#737686] dark:text-[#8D90A0] hover:text-[#191B23] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <lucide-icon name="Search" [size]="14" />
              <span>{{ app.t('انتقال سريع...', 'Quick jump...') }}</span>
              <kbd class="inline-flex items-center gap-0.5 text-[10px] font-data px-1.5 py-0.5 rounded bg-white dark:bg-[#1D2230] border border-[#DFE2F3] dark:border-[#323747]">
                <lucide-icon name="Command" [size]="10" />K
              </kbd>
            </button>

            @if (activeView() !== 'pos' && app.hasPermission('pos')) {
              <button
                type="button"
                (click)="go('pos')"
                class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0057D9] hover:bg-[#0041A7] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <lucide-icon name="ShoppingCart" [size]="14" />
                <span class="hidden sm:inline">{{ app.t('نقطة البيع', 'POS') }}</span>
              </button>
            }

            <!-- Notifications Bell Dropdown -->
            <div class="relative" #notifRef>
              <button
                type="button"
                (click)="notifOpen.set(!notifOpen())"
                [attr.aria-label]="app.t('إشعارات الرصيد والصلاحية', 'Stock & Expiry Notifications')"
                class="relative w-9 h-9 rounded-lg flex items-center justify-center border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors shrink-0 cursor-pointer"
              >
                <lucide-icon name="Bell" [size]="16" />
                @if (notifications().unreadCount > 0) {
                  <span class="absolute -top-1.5 -end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#BA1A1A] text-white text-[10px] font-bold font-data flex items-center justify-center shadow-sm">
                    {{ notifications().unreadCount > 99 ? '99+' : notifications().unreadCount }}
                  </span>
                }
              </button>

              @if (notifOpen()) {
                <div class="fixed sm:absolute top-16 sm:top-full sm:mt-2 inset-x-3 sm:inset-x-auto sm:end-0 sm:w-[380px] bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-2xl shadow-2xl z-50 overflow-hidden animate-fade-in">
                  <div class="px-4 py-3 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
                        {{ app.t('إشعارات الرصيد والصلاحية', 'Stock & Expiry Alerts') }}
                      </h3>
                      <p class="text-[11px] text-[#737686] dark:text-[#8D90A0]">
                        @if (notifications().unreadCount > 0) {
                          {{ app.t(notifications().unreadCount + ' غير مقروء من ' + notifications().total, notifications().unreadCount + ' unread of ' + notifications().total) }}
                        } @else {
                          {{ app.t('تمت قراءة جميع الإشعارات', 'All alerts marked read') }}
                        }
                      </p>
                    </div>
                    @if (notifications().unreadCount > 0) {
                      <button
                        type="button"
                        (click)="markAllRead()"
                        class="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg text-[#0057D9] dark:text-[#84CFFF] hover:bg-[#0057D9]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <lucide-icon name="CheckCheck" [size]="14" />
                        <span>{{ app.t('تحديد الكل كمقروء', 'Mark all read') }}</span>
                      </button>
                    } @else if (notifications().total > 0) {
                      <button
                        type="button"
                        (click)="app.resetReadNotifications()"
                        class="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg text-[#737686] dark:text-[#8D90A0] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <lucide-icon name="RotateCcw" [size]="12" />
                        <span>{{ app.t('إعادة تعيين', 'Reset') }}</span>
                      </button>
                    }
                  </div>

                  <div class="px-3 py-2 bg-[#F4F6FC] dark:bg-[#0F131D] border-b border-[#DFE2F3] dark:border-[#272C3B] grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      (click)="notifTab.set('all')"
                      class="px-2 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer truncate"
                      [class]="notifTab() === 'all' ? 'bg-white dark:bg-[#1D2230] text-[#0057D9] dark:text-[#84CFFF] shadow-sm' : 'text-[#424654] dark:text-[#C3C6D7]'"
                    >
                      {{ app.t('الكل', 'All') }} ({{ notifications().total }})
                    </button>
                    <button
                      type="button"
                      (click)="notifTab.set('stock')"
                      class="px-2 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer truncate"
                      [class]="notifTab() === 'stock' ? 'bg-white dark:bg-[#1D2230] text-[#0057D9] dark:text-[#84CFFF] shadow-sm' : 'text-[#424654] dark:text-[#C3C6D7]'"
                    >
                      {{ app.t('الرصيد', 'Stock') }} ({{ notifications().lowStock.length }})
                    </button>
                    <button
                      type="button"
                      (click)="notifTab.set('expiry')"
                      class="px-2 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer truncate"
                      [class]="notifTab() === 'expiry' ? 'bg-white dark:bg-[#1D2230] text-[#0057D9] dark:text-[#84CFFF] shadow-sm' : 'text-[#424654] dark:text-[#C3C6D7]'"
                    >
                      {{ app.t('الصلاحية', 'Expiry') }} ({{ notifications().nearExpiry.length }})
                    </button>
                  </div>

                  <div class="max-h-[320px] overflow-y-auto divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
                    @if (displayedNotifications().length === 0) {
                      <div class="py-10 px-4 text-center text-xs text-[#737686]">
                        {{ app.t('لا توجد تنبيهات في هذا القسم حالياً', 'No active alerts in this section') }}
                      </div>
                    } @else {
                      @for (n of displayedNotifications(); track n.id) {
                        <button
                          type="button"
                          (click)="handleNotificationClick(n)"
                          class="w-full px-4 py-3 flex items-start gap-3 text-start hover:bg-[#F4F6FC] dark:hover:bg-[#1D2230] transition-colors cursor-pointer"
                          [class]="!n.isRead ? 'bg-[#0057D9]/[0.04] dark:bg-[#0057D9]/10' : 'opacity-70'"
                        >
                          <div
                            class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                            [class]="
                              n.kind === 'license'
                                ? 'bg-[#BA1A1A]/15 text-[#BA1A1A] dark:bg-[#BA1A1A]/30 dark:text-[#FFB4AB]'
                                : n.kind === 'expiry'
                                  ? 'bg-[#BA1A1A]/10 text-[#BA1A1A] dark:bg-[#BA1A1A]/25 dark:text-[#FFB4AB]'
                                  : 'bg-[#A14A05]/10 text-[#A14A05] dark:bg-[#A14A05]/25 dark:text-[#FCD34D]'
                            "
                          >
                            <lucide-icon [name]="n.kind === 'license' ? 'Key' : n.kind === 'expiry' ? 'CalendarClock' : 'PackageX'" [size]="16" />
                          </div>
                          <div class="min-w-0 flex-1">
                            <div class="flex items-center justify-between gap-2">
                              <div class="flex items-center gap-1.5 min-w-0">
                                @if (!n.isRead) {
                                  <span class="w-1.5 h-1.5 rounded-full bg-[#0057D9] shrink-0" aria-hidden="true"></span>
                                }
                                <span class="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                                  {{ n.title }}
                                </span>
                              </div>
                              <span
                                class="text-[10px] font-semibold shrink-0"
                                [class]="n.isRead ? 'text-[#737686] dark:text-[#8D90A0]' : 'text-[#0057D9] dark:text-[#84CFFF]'"
                              >
                                {{ n.isRead ? app.t('مقروء', 'Read') : app.t('جديد', 'New') }}
                              </span>
                            </div>
                            <div class="text-[11px] text-[#424654] dark:text-[#C3C6D7] mt-0.5">
                              {{ n.detail }}
                            </div>
                          </div>
                          <lucide-icon
                            [name]="app.lang() === 'ar' ? 'ArrowLeft' : 'ArrowRight'"
                            [size]="14"
                            class="text-[#737686] shrink-0 mt-1"
                          />
                        </button>
                      }
                    }
                  </div>

                  <div class="px-3 py-2.5 bg-[#F4F6FC] dark:bg-[#0F131D] border-t border-[#DFE2F3] dark:border-[#272C3B] grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      (click)="goLowStock()"
                      class="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9] cursor-pointer"
                    >
                      {{ app.t('كل النواقص', 'All Low Stock') }}
                    </button>
                    <button
                      type="button"
                      (click)="goNearExpiry()"
                      class="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9] cursor-pointer"
                    >
                      {{ app.t('قريب الانتهاء', 'Near Expiry') }}
                    </button>
                  </div>
                </div>
              }
            </div>

            <app-live-clock />

            <button
              type="button"
              (click)="go('store-settings')"
              class="hidden sm:inline-flex items-center gap-2 h-9 px-3.5 text-[13px] font-bold rounded-xl border border-[#E2E8F0] dark:border-[#323747] bg-[#F6F8FC] dark:bg-[#1D2230] text-[#0F172A] dark:text-[#E1E2ED] hover:border-[#0057D9]/40 hover:bg-[#EDF2F9] dark:hover:bg-[#272C3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              [title]="app.t('تغيير دولة النظام والعملة', 'Change country & currency')"
            >
              @if (app.countryProfile().code === 'SA') {
                <svg
                  class="w-[20px] h-[14px] rounded-[2px] shrink-0 shadow-[0_0_0_0.5px_rgba(15,23,42,0.14)]"
                  viewBox="0 0 30 20"
                  aria-hidden="true"
                >
                  <rect width="30" height="20" fill="#006C35" />
                  <path
                    d="M6.5 7.4c1.2-.5 2.1.5 3.1.2.8-.2 1.2-.9 2-.8.7.1 1 .8 1.9.7.9-.1 1.4-.9 2.3-.8.9.1 1.3.8 2.2.7.9-.1 1.3-.9 2.2-.8.7.1 1.2.6 2 .5.5-.1 1-.3 1.4-.6"
                    fill="none"
                    stroke="#FFFFFF"
                    stroke-width="1.35"
                    stroke-linecap="round"
                  />
                  <line x1="7.5" y1="12.6" x2="22.5" y2="12.6" stroke="#FFFFFF" stroke-width="1.35" stroke-linecap="round" />
                  <path d="M21.2 12.6v1.7a1 1 0 0 1-1 1h-.6" fill="none" stroke="#FFFFFF" stroke-width="1.15" stroke-linecap="round" />
                </svg>
              } @else {
                <svg
                  class="w-[20px] h-[14px] rounded-[2px] shrink-0 shadow-[0_0_0_0.5px_rgba(15,23,42,0.14)]"
                  viewBox="0 0 30 20"
                  aria-hidden="true"
                >
                  <rect width="30" height="6.67" y="0" fill="#CE1126" />
                  <rect width="30" height="6.67" y="6.67" fill="#FFFFFF" />
                  <rect width="30" height="6.67" y="13.33" fill="#000000" />
                  <path d="M15 7.8l1.2 1.1-.5 1.9h1.1l-.5.9h-2.6l-.5-.9h1.1l-.5-1.9L15 7.8z" fill="#C09300" />
                </svg>
              }
              <span class="leading-none">{{ countryShortName() }}</span>
            </button>

            <button
              type="button"
              (click)="app.toggleLanguage()"
              class="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              [title]="app.t('تبديل اللغة', 'Switch language')"
            >
              <lucide-icon name="Globe" [size]="14" />
              <span>{{ app.lang() === 'ar' ? 'EN' : 'ع' }}</span>
            </button>

            <button
              type="button"
              (click)="app.toggleTheme()"
              [attr.aria-label]="app.t('تبديل الوضع الليلي', 'Toggle dark mode')"
              class="w-9 h-9 rounded-lg flex items-center justify-center border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors shrink-0 cursor-pointer"
            >
              <lucide-icon [name]="app.theme() === 'light' ? 'Moon' : 'Sun'" [size]="16" />
            </button>
          </div>
        </header>

        <!-- Active View Content -->
        <main class="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto min-w-0">
          <router-outlet />
        </main>
      </div>

      <!-- Quick Jump Command Palette -->
      <app-modal
        [open]="cmdOpen()"
        (closed)="cmdOpen.set(false)"
        [title]="app.t('الانتقال السريع والبحث الشامل', 'Quick Navigation & Search')"
        [subtitle]="app.t('ابحث عن أي شاشة أو صنف بالاسم أو الباركود', 'Find any module or medicine by name or barcode')"
        icon="Search"
        size="lg"
      >
        <div class="space-y-4">
          <div class="p-3 rounded-2xl bg-[#F4F7FC] dark:bg-[#111622] border border-[#E2E8F0] dark:border-[#252C3E]">
            <div class="relative">
              <span class="absolute inset-y-0 start-3.5 flex items-center pointer-events-none text-[#0057D9] dark:text-[#60A5FA]">
                <lucide-icon name="Search" [size]="17" class="flex items-center" />
              </span>
              <input
                type="text"
                [ngModel]="cmdQuery()"
                (ngModelChange)="cmdQuery.set($event)"
                [placeholder]="app.t('اكتب مثلاً: تقرير الأرباح، الجرد، بانادول...', 'Try: Profit Report, Stock Count, Panadol...')"
                class="w-full h-11 rounded-xl border border-[#CBD5E1] dark:border-[#323A4E] bg-white dark:bg-[#181E2C] text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] ps-11 pe-10 outline-none focus:border-[#0057D9] focus:ring-3 focus:ring-[#0057D9]/15 transition-all"
              />
              @if (cmdQuery()) {
                <button
                  type="button"
                  (click)="cmdQuery.set('')"
                  class="absolute inset-y-0 end-2.5 flex items-center cursor-pointer"
                  [title]="app.t('مسح البحث', 'Clear')"
                >
                  <span class="w-6 h-6 rounded-full bg-[#E2E8F0] dark:bg-[#2A3144] text-[#475569] dark:text-[#CBD5E1] flex items-center justify-center">
                    <lucide-icon name="X" [size]="12" class="flex items-center" />
                  </span>
                </button>
              }
            </div>
          </div>

          @if (cmdMatches().meds.length > 0) {
            <div class="space-y-2">
              <div class="text-[11px] font-bold text-[#64748B] px-1">{{ app.t('الأصناف المطابقة', 'Matching Products') }} ({{ cmdMatches().meds.length }})</div>
              <div class="divide-y divide-[#EEF2F7] dark:divide-[#202739] border border-[#E2E8F0] dark:border-[#262E42] rounded-2xl overflow-hidden bg-white dark:bg-[#151A25]">
                @for (m of cmdMatches().meds; track m.id) {
                  <button
                    type="button"
                    (click)="go('products', { search: m.barcode, highlightProductId: m.id })"
                    class="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-start hover:bg-[#F0F5FF] dark:hover:bg-[#1E2638] transition-colors cursor-pointer"
                  >
                    <div class="flex items-center gap-3 min-w-0">
                      <span class="w-9 h-9 rounded-xl bg-[#E0ECFF] dark:bg-[#1E3A5F] text-[#0057D9] dark:text-[#93C5FD] flex items-center justify-center shrink-0">
                        <lucide-icon name="Package" [size]="16" class="flex items-center" />
                      </span>
                      <div class="min-w-0">
                        <div class="text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">{{ m.nameAr }}</div>
                        <div class="text-[11px] font-mono text-[#0057D9] dark:text-[#60A5FA]" dir="ltr">{{ m.barcode }}</div>
                      </div>
                    </div>
                    <span class="px-2.5 py-1 rounded-lg bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7] font-data text-xs font-bold shrink-0">
                      {{ m.stock }} {{ app.t('عبوة', 'qty') }}
                    </span>
                  </button>
                }
              </div>
            </div>
          }

          <div class="space-y-2">
            <div class="text-[11px] font-bold text-[#64748B] px-1">{{ app.t('الشاشات والوحدات', 'Modules & Views') }}</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              @for (id of cmdMatches().screens; track id) {
                <button
                  type="button"
                  (click)="go(id)"
                  class="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-start text-xs bg-white dark:bg-[#151A25] border border-[#E2E8F0] dark:border-[#262E42] hover:border-[#0057D9]/50 hover:bg-[#F0F5FF] dark:hover:bg-[#1E2638] transition-all cursor-pointer group"
                >
                  <div class="min-w-0">
                    <div class="font-bold text-[#0F172A] dark:text-[#F1F5F9] group-hover:text-[#0057D9] dark:group-hover:text-[#60A5FA] truncate">{{ app.t(metaOf(id).labelAr, metaOf(id).labelEn) }}</div>
                    <div class="text-[10px] text-[#64748B] truncate mt-0.5">{{ app.t(metaOf(id).groupAr, metaOf(id).groupEn) }}</div>
                  </div>
                  <span class="w-6 h-6 rounded-lg bg-[#F1F5F9] dark:bg-[#1E2638] group-hover:bg-[#0057D9] text-[#64748B] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <lucide-icon [name]="app.lang() === 'ar' ? 'ArrowLeft' : 'ArrowRight'" [size]="13" class="flex items-center" />
                  </span>
                </button>
              }
            </div>
          </div>
        </div>
      </app-modal>
    </div>
  `,
})
export class AppShellComponent implements OnInit {
  readonly app = inject(AppStateService);
  private readonly router = inject(Router);
  private readonly notifRef = viewChild<ElementRef<HTMLDivElement>>('notifRef');

  readonly activeView = signal<ViewId>('dashboard');
  readonly mobileOpen = signal(false);
  readonly collapsed = signal(false);
  readonly sidebarSearch = signal('');
  readonly notifOpen = signal(false);
  readonly notifTab = signal<'all' | 'stock' | 'expiry'>('all');
  readonly cmdOpen = signal(false);
  readonly cmdQuery = signal('');
  readonly expandedGroupId = signal<string | null>('catalog');

  ngOnInit(): void {
    this.syncActiveView(this.router.url);
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      this.syncActiveView(e.urlAfterRedirects);
    });
  }

  private syncActiveView(url: string): void {
    const clean = url.split('?')[0].split('#')[0].replace(/^\//, '');
    const id = (clean in ALL_VIEWS_META ? clean : 'dashboard') as ViewId;
    this.activeView.set(id);
    const parentItem = this.app.state().menuItems.find((it) => it.viewId === id && it.groupId !== 'quick');
    if (parentItem) {
      this.expandedGroupId.set(parentItem.groupId);
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.cmdOpen.update((v) => !v);
    }
    if (e.key === 'Escape' && this.notifOpen()) {
      this.notifOpen.set(false);
    }
  }

  @HostListener('document:mousedown', ['$event'])
  onDocClick(e: MouseEvent): void {
    if (!this.notifOpen()) return;
    const el = this.notifRef()?.nativeElement;
    if (el && !el.contains(e.target as Node)) {
      this.notifOpen.set(false);
    }
  }

  readonly activeMeta = computed(() => {
    const id = this.activeView();
    const base = ALL_VIEWS_META[id] || ALL_VIEWS_META.dashboard;
    const item = this.app.state().menuItems.find((it) => it.viewId === id);
    if (!item) return base;
    const grp = this.app.state().menuGroups.find((g) => g.id === item.groupId);
    return {
      ...base,
      labelAr: item.labelAr || base.labelAr,
      labelEn: item.labelEn || base.labelEn,
      groupAr: grp?.labelAr || base.groupAr,
      groupEn: grp?.labelEn || base.groupEn,
    };
  });
  readonly pendingRasdCount = computed(() => this.app.state().rasdAlerts.filter((a) => a.status === 'pending').length);
  readonly countryShortName = computed(() => {
    const code = this.app.countryProfile().code;
    if (code === 'SA') return this.app.t('السعودية', 'Saudi Arabia');
    return this.app.t('مصر', 'Egypt');
  });
  readonly collapseArrowIcon = computed(() => {
    const isAr = this.app.lang() === 'ar';
    if (this.collapsed()) return isAr ? 'ChevronLeft' : 'ChevronRight';
    return isAr ? 'ChevronRight' : 'ChevronLeft';
  });

  readonly notifications = computed(() => {
    const threshold = this.app.state().storeSettings.nearExpiryDaysThreshold;
    const readIds = this.app.readNotificationIds();
    const isAr = this.app.lang() === 'ar';
    const lowStock: NotificationItem[] = this.app
      .state()
      .products.filter((p) => p.stock <= p.minStock)
      .map((p) => {
        const key = `low-${p.id}-${p.stock}`;
        return {
          id: key,
          kind: 'stock',
          productId: p.id,
          title: isAr ? p.nameAr : p.nameEn,
          detail:
            p.stock === 0
              ? this.app.t('نفد من المخزون تماماً', 'Out of stock')
              : this.app.t(`الرصيد منخفض: ${p.stock} / الحد الأدنى ${p.minStock}`, `Low stock: ${p.stock} / min ${p.minStock}`),
          barcode: p.barcode,
          isRead: readIds.includes(key),
        };
      });

    const nearExpiry: NotificationItem[] = this.app
      .state()
      .products.map((p) => ({ p, daysLeft: daysUntil(p.expiryDate) }))
      .filter((x) => x.daysLeft <= threshold)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .map(({ p, daysLeft }) => {
        const key = `exp-${p.id}-${p.expiryDate}`;
        return {
          id: key,
          kind: 'expiry',
          productId: p.id,
          title: isAr ? p.nameAr : p.nameEn,
          detail:
            daysLeft <= 0
              ? this.app.t(`منتهي الصلاحية · تشغيلة ${p.batchNumber}`, `Expired · batch ${p.batchNumber}`)
              : this.app.t(`ينتهي خلال ${daysLeft} يوم · تشغيلة ${p.batchNumber}`, `Expires in ${daysLeft}d · batch ${p.batchNumber}`),
          barcode: p.barcode,
          isRead: readIds.includes(key),
        };
      });

    const licenseAlerts: NotificationItem[] = [];
    if (this.app.isLicenseExpired() || this.app.isLicenseExpiringSoon()) {
      const lic = this.app.licenseState();
      const left = this.app.licenseDaysLeft();
      const expired = this.app.isLicenseExpired();
      const key = `lic-${lic.expiryDate}-${expired ? 'exp' : 'warn'}`;
      licenseAlerts.push({
        id: key,
        kind: 'license',
        productId: 'license',
        title: expired
          ? this.app.t('انتهت صلاحية ترخيص النظام!', 'System License Expired!')
          : this.app.t(`تنبيه قرب انتهاء الترخيص (${left} يوم)`, `License Expiring Soon (${left}d)`),
        detail: expired
          ? this.app.t(`انتهى الاشتراك بتاريخ ${lic.expiryDate} — اضغط للتجديد والتفعيل`, `Expired on ${lic.expiryDate} — click to activate`)
          : this.app.t(`ينتهي بتاريخ ${lic.expiryDate} (عتبة التنبيه: ${this.app.licenseWarningDays()} يوم)`, `Expires ${lic.expiryDate} (warning: ${this.app.licenseWarningDays()}d)`),
        barcode: lic.licenseKey,
        isRead: readIds.includes(key),
      });
    }

    const all = [...licenseAlerts, ...nearExpiry, ...lowStock];
    return { lowStock, nearExpiry, licenseAlerts, all, total: all.length, unreadCount: all.filter((n) => !n.isRead).length };
  });

  readonly displayedNotifications = computed(() => {
    const tab = this.notifTab();
    const n = this.notifications();
    if (tab === 'stock') return n.lowStock;
    if (tab === 'expiry') return n.nearExpiry;
    return n.all;
  });

  readonly visibleGroups = computed<Array<MenuGroupConfig & { icon: string; items: MenuItemConfig[] }>>(() => {
    const s = this.app.state();
    const allItems = s.menuItems || [];
    return [...s.menuGroups]
      .filter((g) => g.id !== 'quick' && g.visible !== false)
      .sort((a, b) => a.order - b.order)
      .map((g) => ({
        ...g,
        icon: g.icon || 'Layers',
        items: allItems
          .filter((it) => it.groupId === g.id && it.visible !== false && this.app.hasPermission(it.viewId))
          .sort((a, b) => a.order - b.order),
      }))
      .filter((g) => g.items.length > 0);
  });

  readonly filteredQuick = computed<MenuItemConfig[]>(() => {
    const q = this.sidebarSearch().trim().toLowerCase();
    const quickGrp = this.app.state().menuGroups.find((g) => g.id === 'quick');
    if (quickGrp && quickGrp.visible === false) return [];
    return [...(this.app.state().menuItems || [])]
      .filter(
        (it) =>
          it.groupId === 'quick' &&
          it.visible !== false &&
          this.app.hasPermission(it.viewId) &&
          (!q || it.labelAr.toLowerCase().includes(q) || it.labelEn.toLowerCase().includes(q))
      )
      .sort((a, b) => a.order - b.order);
  });

  readonly filteredGroups = computed(() => {
    const q = this.sidebarSearch().trim().toLowerCase();
    return this.visibleGroups()
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (it) =>
            !q ||
            it.labelAr.toLowerCase().includes(q) ||
            it.labelEn.toLowerCase().includes(q) ||
            g.labelAr.toLowerCase().includes(q) ||
            g.labelEn.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  });

  readonly cmdMatches = computed(() => {
    const q = this.cmdQuery().trim().toLowerCase();
    const screens = ALL_VIEW_IDS.filter((id) => this.app.hasPermission(id))
      .filter((id) => {
        if (!q) return true;
        const m = ALL_VIEWS_META[id];
        return (
          m.labelAr.toLowerCase().includes(q) ||
          m.labelEn.toLowerCase().includes(q) ||
          m.groupAr.toLowerCase().includes(q) ||
          m.groupEn.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
    const meds = q
      ? this.app
          .state()
          .products.filter(
            (p) => p.nameAr.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q) || p.barcode.includes(q)
          )
          .slice(0, 5)
      : [];
    return { screens, meds };
  });

  metaOf(id: ViewId) {
    return ALL_VIEWS_META[id];
  }

  getGroupBadgeCount(groupId: string): number {
    if (groupId === 'catalog') return this.notifications().nearExpiry.length;
    if (groupId === 'inventory') return this.notifications().lowStock.length;
    return 0;
  }

  isGroupOpen(id: string): boolean {
    return Boolean(this.sidebarSearch().trim()) || this.expandedGroupId() === id;
  }

  toggleGroup(id: string): void {
    this.expandedGroupId.update((cur) => (cur === id ? null : id));
  }

  expandAndOpenGroup(id: string): void {
    this.collapsed.set(false);
    this.expandedGroupId.set(id);
  }

  groupHasActive(items: MenuItemConfig[]): boolean {
    const cur = this.activeView();
    return items.some((it) => it.viewId === cur);
  }

  go(view: ViewId, intent?: { search?: string; productStatus?: 'all' | 'low' | 'expiry'; highlightProductId?: string }): void {
    this.mobileOpen.set(false);
    this.cmdOpen.set(false);
    this.cmdQuery.set('');
    this.app.navigate(view, intent);
  }

  markAllRead(): void {
    this.app.markAllNotificationsRead(this.notifications().all.map((n) => n.id));
  }

  handleNotificationClick(item: NotificationItem): void {
    this.app.markNotificationRead(item.id);
    this.notifOpen.set(false);
    if (item.kind === 'license') {
      this.app.navigate('activation');
    } else if (item.kind === 'stock') {
      this.app.navigate('products', {
        search: item.barcode,
        productStatus: 'low',
        highlightProductId: item.productId,
      });
    } else {
      this.app.navigate('near-expiry', {
        search: item.barcode,
        highlightProductId: item.productId,
      });
    }
  }

  goLowStock(): void {
    this.notifOpen.set(false);
    this.app.navigate('products', { productStatus: 'low', search: '' });
  }

  goNearExpiry(): void {
    this.notifOpen.set(false);
    this.app.navigate('near-expiry');
  }
}
