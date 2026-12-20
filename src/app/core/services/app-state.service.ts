import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActivityLog,
  ApiIntegrationConfig,
  AppUser,
  AutoBackupConfig,
  BackupSnapshot,
  CountryCode,
  HeldCart,
  InvoiceItem,
  InvoiceMessagingConfig,
  Language,
  NavIntent,
  PharmacyState,
  Product,
  PurchaseInvoice,
  SaleInvoice,
  StoreSettings,
  ThemeMode,
  ToastMessage,
  ViewId,
} from '../models/pharmacy.models';
import {
  DEFAULT_MENU_GROUPS,
  DEFAULT_MENU_ITEMS,
  DEFAULT_ROLES,
  INITIAL_PHARMACY_STATE,
} from '../data/seed-data';
import {
  DEFAULT_AUTO_BACKUP,
  DEFAULT_INTEGRATIONS,
  DEFAULT_INVOICE_MESSAGING,
} from '../data/integrations-data';
import { COUNTRY_PROFILES, CountryProfile } from '../data/country-profiles';
import {
  nowTimeHHMM,
  nowTimestamp,
  setActiveCurrency,
  todayISO,
  uid,
} from '../../shared/utils/format';

const STORAGE_KEY = 'artech_pharmacy_db_v1';
const UI_KEY = 'artech_pharmacy_ui_v1';

interface UiPrefs {
  lang: Language;
  theme: ThemeMode;
  loggedInUserId: string | null;
  readNotificationIds: string[];
}

export interface CompleteSaleInput {
  customerId: string;
  items: InvoiceItem[];
  discount: number;
  taxAmount: number;
  paymentMethodId: string;
  sendPhoneOverride?: string;
  sendEmailOverride?: string;
}

export interface CreatePurchaseInput {
  supplierId: string;
  items: PurchaseInvoice['items'];
  paidAmount: number;
}

@Injectable({ providedIn: 'root' })
export class AppStateService {
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly state = signal<PharmacyState>(this.loadInitialState());
  readonly ui = signal<UiPrefs>(this.loadUiPrefs());
  readonly navIntent = signal<NavIntent | null>(null);
  readonly toasts = signal<ToastMessage[]>([]);

  readonly lang = computed<Language>(() => this.ui().lang);
  readonly theme = computed<ThemeMode>(() => this.ui().theme);
  readonly readNotificationIds = computed<string[]>(() => this.ui().readNotificationIds);
  readonly currentUser = computed<AppUser | null>(() => {
    const id = this.ui().loggedInUserId;
    if (!id) return null;
    const users = this.state().users;
    return users.find((u) => u.id === id) || users[0] || null;
  });
  readonly hasOpenShift = computed<boolean>(() =>
    this.state().shifts.some((s) => s.status === 'open')
  );
  readonly openShiftsCount = computed<number>(
    () => this.state().shifts.filter((s) => s.status === 'open').length
  );

  readonly countryProfile = computed<CountryProfile>(() => {
    const code = this.state().storeSettings?.country || 'EG';
    return COUNTRY_PROFILES[code] || COUNTRY_PROFILES.EG;
  });

  constructor() {
    effect(() => {
      const s = this.state();
      setActiveCurrency(s.storeSettings?.currencyAr || 'ج.م', s.storeSettings?.currencyEn || 'EGP');
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      } catch {
        // Ignore storage quota errors
      }
    });

    effect(() => {
      const prefs = this.ui();
      try {
        localStorage.setItem(UI_KEY, JSON.stringify(prefs));
      } catch {
        // Ignore storage errors
      }
      const html = document.documentElement;
      html.lang = prefs.lang;
      html.dir = prefs.lang === 'ar' ? 'rtl' : 'ltr';
      if (prefs.theme === 'dark') {
        html.classList.add('dark');
      } else {
        html.classList.remove('dark');
      }
    });

    // Background scheduled automatic backup checker (every 30s)
    const timer = setInterval(() => this.checkAutoBackup(), 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  private loadInitialState(): PharmacyState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PharmacyState>;
        const merged: PharmacyState = { ...INITIAL_PHARMACY_STATE, ...parsed };
        // Ensure newly added structures exist on migrated localStorage states
        if (!merged.storeSettings.country) {
          merged.storeSettings = { ...merged.storeSettings, country: 'EG' };
        }
        if (!Array.isArray(merged.roles) || merged.roles.length === 0) {
          merged.roles = DEFAULT_ROLES;
        }
        if (!Array.isArray(merged.menuItems) || merged.menuItems.length === 0) {
          merged.menuItems = DEFAULT_MENU_ITEMS;
        } else if (!merged.menuItems.some((m) => m.viewId === 'roles')) {
          merged.menuItems = [
            ...merged.menuItems,
            {
              id: 'mi-system-roles',
              viewId: 'roles',
              groupId: 'system',
              labelAr: 'الأدوار الوظيفية',
              labelEn: 'Job Roles',
              icon: 'UserCheck',
              routePath: 'Settings/Roles',
              order: 3,
              visible: true,
            },
          ];
        }
        if (!merged.menuGroups.some((g) => g.id === 'quick')) {
          merged.menuGroups = [DEFAULT_MENU_GROUPS[0], ...merged.menuGroups];
        }
        // Migrate legacy combined 'system' group into Users, Permissions, Settings
        if (merged.menuGroups.some((g) => g.id === 'system') || !merged.menuGroups.some((g) => g.id === 'permissions')) {
          merged.menuGroups = DEFAULT_MENU_GROUPS;
          const groupRemap: Partial<Record<ViewId, string>> = {
            users: 'users_mgmt',
            'activity-log': 'users_mgmt',
            roles: 'permissions',
            'menu-permissions': 'permissions',
            'store-settings': 'settings',
            integrations: 'settings',
            'menu-structure': 'settings',
            units: 'settings',
            'tax-types': 'settings',
            backup: 'settings',
          };
          merged.menuItems = merged.menuItems.map((it) => {
            const targetGrp = groupRemap[it.viewId];
            return targetGrp ? { ...it, groupId: targetGrp } : it;
          });
          if (!merged.menuItems.some((m) => m.viewId === 'integrations')) {
            merged.menuItems.push({
              id: 'mi-settings-integrations',
              viewId: 'integrations',
              groupId: 'settings',
              labelAr: 'بوابة التكاملات وواجهات الربط',
              labelEn: 'API Integrations',
              icon: 'Plug',
              routePath: 'Settings/Integrations',
              order: 2,
              visible: true,
            });
          }
          if (!merged.menuItems.some((m) => m.viewId === 'backup')) {
            merged.menuItems.push({
              id: 'mi-settings-backup',
              viewId: 'backup',
              groupId: 'settings',
              labelAr: 'النسخ الاحتياطي والاستعادة',
              labelEn: 'Backup & Restore',
              icon: 'Database',
              routePath: 'Settings/Backup',
              order: 6,
              visible: true,
            });
          }
        }
        if (!Array.isArray(merged.integrations) || merged.integrations.length === 0) {
          merged.integrations = DEFAULT_INTEGRATIONS;
        }
        if (!merged.invoiceMessaging || !merged.invoiceMessaging.EG || !merged.invoiceMessaging.SA) {
          merged.invoiceMessaging = DEFAULT_INVOICE_MESSAGING;
        }
        if (!merged.autoBackup) {
          merged.autoBackup = DEFAULT_AUTO_BACKUP;
        }
        if (!Array.isArray(merged.backupHistory)) {
          merged.backupHistory = [];
        }
        // Migrate old Vite /src/assets/ paths smoothly to Angular assets/
        const bg = merged.storeSettings?.loginBgImage;
        if (bg && (bg.includes('pharmacy_login_bg_1797762198108.jpg') || bg.startsWith('/src/assets/'))) {
          merged.storeSettings = {
            ...merged.storeSettings,
            loginBgImage: 'assets/images/pharmacy_bg_clean_1797762563202.jpg',
          };
        }
        setActiveCurrency(
          merged.storeSettings.currencyAr || 'ج.م',
          merged.storeSettings.currencyEn || 'EGP'
        );
        return merged;
      }
    } catch {
      // Fallback to seed
    }
    return INITIAL_PHARMACY_STATE;
  }

  private loadUiPrefs(): UiPrefs {
    try {
      const raw = localStorage.getItem(UI_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UiPrefs>;
        return {
          lang: parsed.lang === 'en' ? 'en' : 'ar',
          theme: parsed.theme === 'dark' ? 'dark' : 'light',
          loggedInUserId: parsed.loggedInUserId !== undefined ? parsed.loggedInUserId : 'u-1',
          readNotificationIds: Array.isArray(parsed.readNotificationIds) ? parsed.readNotificationIds : [],
        };
      }
    } catch {
      // Fallback defaults
    }
    return { lang: 'ar', theme: 'light', loggedInUserId: 'u-1', readNotificationIds: [] };
  }

  t(ar: string, en: string): string {
    return this.ui().lang === 'ar' ? ar : en;
  }

  private currencyAr(): string {
    return this.state().storeSettings?.currencyAr || 'ج.م';
  }

  notify(text: string, tone: ToastMessage['tone'] = 'success'): void {
    const id = uid('tst');
    this.toasts.update((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      this.toasts.update((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }

  dismissToast(id: string): void {
    this.toasts.update((prev) => prev.filter((item) => item.id !== id));
  }

  navigate(view: ViewId, intent?: NavIntent): void {
    if (view === 'pos' && !this.hasOpenShift()) {
      this.navIntent.set(null);
      this.notify(
        this.t(
          'لا توجد وردية مفتوحة حالياً — يرجى فتح وردية جديدة أولاً لبدء البيع',
          'No open shift — please open a shift first before entering POS'
        ),
        'warning'
      );
      this.router.navigate(['/shifts']);
      return;
    }
    this.navIntent.set(intent ?? null);
    this.router.navigate([`/${view}`]);
  }

  clearNavIntent(): void {
    this.navIntent.set(null);
  }

  markNotificationRead(id: string): void {
    this.ui.update((prev) =>
      prev.readNotificationIds.includes(id)
        ? prev
        : { ...prev, readNotificationIds: [...prev.readNotificationIds, id].slice(-200) }
    );
  }

  markAllNotificationsRead(ids: string[]): void {
    this.ui.update((prev) => ({
      ...prev,
      readNotificationIds: Array.from(new Set([...prev.readNotificationIds, ...ids])).slice(-200),
    }));
  }

  resetReadNotifications(): void {
    this.ui.update((prev) => ({ ...prev, readNotificationIds: [] }));
  }

  toggleLanguage(): void {
    this.ui.update((prev) => ({ ...prev, lang: prev.lang === 'ar' ? 'en' : 'ar' }));
  }

  toggleTheme(): void {
    this.ui.update((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));
  }

  loginAs(emailOrRole: string, isRole = false): boolean {
    const users = this.state().users;
    const user = isRole
      ? users.find((u) => u.role === emailOrRole && u.active)
      : users.find((u) => u.email.toLowerCase() === emailOrRole.toLowerCase().trim() && u.active) || users[0];
    if (!user) return false;
    this.ui.update((prev) => ({ ...prev, loggedInUserId: user.id }));
    this.router.navigate(['/dashboard']);
    this.notify(this.t(`مرحباً، ${user.name}`, `Welcome, ${user.name}`), 'success');
    return true;
  }

  logout(): void {
    this.ui.update((prev) => ({ ...prev, loggedInUserId: null }));
    this.router.navigate(['/login']);
    this.notify(this.t('تم تسجيل الخروج بنجاح', 'Signed out successfully'), 'info');
  }

  hasPermission(view: ViewId): boolean {
    const user = this.currentUser();
    if (!user) return view === 'login';
    if (user.role === 'admin') return true;
    const list = this.state().rolePermissions[user.role] || [];
    return list.includes(view);
  }

  updateState(
    updater: (prev: PharmacyState) => PharmacyState,
    logEntry?: Omit<ActivityLog, 'id' | 'timestamp' | 'userName'>
  ): void {
    const userName = this.currentUser()?.name || 'النظام';
    this.state.update((prev) => {
      const next = updater(prev);
      if (logEntry) {
        const entry: ActivityLog = {
          id: uid('act'),
          timestamp: nowTimestamp(),
          userName,
          ...logEntry,
        };
        return { ...next, activityLogs: [entry, ...next.activityLogs].slice(0, 200) };
      }
      return next;
    });
  }

  completeSale(input: CompleteSaleInput): SaleInvoice | null {
    if (input.items.length === 0) return null;
    const s = this.state();
    const customer = s.customers.find((c) => c.id === input.customerId) || s.customers[0];
    const pm = s.paymentMethods.find((p) => p.id === input.paymentMethodId) || s.paymentMethods[0];
    const subtotal = input.items.reduce((sum, it) => sum + it.unitPrice * it.qty - it.discount, 0);
    const total = Math.max(0, subtotal - input.discount + input.taxAmount);
    const costTotal = input.items.reduce((sum, it) => sum + it.costPrice * it.qty, 0);
    const profit = Math.max(0, subtotal - input.discount - costTotal);
    const invoiceNum = `INV-2026-${8413 + s.sales.length}`;
    const user = this.currentUser();

    const country = s.storeSettings.country || 'EG';
    const msgCfg = s.invoiceMessaging?.[country];
    const targetPhone = (input.sendPhoneOverride ?? customer.phone ?? '').trim();
    const targetEmail = (input.sendEmailOverride ?? customer.email ?? '').trim();
    const autoWa = Boolean(msgCfg?.autoSendWhatsapp && targetPhone && targetPhone !== '-');
    const autoEm = Boolean(msgCfg?.autoSendEmail && targetEmail);

    const invoice: SaleInvoice = {
      id: uid('inv'),
      number: invoiceNum,
      customerId: customer.id,
      customerName: customer.name,
      date: todayISO(),
      time: nowTimeHHMM(),
      items: input.items,
      subtotal,
      discount: input.discount,
      taxAmount: input.taxAmount,
      total,
      profit,
      paymentMethodId: pm.id,
      paymentMethodName: pm.nameAr,
      cashierId: user?.id || 'u-1',
      cashierName: user?.name || 'د. أحمد المنصور',
      status: pm.type === 'credit' ? 'credit' : 'paid',
      whatsappSent: autoWa,
      emailSent: autoEm,
      sentToPhone: targetPhone || undefined,
      sentToEmail: targetEmail || undefined,
    };

    this.updateState(
      (prev) => {
        const updatedProducts = prev.products.map((p) => {
          const sold = input.items.find((it) => it.productId === p.id);
          return sold ? { ...p, stock: Math.max(0, p.stock - sold.qty) } : p;
        });

        const updatedCustomers = prev.customers.map((c) => {
          if (c.id !== customer.id) return c;
          const addedDebt = pm.type === 'credit' ? total : 0;
          return {
            ...c,
            totalPurchases: c.totalPurchases + total,
            balanceDue: c.balanceDue + addedDebt,
            status: c.balanceDue + addedDebt > 0 ? 'credit' : c.status,
          };
        });

        const isCashFlow = pm.type !== 'credit';
        const newBalance = isCashFlow ? prev.treasuryBalance + total : prev.treasuryBalance;
        const treasuryEntry = isCashFlow
          ? [
              {
                id: uid('tr'),
                number: `TR-${4413 + prev.treasury.length}`,
                date: todayISO(),
                time: nowTimeHHMM(),
                type: 'in' as const,
                description: `فاتورة مبيعات ${invoiceNum} (${pm.nameAr})`,
                amount: total,
                balanceAfter: newBalance,
                source: 'مبيعات POS',
                createdBy: user?.name || 'د. أحمد المنصور',
              },
              ...prev.treasury,
            ]
          : prev.treasury;

        let shiftUpdated = false;
        const updatedShifts = prev.shifts.map((sh) => {
          if (!shiftUpdated && sh.status === 'open') {
            shiftUpdated = true;
            return {
              ...sh,
              invoicesCount: sh.invoicesCount + 1,
              totalSales: sh.totalSales + total,
              cashCollected: pm.type === 'cash' ? sh.cashCollected + total : sh.cashCollected,
            };
          }
          return sh;
        });

        return {
          ...prev,
          products: updatedProducts,
          customers: updatedCustomers,
          sales: [invoice, ...prev.sales],
          treasury: treasuryEntry,
          treasuryBalance: newBalance,
          shifts: updatedShifts,
        };
      },
      {
        action: 'إصدار فاتورة مبيعات',
        module: 'شاشة البيع',
        details: `${invoiceNum} — ${customer.name} بقيمة ${total.toFixed(2)} ${this.currencyAr()}`,
        severity: 'success',
      }
    );

    if (autoWa || autoEm) {
      const ch = autoWa && autoEm ? this.t('واتساب والبريد الإلكتروني', 'WhatsApp & Email') : autoWa ? this.t('واتساب', 'WhatsApp') : this.t('البريد الإلكتروني', 'Email');
      this.notify(this.t(`تم إصدار الفاتورة ${invoiceNum} وجدولة إرسالها عبر ${ch}`, `Invoice ${invoiceNum} queued via ${ch}`), 'success');
    } else {
      this.notify(this.t(`تم إصدار الفاتورة ${invoiceNum} بنجاح`, `Invoice ${invoiceNum} completed`), 'success');
    }
    return invoice;
  }

  createPurchase(input: CreatePurchaseInput): PurchaseInvoice | null {
    if (input.items.length === 0) return null;
    const s = this.state();
    const supplier = s.suppliers.find((x) => x.id === input.supplierId) || s.suppliers[0];
    const totalCost = input.items.reduce((sum, it) => sum + it.unitCost * it.qty, 0);
    const paid = Math.min(totalCost, Math.max(0, input.paidAmount));
    const number = `PUR-2026-${4411 + s.purchases.length}`;
    const user = this.currentUser();

    const purchase: PurchaseInvoice = {
      id: uid('pur'),
      number,
      supplierId: supplier.id,
      supplierName: supplier.name,
      date: todayISO(),
      items: input.items,
      totalCost,
      paidAmount: paid,
      status: paid >= totalCost ? 'paid' : paid > 0 ? 'partial' : 'credit',
      createdBy: user?.name || 'د. أحمد المنصور',
    };

    this.updateState(
      (prev) => {
        const updatedProducts = prev.products.map((p) => {
          const added = input.items.find((it) => it.productId === p.id);
          return added
            ? {
                ...p,
                stock: p.stock + added.qty,
                buyPrice: added.unitCost,
                batchNumber: added.batchNumber || p.batchNumber,
                expiryDate: added.expiryDate || p.expiryDate,
              }
            : p;
        });
        const remaining = totalCost - paid;
        const updatedSuppliers = prev.suppliers.map((sup) =>
          sup.id === supplier.id
            ? { ...sup, totalSupplied: sup.totalSupplied + totalCost, balanceDue: sup.balanceDue + remaining }
            : sup
        );
        const newBalance = paid > 0 ? prev.treasuryBalance - paid : prev.treasuryBalance;
        const treasuryEntry =
          paid > 0
            ? [
                {
                  id: uid('tr'),
                  number: `TR-${4413 + prev.treasury.length}`,
                  date: todayISO(),
                  time: nowTimeHHMM(),
                  type: 'out' as const,
                  description: `سداد فاتورة شراء ${number} — ${supplier.name}`,
                  amount: paid,
                  balanceAfter: newBalance,
                  source: 'مشتريات',
                  createdBy: user?.name || 'د. أحمد المنصور',
                },
                ...prev.treasury,
              ]
            : prev.treasury;

        return {
          ...prev,
          products: updatedProducts,
          suppliers: updatedSuppliers,
          purchases: [purchase, ...prev.purchases],
          treasury: treasuryEntry,
          treasuryBalance: newBalance,
        };
      },
      {
        action: 'اعتماد فاتورة شراء',
        module: 'المشتريات',
        details: `${number} — ${supplier.name} بإجمالي ${totalCost.toFixed(2)} ${this.currencyAr()}`,
        severity: 'info',
      }
    );

    this.notify(this.t(`تم حفظ فاتورة الشراء ${number} وتحديث المخزون`, `Purchase ${number} saved and stock updated`), 'success');
    return purchase;
  }

  createExpense(category: string, description: string, amount: number): void {
    const number = `EXP-${905 + this.state().expenses.length}`;
    const user = this.currentUser();
    this.updateState(
      (prev) => {
        const newBalance = prev.treasuryBalance - amount;
        return {
          ...prev,
          expenses: [
            { id: uid('exp'), number, date: todayISO(), category, description, amount, createdBy: user?.name || 'د. أحمد المنصور' },
            ...prev.expenses,
          ],
          treasuryBalance: newBalance,
          treasury: [
            {
              id: uid('tr'),
              number: `TR-${4413 + prev.treasury.length}`,
              date: todayISO(),
              time: nowTimeHHMM(),
              type: 'out',
              description: `${category}: ${description}`,
              amount,
              balanceAfter: newBalance,
              source: 'مصروفات',
              createdBy: user?.name || 'د. أحمد المنصور',
            },
            ...prev.treasury,
          ],
        };
      },
      { action: 'تسجيل مصروف', module: 'المصروفات', details: `${number} — ${description} (${amount.toFixed(2)} ${this.currencyAr()})`, severity: 'warning' }
    );
    this.notify(this.t('تم تسجيل المصروف وخصمه من الخزينة', 'Expense recorded and deducted from treasury'), 'success');
  }

  createTreasuryEntry(type: 'in' | 'out', description: string, amount: number, source: string): void {
    const user = this.currentUser();
    this.updateState(
      (prev) => {
        const newBalance = type === 'in' ? prev.treasuryBalance + amount : prev.treasuryBalance - amount;
        return {
          ...prev,
          treasuryBalance: newBalance,
          treasury: [
            {
              id: uid('tr'),
              number: `TR-${4413 + prev.treasury.length}`,
              date: todayISO(),
              time: nowTimeHHMM(),
              type,
              description,
              amount,
              balanceAfter: newBalance,
              source,
              createdBy: user?.name || 'د. أحمد المنصور',
            },
            ...prev.treasury,
          ],
        };
      },
      { action: type === 'in' ? 'إيداع خزينة' : 'صرف خزينة', module: 'الخزينة', details: `${description} (${amount.toFixed(2)} ${this.currencyAr()})`, severity: 'info' }
    );
    this.notify(this.t('تم تسجيل حركة الخزينة بنجاح', 'Treasury entry recorded'), 'success');
  }

  createStockVoucher(kind: 'in' | 'out' | 'damaged', productId: string, qty: number, reason: string): boolean {
    const s = this.state();
    const product = s.products.find((p) => p.id === productId);
    if (!product || qty <= 0) return false;
    const prefix = kind === 'in' ? 'IN-2026' : kind === 'out' ? 'OUT-2026' : 'DMG';
    const number = `${prefix}-${310 + s.stockVouchers.length}`;
    const value = qty * product.buyPrice;
    const user = this.currentUser();

    this.updateState(
      (prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, stock: kind === 'in' ? p.stock + qty : Math.max(0, p.stock - qty) } : p
        ),
        stockVouchers: [
          {
            id: uid('sv'),
            number,
            kind,
            date: todayISO(),
            productId,
            productName: product.nameAr,
            batchNumber: product.batchNumber,
            qty,
            value,
            reason,
            createdBy: user?.name || 'د. أحمد المنصور',
          },
          ...prev.stockVouchers,
        ],
      }),
      {
        action: kind === 'in' ? 'إذن إضافة مخزني' : kind === 'out' ? 'إذن صرف مخزني' : 'محضر تالف',
        module: 'الحركات المخزنية',
        details: `${number} — ${product.nameAr} (${qty})`,
        severity: kind === 'damaged' ? 'warning' : 'info',
      }
    );
    this.notify(this.t(`تم اعتماد السند ${number} وتحديث الرصيد`, `Voucher ${number} recorded and stock updated`), 'success');
    return true;
  }

  applyStockCount(scope: string, counts: Record<string, number>, notes: string): void {
    const s = this.state();
    const details = Object.entries(counts)
      .map(([pid, actualQty]) => {
        const p = s.products.find((x) => x.id === pid);
        if (!p) return null;
        return { productId: pid, nameAr: p.nameAr, systemQty: p.stock, actualQty, diff: actualQty - p.stock, cost: p.buyPrice };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const varianceUnits = details.reduce((sum, d) => sum + d.diff, 0);
    const varianceValue = details.reduce((sum, d) => sum + d.diff * d.cost, 0);
    const number = `CNT-2026-${42 + s.stockCounts.length}`;
    const user = this.currentUser();

    this.updateState(
      (prev) => ({
        ...prev,
        products: prev.products.map((p) => (counts[p.id] !== undefined ? { ...p, stock: Math.max(0, counts[p.id]) } : p)),
        stockCounts: [
          {
            id: uid('sc'),
            number,
            date: todayISO(),
            scope,
            itemsCounted: details.length,
            varianceUnits,
            varianceValue,
            notes,
            createdBy: user?.name || 'د. أحمد المنصور',
            details: details.map(({ productId, nameAr, systemQty, actualQty, diff }) => ({ productId, nameAr, systemQty, actualQty, diff })),
          },
          ...prev.stockCounts,
        ],
      }),
      { action: 'اعتماد جرد مخزني', module: 'الجرد', details: `${number} — ${details.length} صنف (فارق ${varianceUnits})`, severity: varianceUnits === 0 ? 'success' : 'warning' }
    );
    this.notify(this.t(`تم اعتماد الجرد ${number} وتسوية الكميات`, `Stock count ${number} applied`), 'success');
  }

  recordReturn(kind: 'sale' | 'purchase', refInvoiceNumber: string, partyName: string, productId: string, qty: number, reason: string): void {
    const s = this.state();
    const p = s.products.find((x) => x.id === productId);
    if (!p || qty <= 0) return;
    const amount = qty * (kind === 'sale' ? p.sellPrice : p.buyPrice);
    const number = `${kind === 'sale' ? 'SR' : 'PR'}-2026-${205 + s.returns.length}`;
    const user = this.currentUser();

    this.updateState(
      (prev) => {
        const newBalance = kind === 'sale' ? prev.treasuryBalance - amount : prev.treasuryBalance + amount;
        return {
          ...prev,
          products: prev.products.map((item) =>
            item.id === productId
              ? { ...item, stock: kind === 'sale' ? item.stock + qty : Math.max(0, item.stock - qty) }
              : item
          ),
          returns: [
            { id: uid('ret'), number, kind, refInvoiceNumber, partyName, date: todayISO(), productId, productName: p.nameAr, qty, amount, reason, createdBy: user?.name || 'د. أحمد المنصور' },
            ...prev.returns,
          ],
          treasuryBalance: newBalance,
          treasury: [
            {
              id: uid('tr'),
              number: `TR-${4413 + prev.treasury.length}`,
              date: todayISO(),
              time: nowTimeHHMM(),
              type: kind === 'sale' ? 'out' : 'in',
              description: `${kind === 'sale' ? 'مرتجع مبيعات' : 'مرتجع مشتريات'} ${number} — ${p.nameAr}`,
              amount,
              balanceAfter: newBalance,
              source: kind === 'sale' ? 'مرتجع مبيعات' : 'مرتجع مشتريات',
              createdBy: user?.name || 'د. أحمد المنصور',
            },
            ...prev.treasury,
          ],
        };
      },
      { action: kind === 'sale' ? 'تسجيل مرتجع مبيعات' : 'تسجيل مرتجع مشتريات', module: 'المرتجعات', details: `${number} — ${p.nameAr} (${qty})`, severity: 'warning' }
    );
    this.notify(this.t(`تم تسجيل المرتجع ${number} بنجاح`, `Return ${number} recorded`), 'success');
  }

  payCustomerDebt(customerId: string, amount: number): void {
    const cust = this.state().customers.find((c) => c.id === customerId);
    if (!cust || amount <= 0) return;
    const paid = Math.min(cust.balanceDue, amount);
    const user = this.currentUser();
    this.updateState(
      (prev) => {
        const newBalance = prev.treasuryBalance + paid;
        return {
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === customerId ? { ...c, balanceDue: Math.max(0, c.balanceDue - paid), status: c.balanceDue - paid <= 0 ? 'active' : 'credit' } : c
          ),
          treasuryBalance: newBalance,
          treasury: [
            {
              id: uid('tr'),
              number: `TR-${4413 + prev.treasury.length}`,
              date: todayISO(),
              time: nowTimeHHMM(),
              type: 'in',
              description: `تحصيل مديونية عميل — ${cust.name}`,
              amount: paid,
              balanceAfter: newBalance,
              source: 'تحصيل عملاء',
              createdBy: user?.name || 'د. أحمد المنصور',
            },
            ...prev.treasury,
          ],
        };
      },
      { action: 'تحصيل مديونية عميل', module: 'العملاء', details: `${cust.name} — ${paid.toFixed(2)} ${this.currencyAr()}`, severity: 'success' }
    );
    this.notify(this.t('تم تحصيل الدفعة وإيداعها بالخزينة', 'Payment collected and added to treasury'), 'success');
  }

  paySupplierBalance(supplierId: string, amount: number): void {
    const sup = this.state().suppliers.find((s) => s.id === supplierId);
    if (!sup || amount <= 0) return;
    const paid = Math.min(sup.balanceDue, amount);
    const user = this.currentUser();
    this.updateState(
      (prev) => {
        const newBalance = prev.treasuryBalance - paid;
        return {
          ...prev,
          suppliers: prev.suppliers.map((s) => (s.id === supplierId ? { ...s, balanceDue: Math.max(0, s.balanceDue - paid) } : s)),
          treasuryBalance: newBalance,
          treasury: [
            {
              id: uid('tr'),
              number: `TR-${4413 + prev.treasury.length}`,
              date: todayISO(),
              time: nowTimeHHMM(),
              type: 'out',
              description: `سداد دفعة لمورد — ${sup.name}`,
              amount: paid,
              balanceAfter: newBalance,
              source: 'سداد موردين',
              createdBy: user?.name || 'د. أحمد المنصور',
            },
            ...prev.treasury,
          ],
        };
      },
      { action: 'سداد دفعة مورد', module: 'الموردين', details: `${sup.name} — ${paid.toFixed(2)} ${this.currencyAr()}`, severity: 'info' }
    );
    this.notify(this.t('تم سداد الدفعة للمورد بنجاح', 'Supplier payment recorded'), 'success');
  }

  closeShift(shiftId: string): string | null {
    const shift = this.state().shifts.find((s) => s.id === shiftId);
    if (!shift) return null;
    const closedAt = nowTimestamp();
    this.updateState(
      (prev) => ({
        ...prev,
        shifts: prev.shifts.map((s) => (s.id === shiftId ? { ...s, status: 'closed', closedAt } : s)),
      }),
      { action: 'إغلاق وردية', module: 'الورديات', details: `إغلاق جلسة ${shift.userName} (${shift.totalSales.toFixed(2)} ${this.currencyAr()})`, severity: 'info' }
    );
    this.notify(this.t(`تم إغلاق وردية ${shift.userName}`, `Closed shift for ${shift.userName}`), 'info');
    return closedAt;
  }

  openShift(openingCash: number): void {
    const user = this.currentUser();
    this.updateState(
      (prev) => ({
        ...prev,
        shifts: [
          {
            id: uid('shf'),
            userId: user?.id || 'u-1',
            userName: user?.name || 'د. أحمد المنصور',
            roleLabel: user?.roleLabelAr || 'مدير النظام',
            openedAt: nowTimestamp(),
            openingCash,
            invoicesCount: 0,
            totalSales: 0,
            cashCollected: 0,
            status: 'open',
          },
          ...prev.shifts,
        ],
      }),
      { action: 'فتح وردية جديدة', module: 'الورديات', details: `عهدة افتتاحية ${openingCash.toFixed(2)} ${this.currencyAr()}`, severity: 'success' }
    );
    this.notify(this.t('تم فتح وردية جديدة بنجاح', 'New shift opened'), 'success');
  }

  holdCart(label: string, customerId: string, items: InvoiceItem[]): void {
    if (items.length === 0) return;
    this.updateState((prev) => ({
      ...prev,
      heldCarts: [{ id: uid('hc'), label, createdAt: nowTimeHHMM(), customerId, items }, ...prev.heldCarts],
    }));
    this.notify(this.t('تم تعليق الفاتورة مؤقتاً', 'Cart placed on hold'), 'info');
  }

  removeHeldCart(id: string): HeldCart | undefined {
    const target = this.state().heldCarts.find((h) => h.id === id);
    if (target) {
      this.updateState((prev) => ({ ...prev, heldCarts: prev.heldCarts.filter((h) => h.id !== id) }));
    }
    return target;
  }

  saveStoreSettings(patch: Partial<StoreSettings>): void {
    this.updateState(
      (prev) => ({ ...prev, storeSettings: { ...prev.storeSettings, ...patch } }),
      { action: 'تحديث إعدادات المتجر', module: 'إعدادات المتجر', details: 'تم حفظ تعديلات بيانات الصيدلية', severity: 'info' }
    );
    this.notify(this.t('تم حفظ الإعدادات بنجاح', 'Settings saved successfully'), 'success');
  }

  switchCountry(code: CountryCode): void {
    const profile = COUNTRY_PROFILES[code];
    if (!profile) return;
    setActiveCurrency(profile.currencyAr, profile.currencyEn);
    this.updateState(
      (prev) => ({
        ...prev,
        storeSettings: {
          ...prev.storeSettings,
          country: code,
          currencyAr: profile.currencyAr,
          currencyEn: profile.currencyEn,
          branchName: profile.defaultBranchAr,
          address: profile.defaultAddressAr,
          taxNumber: profile.taxNumberPlaceholder,
          licenseNumber: profile.licensePlaceholder,
          phone: profile.phonePlaceholder,
          receiptFooterAr: profile.receiptFooterAr,
          receiptFooterEn: profile.receiptFooterEn,
        },
        taxTypes: prev.taxTypes.map((tx) =>
          tx.id === 'tax-14' || tx.rate === 14 || tx.rate === 15
            ? {
                ...tx,
                nameAr: profile.vatNameAr,
                rate: profile.vatRate,
              }
            : tx
        ),
        categories: prev.categories.map((c) =>
          c.id === 'cat-derma' ? { ...c, taxRate: profile.vatRate } : c
        ),
        paymentMethods: prev.paymentMethods.map((pm) => {
          if (pm.id === 'pm-card') return { ...pm, nameAr: profile.cardMethodAr };
          if (pm.id === 'pm-wallet') return { ...pm, nameAr: profile.walletMethodAr };
          return pm;
        }),
      }),
      {
        action: 'تغيير دولة النظام',
        module: 'إعدادات المتجر',
        details: `تم التبديل إلى ${profile.nameAr} (${profile.currencyAr} · ضريبة ${profile.vatRate}%)`,
        severity: 'info',
      }
    );
    this.notify(
      this.t(
        `تم تحديث النظام بالكامل إلى ${profile.nameAr} (${profile.currencyAr} · ضريبة ${profile.vatRate}%)`,
        `System localized to ${profile.nameEn} (${profile.currencyEn} · VAT ${profile.vatRate}%)`
      ),
      'success'
    );
  }

  upsertProduct(product: Omit<Product, 'id'> & { id?: string }): void {
    const isEdit = Boolean(product.id);
    this.updateState(
      (prev) => {
        if (isEdit) {
          return {
            ...prev,
            products: prev.products.map((p) => (p.id === product.id ? ({ ...product, id: product.id! } as Product) : p)),
          };
        }
        return {
          ...prev,
          products: [{ ...product, id: uid('p') } as Product, ...prev.products],
        };
      },
      {
        action: isEdit ? 'تعديل صنف' : 'إضافة صنف جديد',
        module: 'الأصناف',
        details: `${product.nameAr} (${product.barcode})`,
        severity: 'success',
      }
    );
    this.notify(this.t(isEdit ? 'تم تحديث بيانات الصنف' : 'تمت إضافة الصنف بنجاح', isEdit ? 'Product updated' : 'Product added'), 'success');
  }

  deleteProduct(id: string): void {
    const target = this.state().products.find((p) => p.id === id);
    this.updateState(
      (prev) => ({ ...prev, products: prev.products.filter((p) => p.id !== id) }),
      { action: 'حذف صنف', module: 'الأصناف', details: target?.nameAr || id, severity: 'warning' }
    );
    this.notify(this.t('تم حذف الصنف', 'Product removed'), 'info');
  }

  resetDemoData(): void {
    this.state.set(INITIAL_PHARMACY_STATE);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_PHARMACY_STATE));
    this.notify(this.t('تمت استعادة البيانات الافتراضية', 'Demo data restored'), 'info');
  }

  importBackupJson(jsonText: string): boolean {
    try {
      const parsed = JSON.parse(jsonText) as Partial<PharmacyState>;
      if (!parsed.products || !parsed.storeSettings) return false;
      const keepHistory = this.state().backupHistory || [];
      this.state.set({ ...INITIAL_PHARMACY_STATE, ...parsed, backupHistory: keepHistory });
      this.notify(this.t('تم استيراد النسخة الاحتياطية بنجاح', 'Backup imported successfully'), 'success');
      return true;
    } catch {
      this.notify(this.t('ملف النسخة الاحتياطية غير صالح', 'Invalid backup JSON file'), 'error');
      return false;
    }
  }

  // ===== API Integrations (Per Country) =====
  saveIntegration(updated: ApiIntegrationConfig): void {
    this.updateState(
      (prev) => ({
        ...prev,
        integrations: prev.integrations.map((item) => (item.id === updated.id ? { ...updated } : item)),
      }),
      {
        action: 'تحديث إعدادات ربط API',
        module: 'التكاملات',
        details: `${updated.providerNameAr} (${updated.country}) — ${updated.enabled ? 'مفعّل' : 'معطّل'}`,
        severity: 'info',
      }
    );
    this.notify(
      this.t(`تم حفظ إعدادات ${updated.providerNameAr}`, `Saved ${updated.providerNameEn} settings`),
      'success'
    );
  }

  addIntegration(item: Omit<ApiIntegrationConfig, 'id'>, bothCountries = false): void {
    const targets: CountryCode[] = bothCountries ? ['EG', 'SA'] : [item.country];
    const newItems: ApiIntegrationConfig[] = targets.map((c) => ({
      ...item,
      id: uid(`int-${c.toLowerCase()}`),
      country: c,
      providerCode: (item.providerCode || 'CUSTOM').toUpperCase().replace(/\s+/g, '_'),
      webhookUrl: item.webhookUrl || `/api/webhooks/${c.toLowerCase()}/${(item.providerCode || 'custom').toLowerCase().replace(/\s+/g, '-')}`,
    }));
    this.updateState(
      (prev) => ({
        ...prev,
        integrations: [...newItems, ...(prev.integrations || [])],
      }),
      {
        action: 'إضافة واجهة ربط API جديدة',
        module: 'التكاملات',
        details: `${item.providerNameAr} (${bothCountries ? 'مصر والسعودية' : item.country === 'SA' ? 'السعودية' : 'مصر'})`,
        severity: 'success',
      }
    );
    this.notify(
      this.t(
        bothCountries
          ? `تمت إضافة ${item.providerNameAr} لكل من مصر والسعودية`
          : `تمت إضافة ${item.providerNameAr} بنجاح`,
        bothCountries ? `Added ${item.providerNameEn} for both countries` : `Added ${item.providerNameEn}`
      ),
      'success'
    );
  }

  deleteIntegration(id: string): void {
    const target = this.state().integrations.find((x) => x.id === id);
    if (!target) return;
    this.updateState(
      (prev) => ({
        ...prev,
        integrations: prev.integrations.filter((item) => item.id !== id),
      }),
      {
        action: 'حذف واجهة ربط API',
        module: 'التكاملات',
        details: `${target.providerNameAr} (${target.country})`,
        severity: 'warning',
      }
    );
    this.notify(
      this.t(`تم حذف ${target.providerNameAr}`, `Deleted ${target.providerNameEn}`),
      'info'
    );
  }

  testIntegration(id: string): { ok: boolean; message: string } {
    const target = this.state().integrations.find((x) => x.id === id);
    if (!target) return { ok: false, message: this.t('غير موجود', 'Not found') };
    const hasEndpoint = Boolean(target.baseUrl?.trim());
    const hasKey = Boolean(target.apiKey?.trim());
    const ok = hasEndpoint && (target.providerCode.startsWith('WHATSAPP') ? true : hasKey);
    const ts = nowTimestamp();
    const latency = 95 + Math.floor(Math.random() * 140);
    const message = ok
      ? this.t(`اتصال ناجح (${latency} مللي ثانية · وضع ${target.environment === 'live' ? 'إنتاج' : 'تجريبي'})`, `Connected (${latency}ms · ${target.environment})`)
      : this.t('يرجى إدخال مفتاح الربط (API Key) ورابط الخدمة أولاً', 'Please enter API Key and Base URL first');

    this.updateState((prev) => ({
      ...prev,
      integrations: prev.integrations.map((item) =>
        item.id === id ? { ...item, lastTestedAt: ts, lastTestStatus: ok ? 'ok' : 'error', lastTestMessage: message } : item
      ),
    }));
    this.notify(message, ok ? 'success' : 'warning');
    return { ok, message };
  }

  // ===== Per-Country Invoice Messaging (WhatsApp & Email) =====
  saveInvoiceMessaging(country: CountryCode, patch: Partial<InvoiceMessagingConfig>): void {
    this.updateState(
      (prev) => ({
        ...prev,
        invoiceMessaging: {
          ...prev.invoiceMessaging,
          [country]: { ...prev.invoiceMessaging[country], ...patch },
        },
      }),
      {
        action: 'تحديث إرسال الفواتير',
        module: 'إعدادات المتجر',
        details: `تحديث قوالب واتساب والبريد لدولة ${country === 'SA' ? 'السعودية' : 'مصر'}`,
        severity: 'info',
      }
    );
    this.notify(
      this.t('تم حفظ إعدادات إرسال الفواتير بنجاح', 'Invoice messaging settings saved'),
      'success'
    );
  }

  markInvoiceSent(invoiceId: string, channel: 'whatsapp' | 'email', targetValue?: string): void {
    this.updateState((prev) => ({
      ...prev,
      sales: prev.sales.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              whatsappSent: channel === 'whatsapp' ? true : inv.whatsappSent,
              emailSent: channel === 'email' ? true : inv.emailSent,
              sentToPhone: channel === 'whatsapp' && targetValue ? targetValue : inv.sentToPhone,
              sentToEmail: channel === 'email' && targetValue ? targetValue : inv.sentToEmail,
            }
          : inv
      ),
    }));
  }

  // ===== Backup & Automatic Scheduled Backup =====
  saveAutoBackupConfig(patch: Partial<AutoBackupConfig>): void {
    this.updateState(
      (prev) => ({
        ...prev,
        autoBackup: { ...prev.autoBackup, ...patch },
      }),
      {
        action: 'تحديث جدول النسخ التلقائي',
        module: 'النسخ الاحتياطي',
        details: `النسخ التلقائي: ${patch.enabled ?? this.state().autoBackup.enabled ? 'مفعّل' : 'متوقف'} · الساعة ${patch.timeHHMM ?? this.state().autoBackup.timeHHMM}`,
        severity: 'info',
      }
    );
    this.notify(
      this.t('تم حفظ جدول النسخ الاحتياطي التلقائي', 'Auto-backup schedule saved'),
      'success'
    );
  }

  createBackupSnapshot(type: 'manual' | 'auto' = 'manual', customLabel?: string): BackupSnapshot {
    const s = this.state();
    const includeInt = s.autoBackup?.includeIntegrations !== false;
    const payloadObj: Partial<PharmacyState> = {
      ...s,
      backupHistory: [],
    };
    if (!includeInt) {
      payloadObj.integrations = [];
    }
    const payloadJson = JSON.stringify(payloadObj);
    const sizeBytes = new Blob([payloadJson]).size;
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const slotKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;

    const snapshot: BackupSnapshot = {
      id: uid('bkp'),
      timestamp: stamp,
      type,
      sizeBytes,
      counts: {
        products: s.products.length,
        sales: s.sales.length,
        customers: s.customers.length,
        users: s.users.length,
      },
      label:
        customLabel ||
        (type === 'auto'
          ? `نسخة تلقائية مجدولة (${stamp})`
          : `نسخة احتياطية يدوية (${stamp})`),
      payloadJson,
    };

    const maxKeep = Math.max(3, Math.min(30, s.autoBackup?.retentionCount || 10));
    this.updateState(
      (prev) => ({
        ...prev,
        backupHistory: [snapshot, ...(prev.backupHistory || [])].slice(0, maxKeep),
        autoBackup:
          type === 'auto'
            ? { ...prev.autoBackup, lastRunAt: stamp, lastRunSlot: slotKey }
            : prev.autoBackup,
      }),
      {
        action: type === 'auto' ? 'نسخ احتياطي تلقائي' : 'إنشاء نسخة احتياطية',
        module: 'النسخ الاحتياطي',
        details: `${snapshot.label} — ${(sizeBytes / 1024).toFixed(1)} KB`,
        severity: 'success',
      }
    );

    this.notify(
      this.t(
        type === 'auto' ? 'تم تنفيذ النسخة الاحتياطية التلقائية بنجاح' : 'تم حفظ النسخة الاحتياطية بنجاح',
        type === 'auto' ? 'Automatic backup completed' : 'Backup snapshot created'
      ),
      'success'
    );
    return snapshot;
  }

  restoreBackupSnapshot(snapshotId: string): boolean {
    const snap = (this.state().backupHistory || []).find((b) => b.id === snapshotId);
    if (!snap) return false;
    return this.importBackupJson(snap.payloadJson);
  }

  deleteBackupSnapshot(snapshotId: string): void {
    this.updateState((prev) => ({
      ...prev,
      backupHistory: (prev.backupHistory || []).filter((b) => b.id !== snapshotId),
    }));
    this.notify(this.t('تم حذف النسخة الاحتياطية', 'Backup snapshot deleted'), 'info');
  }

  private checkAutoBackup(): void {
    const cfg = this.state().autoBackup;
    if (!cfg?.enabled) return;
    const now = new Date();
    const curHH = now.getHours();
    const curMM = now.getMinutes();
    const [targetH, targetM] = (cfg.timeHHMM || '23:00').split(':').map((n) => parseInt(n, 10) || 0);
    const slotKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-${curHH}-${curMM}`;
    if (cfg.lastRunSlot === slotKey) return;

    let due = false;
    if (cfg.frequency === 'daily') {
      due = curHH === targetH && curMM === targetM;
    } else if (cfg.frequency === 'weekly') {
      due = now.getDay() === (cfg.dayOfWeek ?? 5) && curHH === targetH && curMM === targetM;
    } else if (cfg.frequency === '12h') {
      due = curMM === targetM && Math.abs(curHH - targetH) % 12 === 0;
    } else if (cfg.frequency === '6h') {
      due = curMM === targetM && Math.abs(curHH - targetH) % 6 === 0;
    }

    if (due) {
      this.createBackupSnapshot('auto');
    }
  }
}
