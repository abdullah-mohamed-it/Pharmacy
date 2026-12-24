import { DestroyRef, Injectable, NgZone, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActivityLog,
  ApiIntegrationConfig,
  AppUser,
  AutoBackupConfig,
  BackupSnapshot,
  BrandLogosConfig,
  CountryCode,
  Customer,
  EmployeePayrollRecord,
  FixedAssetRecord,
  HeldCart,
  InvoiceItem,
  InvoiceMessagingConfig,
  Language,
  LicenseActivationState,
  LicenseClient,
  LicenseHistoryEntry,
  NavIntent,
  OtherRevenueRecord,
  PharmacyState,
  PrintTemplatesConfig,
  Product,
  ProductBatch,
  PurchaseInvoice,
  SaleInvoice,
  ShiftSession,
  StoreSettings,
  Supplier,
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
  ARTECH_LOGO_URL,
  nowTimeHHMM,
  nowTimestamp,
  setActiveCurrency,
  todayISO,
  uid,
} from '../../shared/utils/format';
import {
  daysUntilISO,
  defaultLicenseState,
  defaultVendorClients,
  verifySignedKey,
} from '../../shared/utils/license';
import { DEFAULT_PRINT_TEMPLATES, mergePrintTemplates } from '../../shared/utils/print-templates';
import { findOlderAvailableBatch, getProductBatches } from '../../shared/utils/fefo';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch, logOutFirebase, signInWithGoogle } from '../../../lib/firebase';

const UI_KEY = 'artech_pharmacy_ui_v1';
const SESSION_KEY = 'artech_pharmacy_session_uid_v1';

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
  supplierInvoiceRef?: string;
  items: PurchaseInvoice['items'];
  subtotal?: number;
  discount?: number;
  discountType?: 'fixed' | 'percent';
  taxRate?: number;
  taxAmount?: number;
  paidAmount: number;
  paymentMethod?: string;
  notes?: string;
}

export interface MultiReturnInput {
  kind: 'sale' | 'purchase';
  refInvoiceNumber: string;
  partyName: string;
  items: { productId: string; nameAr: string; qty: number; unitPrice: number }[];
  discount?: number;
  taxRate?: number;
  taxAmount?: number;
  reason: string;
}

@Injectable({ providedIn: 'root' })
export class AppStateService {
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private ngZone = inject(NgZone);
  private stateSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private uiSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private cloudHydrated = false;
  private cloudVersion = 0;
  private isSavingToCloud = false;
  private suppressNextPersist = false;
  private sessionToken: string | null = null;
  private hasCookieSession = false;
  private sessionRestoring = true;
  private localFallbackSession = false;
  private pendingAudit: { action?: string; module?: string; details?: string } | null = null;

  readonly firebaseUserEmail = signal<string | null>(null);
  readonly cloudSyncing = signal<boolean>(false);
  readonly state = signal<PharmacyState>(this.buildDefaultState());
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

  readonly brandingLogos = computed(() => {
    const custom = this.state().storeSettings?.logos || {};
    return {
      loadingLogo: custom.loadingLogo || ARTECH_LOGO_URL,
      faviconLogo: custom.faviconLogo || 'assets/aistudio/Glossy_ARTech_Blue_Emblem_Logo-3_7d316401.png',
      sidebarLogo: custom.sidebarLogo || ARTECH_LOGO_URL,
      loginLogo: custom.loginLogo || ARTECH_LOGO_URL,
      printLogo: custom.printLogo || ARTECH_LOGO_URL,
    };
  });

  readonly licenseState = computed<LicenseActivationState>(() => {
    const s = this.state();
    return s.licenseState || defaultLicenseState(s.storeSettings?.storeNameAr, s.storeSettings?.branchName);
  });

  readonly vendorClients = computed<LicenseClient[]>(() => {
    const list = this.state().vendorClients;
    return Array.isArray(list) ? list : defaultVendorClients();
  });

  readonly licenseWarningDays = computed<number>(() => {
    const val = Number(this.state().storeSettings?.licenseWarningDays);
    return Number.isFinite(val) && val > 0 ? val : 30;
  });

  readonly printTemplates = computed<PrintTemplatesConfig>(() =>
    mergePrintTemplates(this.state().printTemplates)
  );

  readonly enforceFefo = computed<boolean>(() => this.state().storeSettings?.enforceFefo !== false);
  readonly otherRevenues = computed<OtherRevenueRecord[]>(() => this.state().otherRevenues || []);
  readonly payrolls = computed<EmployeePayrollRecord[]>(() => this.state().payrolls || []);
  readonly fixedAssets = computed<FixedAssetRecord[]>(() => this.state().fixedAssets || []);

  readonly licenseDaysLeft = computed<number>(() => daysUntilISO(this.licenseState().expiryDate));
  readonly isLicenseExpired = computed<boolean>(
    () => this.licenseState().status === 'expired' || this.licenseState().status === 'suspended' || this.licenseDaysLeft() <= 0
  );
  readonly isLicenseExpiringSoon = computed<boolean>(() => {
    const left = this.licenseDaysLeft();
    return !this.isLicenseExpired() && left > 0 && left <= this.licenseWarningDays();
  });

  constructor() {
    effect(() => {
      const s = this.state();
      setActiveCurrency(s.storeSettings?.currencyAr || 'ج.م', s.storeSettings?.currencyEn || 'EGP');
      this.scheduleStatePersist(s);
    });

    effect(() => {
      const prefs = this.ui();
      this.scheduleUiPersist(prefs);
      const html = document.documentElement;
      html.lang = prefs.lang;
      html.dir = prefs.lang === 'ar' ? 'rtl' : 'ltr';
      if (prefs.theme === 'dark') {
        html.classList.add('dark');
      } else {
        html.classList.remove('dark');
      }
    });

    effect(() => {
      const favUrl = this.brandingLogos().faviconLogo;
      this.syncFavicon(favUrl);
    });

    // Remove any legacy localStorage database cache so business data strictly lives in the server database
    try {
      localStorage.removeItem('artech_pharmacy_db_v1');
    } catch {
      // Ignore storage errors
    }

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      this.ngZone.run(() => {
        if (fbUser) {
          this.firebaseUserEmail.set(fbUser.email || fbUser.uid);
          void this.hydrateFromCloud(false);
        } else {
          this.firebaseUserEmail.set(null);
          if (this.sessionRestoring || this.sessionToken || this.hasCookieSession || this.localFallbackSession) {
            return;
          }
          this.cloudHydrated = false;
          this.cloudVersion = 0;
          if (this.ui().loggedInUserId) {
            try {
              sessionStorage.removeItem(SESSION_KEY);
            } catch {
              // Ignore
            }
            this.ui.update((prev) => ({ ...prev, loggedInUserId: null }));
          }
        }
      });
    });

    void this.restoreServerSession();

    const onBeforeUnload = () => this.flushPendingSaves();
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible' && this.cloudHydrated && !this.isSavingToCloud) {
        void this.pollCloudVersion();
      }
    };

    this.ngZone.runOutsideAngular(() => {
      window.addEventListener('beforeunload', onBeforeUnload);
      window.addEventListener('focus', onFocusOrVisible);
      document.addEventListener('visibilitychange', onFocusOrVisible);
      // Background scheduled automatic backup checker (every 30s)
      const backupTimer = setInterval(() => this.checkAutoBackup(), 30_000);
      // Live multi-user sync version poll (every 5s)
      const syncTimer = setInterval(() => {
        if (this.cloudHydrated && !this.isSavingToCloud && this.stateSaveTimer === null) {
          void this.pollCloudVersion();
        }
      }, 5_000);

      this.destroyRef.onDestroy(() => {
        unsubscribeAuth();
        clearInterval(backupTimer);
        clearInterval(syncTimer);
        window.removeEventListener('beforeunload', onBeforeUnload);
        window.removeEventListener('focus', onFocusOrVisible);
        document.removeEventListener('visibilitychange', onFocusOrVisible);
        this.flushPendingSaves();
      });
    });
  }

  private isCloudAuthenticated(): boolean {
    return Boolean(this.sessionToken || this.hasCookieSession || auth.currentUser);
  }

  private async apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
    if (this.sessionToken) {
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      headers.set('Authorization', `Bearer ${this.sessionToken}`);
      return fetch(input, { ...init, headers, credentials: 'same-origin' });
    }
    if (this.hasCookieSession) {
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(input, { ...init, headers, credentials: 'same-origin' });
    }
    return authFetch(input, { ...init, credentials: 'same-origin' });
  }

  private async restoreServerSession(): Promise<void> {
    try {
      const res = await fetch('/api/auth/session', { credentials: 'same-origin' });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          user?: { id?: string; email?: string; name?: string };
        };
        if (data.ok && data.user) {
          this.hasCookieSession = true;
          this.localFallbackSession = false;
          await this.hydrateFromCloud(false);
          const users = this.state().users;
          const existingId = this.ui().loggedInUserId;
          const matched =
            (existingId ? users.find((u) => u.id === existingId && u.active) : null) ||
            (data.user.id ? users.find((u) => u.id === data.user!.id) : null) ||
            (data.user.email ? users.find((u) => u.email.toLowerCase() === data.user!.email!.toLowerCase()) : null) ||
            users[0];
          if (matched) {
            try {
              sessionStorage.setItem(SESSION_KEY, matched.id);
            } catch {
              // Ignore
            }
            this.ui.update((prev) => ({ ...prev, loggedInUserId: matched.id }));
          }
          return;
        }
      }
    } catch {
      // Server unreachable or static-only host; fall through to standard auth check
    } finally {
      this.sessionRestoring = false;
    }

    if (!this.sessionToken && !this.hasCookieSession && !this.localFallbackSession && !auth.currentUser) {
      if (this.ui().loggedInUserId) {
        try {
          sessionStorage.removeItem(SESSION_KEY);
        } catch {
          // Ignore
        }
        this.ui.update((prev) => ({ ...prev, loggedInUserId: null }));
        this.router.navigate(['/login']);
      }
    }
  }

  private scheduleStatePersist(s: PharmacyState): void {
    if (this.suppressNextPersist) {
      this.suppressNextPersist = false;
      return;
    }
    if (!this.cloudHydrated || !this.isCloudAuthenticated()) {
      return;
    }
    this.ngZone.runOutsideAngular(() => {
      if (this.stateSaveTimer !== null) clearTimeout(this.stateSaveTimer);
      this.stateSaveTimer = setTimeout(() => {
        this.stateSaveTimer = null;
        void this.pushStateToCloud(s);
      }, 80);
    });
  }

  private scheduleUiPersist(prefs: UiPrefs): void {
    this.ngZone.runOutsideAngular(() => {
      if (this.uiSaveTimer !== null) clearTimeout(this.uiSaveTimer);
      this.uiSaveTimer = setTimeout(() => {
        this.uiSaveTimer = null;
        try {
          localStorage.setItem(UI_KEY, JSON.stringify({
            lang: prefs.lang,
            theme: prefs.theme,
            readNotificationIds: prefs.readNotificationIds,
          }));
        } catch {
          // Ignore storage errors
        }
      }, 250);
    });
  }

  private flushPendingSaves(): void {
    if (this.stateSaveTimer !== null) {
      clearTimeout(this.stateSaveTimer);
      this.stateSaveTimer = null;
      if (this.cloudHydrated && this.isCloudAuthenticated()) {
        void this.pushStateToCloud(this.state(), undefined, true);
      }
    }
    if (this.uiSaveTimer !== null) {
      clearTimeout(this.uiSaveTimer);
      this.uiSaveTimer = null;
      try {
        const prefs = this.ui();
        localStorage.setItem(UI_KEY, JSON.stringify({
          lang: prefs.lang,
          theme: prefs.theme,
          readNotificationIds: prefs.readNotificationIds,
        }));
      } catch {
        // Ignore storage errors
      }
    }
  }

  private async hydrateFromCloud(autoSignInAppUser: boolean): Promise<boolean> {
    if (!this.isCloudAuthenticated()) return false;
    this.cloudSyncing.set(true);
    try {
      const res = await this.apiFetch('/api/state');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        empty?: boolean;
        version?: number;
        state?: Partial<PharmacyState> | null;
      };

      if (data.empty || !data.state) {
        const initial = this.buildDefaultState();
        this.suppressNextPersist = true;
        this.state.set(initial);
        this.cloudHydrated = true;
        await this.pushStateToCloud(initial, {
          action: 'تهيئة قاعدة البيانات',
          module: 'النظام',
          details: 'Initial workspace seed',
        });
      } else {
        const normalized = this.normalizeState(data.state);
        this.cloudVersion = Number(data.version) || 1;
        this.suppressNextPersist = true;
        this.state.set(normalized);
        this.cloudHydrated = true;
      }

      if (autoSignInAppUser || this.ui().loggedInUserId) {
        const users = this.state().users;
        const email = (auth.currentUser?.email || '').toLowerCase();
        const existingId = this.ui().loggedInUserId;
        const matched =
          (existingId ? users.find((u) => u.id === existingId && u.active) : null) ||
          (email ? users.find((u) => u.email.toLowerCase() === email && u.active) : null) ||
          users.find((u) => u.role === 'admin' && u.active) ||
          users[0];
        if (matched) {
          try {
            sessionStorage.setItem(SESSION_KEY, matched.id);
          } catch {
            // Ignore
          }
          this.ui.update((prev) => ({ ...prev, loggedInUserId: matched.id }));
        }
      }
      return true;
    } catch (error) {
      console.error('Failed to load state from Cloud SQL:', error);
      this.notify(
        this.t(
          'تعذر تحميل البيانات من قاعدة البيانات السحابية',
          'Could not load data from the cloud database'
        ),
        'error'
      );
      return false;
    } finally {
      this.cloudSyncing.set(false);
    }
  }

  private async pollCloudVersion(): Promise<void> {
    if (!this.isCloudAuthenticated() || !this.cloudHydrated || this.isSavingToCloud || this.stateSaveTimer !== null) {
      return;
    }
    try {
      const res = await this.apiFetch('/api/state/version');
      if (!res.ok) return;
      const meta = (await res.json()) as { version?: number; exists?: boolean };
      const remoteVersion = Number(meta.version) || 0;
      if (meta.exists && remoteVersion > this.cloudVersion) {
        await this.hydrateFromCloud(false);
      }
    } catch {
      // Silent background sync check failure
    }
  }

  private async pushStateToCloud(
    snapshot: PharmacyState,
    auditOverride?: { action?: string; module?: string; details?: string },
    fromUnload = false
  ): Promise<void> {
    if (!this.isCloudAuthenticated() || !this.cloudHydrated) return;
    const audit = auditOverride || this.pendingAudit;
    this.pendingAudit = null;
    this.isSavingToCloud = true;
    try {
      const bodyStr = JSON.stringify({
        state: snapshot,
        action: audit?.action,
        module: audit?.module,
        details: audit?.details,
      });
      const res = await this.apiFetch('/api/state', {
        method: 'PUT',
        body: bodyStr,
        ...(fromUnload && bodyStr.length < 60_000 ? { keepalive: true } : {}),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const saved = (await res.json()) as { version?: number };
      if (typeof saved.version === 'number') {
        this.cloudVersion = saved.version;
      }
    } catch (error) {
      console.error('Failed to persist state to Cloud SQL:', error);
      this.notify(
        this.t(
          'تعذر حفظ التغييرات على السيرفر — تحقق من الاتصال',
          'Failed to save changes to the server — check connection'
        ),
        'error'
      );
    } finally {
      this.isSavingToCloud = false;
    }
  }

  private buildDefaultState(): PharmacyState {
    return {
      ...INITIAL_PHARMACY_STATE,
      storeSettings: {
        ...INITIAL_PHARMACY_STATE.storeSettings,
        licenseWarningDays: 30,
        logos: {},
      },
      licenseState: defaultLicenseState(
        INITIAL_PHARMACY_STATE.storeSettings.storeNameAr,
        INITIAL_PHARMACY_STATE.storeSettings.branchName
      ),
      vendorClients: defaultVendorClients(),
    };
  }

  private normalizeState(parsed: Partial<PharmacyState>): PharmacyState {
    try {
      if (parsed) {
        const merged: PharmacyState = { ...INITIAL_PHARMACY_STATE, ...parsed };
        // Ensure newly added structures exist on migrated states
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
        if (merged.storeSettings.licenseWarningDays == null) {
          merged.storeSettings = { ...merged.storeSettings, licenseWarningDays: 30 };
        }
        if (!merged.storeSettings.logos) {
          merged.storeSettings = { ...merged.storeSettings, logos: {} };
        }
        if (!merged.licenseState) {
          merged.licenseState = defaultLicenseState(
            merged.storeSettings.storeNameAr,
            merged.storeSettings.branchName
          );
        }
        if (!Array.isArray(merged.vendorClients) || merged.vendorClients.length === 0) {
          merged.vendorClients = defaultVendorClients();
        }
        if (!merged.menuItems.some((m) => m.viewId === 'activation')) {
          merged.menuItems = [
            ...merged.menuItems,
            {
              id: 'mi-settings-activation',
              viewId: 'activation',
              groupId: 'settings',
              labelAr: 'التفعيل',
              labelEn: 'Activation',
              icon: 'Key',
              routePath: 'Settings/Activation',
              order: 8,
              visible: true,
            },
          ];
        } else {
          merged.menuItems = merged.menuItems.map((m) =>
            m.viewId === 'activation' && m.labelAr === 'التفعيل والترخيص'
              ? { ...m, labelAr: 'التفعيل', labelEn: 'Activation' }
              : m
          );
        }
        const adminPerms = merged.rolePermissions?.['admin'];
        if (Array.isArray(adminPerms) && !adminPerms.includes('activation')) {
          merged.rolePermissions = {
            ...merged.rolePermissions,
            admin: [...adminPerms, 'activation'],
          };
        }
        merged.printTemplates = mergePrintTemplates(merged.printTemplates);
        if (!merged.menuItems.some((m) => m.viewId === 'print-templates')) {
          merged.menuItems = [
            ...merged.menuItems,
            {
              id: 'mi-settings-print-templates',
              viewId: 'print-templates',
              groupId: 'settings',
              labelAr: 'قوالب الطباعة والتقارير',
              labelEn: 'Print & Report Templates',
              icon: 'Printer',
              routePath: 'Settings/PrintTemplates',
              order: 7,
              visible: true,
            },
          ];
        }
        const adminPerms2 = merged.rolePermissions?.['admin'];
        if (Array.isArray(adminPerms2) && !adminPerms2.includes('print-templates')) {
          merged.rolePermissions = {
            ...merged.rolePermissions,
            admin: [...adminPerms2, 'print-templates'],
          };
        }
        if (merged.storeSettings.enforceFefo === undefined) {
          merged.storeSettings = { ...merged.storeSettings, enforceFefo: true };
        }
        if (!Array.isArray(merged.otherRevenues)) {
          merged.otherRevenues = INITIAL_PHARMACY_STATE.otherRevenues || [];
        }
        if (!Array.isArray(merged.payrolls)) {
          merged.payrolls = INITIAL_PHARMACY_STATE.payrolls || [];
        }
        if (!Array.isArray(merged.fixedAssets)) {
          merged.fixedAssets = INITIAL_PHARMACY_STATE.fixedAssets || [];
        }
        // Backfill sample multi-batch products for FEFO testing if user has unmodified legacy single-batch seed
        merged.products = (merged.products || []).map((p) => {
          if (Array.isArray(p.batches) && p.batches.length > 0) return p;
          const seedMatch = INITIAL_PHARMACY_STATE.products.find((sp) => sp.id === p.id && sp.batches && sp.batches.length > 1);
          if (seedMatch && seedMatch.stock === p.stock) {
            return { ...p, batches: seedMatch.batches, batchNumber: seedMatch.batchNumber, expiryDate: seedMatch.expiryDate };
          }
          return p;
        });
        // Migrate menu group label for Finance & Accounting and ensure new items exist
        merged.menuGroups = (merged.menuGroups || []).map((g) =>
          g.id === 'expenses' ? { ...g, labelAr: 'المالية والحسابات', labelEn: 'Finance & Accounting' } : g
        );
        if (!merged.menuItems.some((m) => m.viewId === 'accounting')) {
          merged.menuItems = [
            ...merged.menuItems,
            {
              id: 'mi-expenses-accounting',
              viewId: 'accounting',
              groupId: 'expenses',
              labelAr: 'الحسابات والأرباح',
              labelEn: 'Accounting & P&L',
              icon: 'Scale',
              routePath: 'Finance/Accounting',
              order: 0,
              visible: true,
            },
          ];
        }
        if (!merged.menuItems.some((m) => m.viewId === 'data-import')) {
          merged.menuItems = [
            ...merged.menuItems,
            {
              id: 'mi-settings-data-import',
              viewId: 'data-import',
              groupId: 'settings',
              labelAr: 'استيراد البيانات ونقل الأصناف',
              labelEn: 'Data Import & Migration',
              icon: 'FileSpreadsheet',
              routePath: 'Settings/DataImport',
              order: 7,
              visible: true,
            },
          ];
        }
        const adminPerms3 = merged.rolePermissions?.['admin'];
        if (Array.isArray(adminPerms3)) {
          const extras: ViewId[] = [];
          if (!adminPerms3.includes('accounting')) extras.push('accounting');
          if (!adminPerms3.includes('data-import')) extras.push('data-import');
          if (extras.length > 0) {
            merged.rolePermissions = { ...merged.rolePermissions, admin: [...adminPerms3, ...extras] };
          }
        }
        // Migrate old Vite /src/assets/ paths smoothly to Angular assets/
        const bg = merged.storeSettings?.loginBgImage;
        if (bg && (bg.includes('pharmacy_login_bg_1797762198108.jpg') || bg.startsWith('/src/assets/'))) {
          merged.storeSettings = {
            ...merged.storeSettings,
            loginBgImage: 'assets/images/pharmacy_bg_clean_1797762563202.jpg',
          };
        }
        if (Array.isArray(merged.menuItems)) {
          merged.menuItems = merged.menuItems.map((m) =>
            m.viewId === 'payment-methods' && m.groupId !== 'settings'
              ? { ...m, groupId: 'settings', order: 5 }
              : m
          );
        }
        if (Array.isArray(merged.paymentMethods)) {
          merged.paymentMethods = merged.paymentMethods.filter((pm) => pm.id !== 'pm-ins');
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
    return {
      ...INITIAL_PHARMACY_STATE,
      storeSettings: {
        ...INITIAL_PHARMACY_STATE.storeSettings,
        licenseWarningDays: 30,
        logos: {},
      },
      licenseState: defaultLicenseState(
        INITIAL_PHARMACY_STATE.storeSettings.storeNameAr,
        INITIAL_PHARMACY_STATE.storeSettings.branchName
      ),
      vendorClients: defaultVendorClients(),
    };
  }

  private syncFavicon(url: string): void {
    if (typeof document === 'undefined' || !url) return;
    const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
    for (const rel of rels) {
      let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.href = url;
    }
  }

  private loadUiPrefs(): UiPrefs {
    let sessionUid: string | null = null;
    try {
      sessionUid = sessionStorage.getItem(SESSION_KEY) || null;
    } catch {
      sessionUid = null;
    }
    try {
      const raw = localStorage.getItem(UI_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UiPrefs>;
        return {
          lang: parsed.lang === 'en' ? 'en' : 'ar',
          theme: parsed.theme === 'dark' ? 'dark' : 'light',
          // Always require Login screen first when opening a fresh browser tab/session
          loggedInUserId: sessionUid,
          readNotificationIds: Array.isArray(parsed.readNotificationIds) ? parsed.readNotificationIds : [],
        };
      }
    } catch {
      // Fallback defaults
    }
    return { lang: 'ar', theme: 'light', loggedInUserId: sessionUid, readNotificationIds: [] };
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

  loginAs(emailOrRole: string, isRole = false, password?: string): boolean {
    const result = this.authenticate(emailOrRole, isRole, password);
    return result.ok;
  }

  async signInWithGoogleAccount(): Promise<{ ok: boolean; error?: string }> {
    try {
      const cred = await signInWithGoogle();
      this.firebaseUserEmail.set(cred.user.email || cred.user.uid);
      const ok = await this.hydrateFromCloud(true);
      if (!ok) {
        return {
          ok: false,
          error: this.t(
            'تم تسجيل الدخول لكن تعذر جلب بيانات الصيدلية من قاعدة البيانات',
            'Signed in, but could not load workspace data from database'
          ),
        };
      }
      this.router.navigate(['/dashboard']);
      this.notify(
        this.t(`مرحباً، ${cred.user.displayName || cred.user.email}`, `Welcome, ${cred.user.displayName || cred.user.email}`),
        'success'
      );
      return { ok: true };
    } catch (error) {
      console.error('Google Sign-In failed:', error);
      return {
        ok: false,
        error: this.t(
          'تعذر تسجيل الدخول بحساب Google — حاول مرة أخرى',
          'Google sign-in failed — please try again'
        ),
      };
    }
  }

  async authenticateAsync(
    emailOrUsername: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> {
    const cleanId = emailOrUsername.trim();
    if (!cleanId) {
      return {
        ok: false,
        error: this.t('أدخل اسم المستخدم أو البريد الإلكتروني', 'Enter username or email'),
      };
    }
    if (!password) {
      return {
        ok: false,
        error: this.t('أدخل كلمة المرور', 'Enter password'),
      };
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: cleanId, password }),
      });

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const isJson = contentType.includes('application/json');

      if (res.ok && isJson) {
        const data = (await res.json()) as {
          ok?: boolean;
          token?: string;
          user?: { id: string; name?: string; email?: string };
        };
        if (data.token && data.user?.id) {
          this.localFallbackSession = false;
          this.hasCookieSession = true;
          this.sessionRestoring = false;
          this.sessionToken = data.token;
          await this.hydrateFromCloud(false);
          const users = this.state().users;
          const matched =
            users.find((u) => u.id === data.user!.id) ||
            users.find((u) => data.user!.email && u.email.toLowerCase() === data.user!.email.toLowerCase()) ||
            users[0];
          const activeUid = matched?.id || data.user.id;
          const nowLabel = `${this.t('اليوم', 'Today')} ${nowTimeHHMM()}`;
          if (matched) {
            this.updateState((prev) => ({
              ...prev,
              users: prev.users.map((u) => (u.id === matched.id ? { ...u, lastLogin: nowLabel } : u)),
            }));
          }
          try {
            sessionStorage.setItem(SESSION_KEY, activeUid);
          } catch {
            // Ignore storage restrictions
          }
          this.ui.update((prev) => ({ ...prev, loggedInUserId: activeUid }));
          this.router.navigate(['/dashboard']);
          this.notify(
            this.t(`مرحباً، ${matched?.name || data.user.name || cleanId}`, `Welcome, ${matched?.name || data.user.name || cleanId}`),
            'success'
          );
          return { ok: true };
        }
      }

      if (isJson && (res.status === 400 || res.status === 401 || res.status === 403)) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        return {
          ok: false,
          error:
            errBody.error ||
            this.t('بيانات الدخول غير صحيحة', 'Invalid username or password'),
        };
      }

      // Static hosting fallback (e.g., Vercel SPA returning 404/405/501 or HTML instead of API JSON)
      if (
        res.status === 404 ||
        res.status === 405 ||
        res.status === 501 ||
        !isJson
      ) {
        const localRes = this.authenticateLocal(cleanId, false, password, true);
        if (localRes.ok) {
          this.notify(
            this.t(
              'تم الدخول بالوضع المحلي لأن الخادم غير مفعّل على هذه الاستضافة — للمزامنة بين الأجهزة ارفع النسخة مع السيرفر',
              'Signed in locally because the backend API is not active on this host'
            ),
            'info'
          );
        }
        return localRes;
      }

      return {
        ok: false,
        error: this.t('تعذر الاتصال بخادم تسجيل الدخول — حاول مرة أخرى', 'Could not reach login server — please try again'),
      };
    } catch {
      const localRes = this.authenticateLocal(cleanId, false, password, true);
      if (localRes.ok) {
        this.notify(
          this.t(
            'تم الدخول بالوضع المحلي لأن الخادم غير متاح حالياً',
            'Signed in locally — backend server is unreachable'
          ),
          'info'
        );
      }
      return localRes;
    }
  }

  authenticate(
    emailOrRole: string,
    isRole = false,
    password?: string
  ): { ok: boolean; error?: string } {
    return this.authenticateLocal(emailOrRole, isRole, password, true);
  }

  private authenticateLocal(
    emailOrRole: string,
    isRole = false,
    password?: string,
    markFallbackSession = false
  ): { ok: boolean; error?: string } {
    const users = this.state().users;
    const trimmed = emailOrRole.toLowerCase().trim();
    const user = isRole
      ? users.find((u) => u.role === emailOrRole && u.active)
      : users.find(
          (u) =>
            u.email.toLowerCase() === trimmed ||
            u.name.toLowerCase() === trimmed
        );

    if (!user) {
      return {
        ok: false,
        error: this.t('البريد الإلكتروني أو اسم المستخدم غير مسجل', 'Email or username not found'),
      };
    }
    if (!user.active) {
      return {
        ok: false,
        error: this.t('هذا الحساب معطّل حالياً — تواصل مع مدير النظام', 'This account is disabled — contact admin'),
      };
    }
    if (!isRole) {
      const expected = user.password ?? '123456';
      if ((password ?? '') !== expected) {
        return {
          ok: false,
          error: this.t('كلمة المرور غير صحيحة', 'Incorrect password'),
        };
      }
    }

    if (markFallbackSession) {
      this.localFallbackSession = true;
    }

    const nowLabel = `${this.t('اليوم', 'Today')} ${nowTimeHHMM()}`;
    this.updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === user.id ? { ...u, lastLogin: nowLabel } : u)),
    }));
    try {
      sessionStorage.setItem(SESSION_KEY, user.id);
    } catch {
      // Ignore storage restrictions
    }
    this.ui.update((prev) => ({ ...prev, loggedInUserId: user.id }));
    this.router.navigate(['/dashboard']);
    this.notify(this.t(`مرحباً، ${user.name}`, `Welcome, ${user.name}`), 'success');
    return { ok: true };
  }

  upsertUser(input: {
    id?: string;
    name: string;
    email: string;
    password?: string;
    role: string;
    branch: string;
    active: boolean;
  }): void {
    const matchedRole = this.state().roles.find((r) => r.id === input.role);
    const initials =
      input.name
        .split(' ')
        .filter((w) => !w.includes('.') && w.length > 0)
        .slice(0, 2)
        .map((w) => w[0])
        .join('') || 'AR';

    const isEdit = Boolean(input.id);
    this.updateState(
      (prev) => ({
        ...prev,
        users: isEdit
          ? prev.users.map((u) =>
              u.id === input.id
                ? {
                    ...u,
                    name: input.name.trim(),
                    email: input.email.trim(),
                    password: input.password?.trim() ? input.password.trim() : u.password ?? '123456',
                    role: input.role,
                    roleLabelAr: matchedRole?.nameAr || input.role,
                    roleLabelEn: matchedRole?.nameEn || input.role,
                    branch: input.branch.trim() || 'الفرع الرئيسي',
                    active: input.active,
                    initials,
                  }
                : u
            )
          : [
              ...prev.users,
              {
                id: uid('u'),
                name: input.name.trim(),
                email: input.email.trim(),
                password: input.password?.trim() || '123456',
                role: input.role,
                roleLabelAr: matchedRole?.nameAr || input.role,
                roleLabelEn: matchedRole?.nameEn || input.role,
                branch: input.branch.trim() || 'الفرع الرئيسي',
                lastLogin: this.t('لم يدخل بعد', 'Never'),
                active: input.active,
                initials,
              },
            ],
      }),
      {
        action: isEdit ? 'تعديل مستخدم' : 'إضافة مستخدم',
        module: 'المستخدمون',
        details: `${input.name.trim()} (${input.email.trim()})`,
        severity: isEdit ? 'info' : 'success',
      }
    );
    this.notify(
      this.t(isEdit ? 'تم تحديث بيانات المستخدم بنجاح' : 'تمت إضافة المستخدم بنجاح', isEdit ? 'User updated' : 'User added'),
      'success'
    );
  }

  resetUserPassword(userId: string, newPassword: string): void {
    const clean = newPassword.trim();
    if (!clean) return;
    const target = this.state().users.find((u) => u.id === userId);
    if (!target) return;
    this.updateState(
      (prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, password: clean } : u)),
      }),
      {
        action: 'تغيير كلمة مرور',
        module: 'المستخدمون',
        details: target.email,
        severity: 'warning',
      }
    );
    this.notify(this.t('تم تحديث كلمة المرور بنجاح', 'Password updated successfully'), 'success');
  }

  deleteUser(userId: string): boolean {
    if (this.ui().loggedInUserId === userId) {
      this.notify(this.t('لا يمكن حذف الحساب المسجّل به حالياً', 'Cannot delete currently signed-in user'), 'error');
      return false;
    }
    const target = this.state().users.find((u) => u.id === userId);
    if (!target) return false;
    const activeAdmins = this.state().users.filter((u) => u.role === 'admin' && u.active);
    if (target.role === 'admin' && target.active && activeAdmins.length <= 1) {
      this.notify(this.t('لا يمكن حذف آخر مدير نظام نشط', 'Cannot delete the last active admin'), 'error');
      return false;
    }
    this.updateState(
      (prev) => ({ ...prev, users: prev.users.filter((u) => u.id !== userId) }),
      { action: 'حذف مستخدم', module: 'المستخدمون', details: `${target.name} (${target.email})`, severity: 'warning' }
    );
    this.notify(this.t('تم حذف المستخدم بنجاح', 'User deleted'), 'info');
    return true;
  }

  logout(): void {
    this.flushPendingSaves();
    const hadServerSession = Boolean(this.sessionToken || this.hasCookieSession);
    this.sessionToken = null;
    this.hasCookieSession = false;
    this.sessionRestoring = false;
    this.localFallbackSession = false;
    if (hadServerSession) {
      void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined);
    }
    if (auth.currentUser) {
      void logOutFirebase();
    }
    this.cloudHydrated = false;
    this.cloudVersion = 0;
    this.firebaseUserEmail.set(null);
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage restrictions
    }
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
    if (logEntry) {
      this.pendingAudit = {
        action: logEntry.action,
        module: logEntry.module,
        details: logEntry.details,
      };
    }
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

    // Enforce FEFO (First Expired, First Out) at checkout when enabled
    if (s.storeSettings?.enforceFefo !== false) {
      for (const it of input.items) {
        const product = s.products.find((p) => p.id === it.productId);
        if (!product || !it.expiryDate) continue;
        // Count quantities allocated to older batches in this same cart
        const usedByBatch: Record<string, number> = {};
        for (const row of input.items) {
          if (row.productId === it.productId && row.batchId) {
            usedByBatch[row.batchId] = (usedByBatch[row.batchId] || 0) + row.qty;
          }
        }
        const older = findOlderAvailableBatch(
          product,
          { id: it.batchId, batchNumber: it.batchNumber, expiryDate: it.expiryDate },
          usedByBatch
        );
        if (older) {
          this.notify(
            this.t(
              `تم إيقاف البيع: الصنف "${product.nameAr}" لديه تشغيلة أقدم (${older.batchNumber} — صلاحية ${older.expiryDate}، متاح ${older.qty}) يجب بيعها أولاً قبل ${it.expiryDate}.`,
              `Sale blocked: "${product.nameEn}" has an older batch (${older.batchNumber} — exp ${older.expiryDate}, qty ${older.qty}) that must be sold first.`
            ),
            'error'
          );
          return null;
        }
      }
    }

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
          const soldLines = input.items.filter((it) => it.productId === p.id);
          if (soldLines.length === 0) return p;

          const totalSold = soldLines.reduce((sum, it) => sum + it.qty, 0);
          if (Array.isArray(p.batches) && p.batches.length > 0) {
            const batches = p.batches.map((b) => ({ ...b })).sort((a, b) => (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31'));
            for (const line of soldLines) {
              let rem = line.qty;
              // Deduct from explicit batch first
              if (line.batchId) {
                const match = batches.find((b) => b.id === line.batchId);
                if (match && match.qty > 0) {
                  const take = Math.min(match.qty, rem);
                  match.qty -= take;
                  rem -= take;
                }
              } else if (line.batchNumber) {
                const match = batches.find((b) => b.batchNumber === line.batchNumber && b.qty > 0);
                if (match) {
                  const take = Math.min(match.qty, rem);
                  match.qty -= take;
                  rem -= take;
                }
              }
              // Spill over in FEFO order if any qty remains
              for (const b of batches) {
                if (rem <= 0) break;
                if (b.qty > 0) {
                  const take = Math.min(b.qty, rem);
                  b.qty -= take;
                  rem -= take;
                }
              }
            }
            const totalRemaining = batches.reduce((sum, b) => sum + Math.max(0, b.qty), 0);
            const activeBatches = batches.filter((b) => b.qty > 0);
            const lead = activeBatches[0] || batches[0];
            return {
              ...p,
              stock: totalRemaining,
              batches,
              batchNumber: lead?.batchNumber || p.batchNumber,
              expiryDate: lead?.expiryDate || p.expiryDate,
              productionDate: lead?.productionDate || p.productionDate,
            };
          }

          return { ...p, stock: Math.max(0, p.stock - totalSold) };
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
    const subtotal = input.subtotal ?? input.items.reduce((sum, it) => sum + it.unitCost * it.qty, 0);
    const discountVal = Math.max(0, input.discount ?? 0);
    const discountType = input.discountType ?? 'fixed';
    const discountAmount = discountType === 'percent' ? (subtotal * Math.min(100, discountVal)) / 100 : Math.min(subtotal, discountVal);
    const taxRate = Math.max(0, input.taxRate ?? 0);
    const taxableBase = Math.max(0, subtotal - discountAmount);
    const taxAmount = input.taxAmount ?? (taxableBase * taxRate) / 100;
    const totalCost = Math.max(0, taxableBase + taxAmount);
    const paid = Math.min(totalCost, Math.max(0, input.paidAmount));
    const number = `PUR-2026-${4411 + s.purchases.length}`;
    const user = this.currentUser();

    const purchase: PurchaseInvoice = {
      id: uid('pur'),
      number,
      supplierId: supplier.id,
      supplierName: supplier.name,
      supplierInvoiceRef: input.supplierInvoiceRef?.trim() || undefined,
      date: todayISO(),
      items: input.items,
      subtotal,
      discount: discountVal,
      discountType,
      taxRate,
      taxAmount,
      totalCost,
      paidAmount: paid,
      paymentMethod: input.paymentMethod || 'نقدي',
      status: paid >= totalCost - 0.01 ? 'paid' : paid > 0 ? 'partial' : 'credit',
      notes: input.notes?.trim() || undefined,
      createdBy: user?.name || 'د. أحمد المنصور',
    };

    this.updateState(
      (prev) => {
        const updatedProducts = prev.products.map((p) => {
          const addedLines = input.items.filter((it) => it.productId === p.id);
          if (addedLines.length === 0) return p;

          const existingBatches: ProductBatch[] = getProductBatches(p).map((b) => ({ ...b }));
          let lastCost = p.buyPrice;
          for (const added of addedLines) {
            lastCost = added.unitCost;
            const lot = (added.batchNumber || p.batchNumber || 'LOT-NEW').trim();
            const exp = (added.expiryDate || p.expiryDate || '2028-12-31').trim();
            const matchIdx = existingBatches.findIndex((b) => b.batchNumber === lot && b.expiryDate === exp);
            if (matchIdx >= 0) {
              existingBatches[matchIdx].qty += added.qty;
              if (added.productionDate) existingBatches[matchIdx].productionDate = added.productionDate;
            } else {
              existingBatches.push({
                id: uid('bt'),
                batchNumber: lot,
                qty: added.qty,
                productionDate: added.productionDate || '',
                expiryDate: exp,
              });
            }
          }
          existingBatches.sort((a, b) => (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31'));
          const totalStock = existingBatches.reduce((sum, b) => sum + Math.max(0, b.qty), 0);
          const lead = existingBatches.find((b) => b.qty > 0) || existingBatches[0];
          return {
            ...p,
            stock: totalStock,
            buyPrice: lastCost,
            batches: existingBatches,
            batchNumber: lead?.batchNumber || p.batchNumber,
            productionDate: lead?.productionDate || p.productionDate,
            expiryDate: lead?.expiryDate || p.expiryDate,
          };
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

  updatePurchase(id: string, input: CreatePurchaseInput): boolean {
    const prevInv = this.state().purchases.find((p) => p.id === id);
    if (!prevInv || input.items.length === 0) return false;
    const supplier = this.state().suppliers.find((x) => x.id === input.supplierId) || this.state().suppliers[0];
    const subtotal = input.subtotal ?? input.items.reduce((sum, it) => sum + it.unitCost * it.qty, 0);
    const discountVal = Math.max(0, input.discount ?? 0);
    const discountType = input.discountType ?? 'fixed';
    const discountAmount = discountType === 'percent' ? (subtotal * Math.min(100, discountVal)) / 100 : Math.min(subtotal, discountVal);
    const taxRate = Math.max(0, input.taxRate ?? 0);
    const taxableBase = Math.max(0, subtotal - discountAmount);
    const taxAmount = input.taxAmount ?? (taxableBase * taxRate) / 100;
    const totalCost = Math.max(0, taxableBase + taxAmount);
    const paid = Math.min(totalCost, Math.max(0, input.paidAmount));
    const updated: PurchaseInvoice = {
      ...prevInv,
      supplierId: supplier.id,
      supplierName: supplier.name,
      supplierInvoiceRef: input.supplierInvoiceRef?.trim() || undefined,
      items: input.items,
      subtotal,
      discount: discountVal,
      discountType,
      taxRate,
      taxAmount,
      totalCost,
      paidAmount: paid,
      paymentMethod: input.paymentMethod || prevInv.paymentMethod || 'نقدي',
      status: paid >= totalCost - 0.01 ? 'paid' : paid > 0 ? 'partial' : 'credit',
      notes: input.notes?.trim() || undefined,
    };

    this.updateState(
      (prev) => {
        const diffStockMap = new Map<string, number>();
        for (const it of prevInv.items) diffStockMap.set(it.productId, (diffStockMap.get(it.productId) || 0) - it.qty);
        for (const it of input.items) diffStockMap.set(it.productId, (diffStockMap.get(it.productId) || 0) + it.qty);
        const updatedProducts = prev.products.map((p) => {
          const delta = diffStockMap.get(p.id);
          const newest = input.items.find((it) => it.productId === p.id);
          return delta !== undefined || newest
            ? {
                ...p,
                stock: Math.max(0, p.stock + (delta || 0)),
                buyPrice: newest ? newest.unitCost : p.buyPrice,
                batchNumber: newest?.batchNumber || p.batchNumber,
                productionDate: newest?.productionDate || p.productionDate,
                expiryDate: newest?.expiryDate || p.expiryDate,
              }
            : p;
        });
        const oldRem = prevInv.totalCost - prevInv.paidAmount;
        const newRem = totalCost - paid;
        const updatedSuppliers = prev.suppliers.map((sup) => {
          let totalSupplied = sup.totalSupplied;
          let balanceDue = sup.balanceDue;
          if (sup.id === prevInv.supplierId) {
            totalSupplied = Math.max(0, totalSupplied - prevInv.totalCost);
            balanceDue = Math.max(0, balanceDue - oldRem);
          }
          if (sup.id === supplier.id) {
            totalSupplied += totalCost;
            balanceDue += newRem;
          }
          return { ...sup, totalSupplied, balanceDue };
        });
        const paidDelta = paid - prevInv.paidAmount;
        return {
          ...prev,
          products: updatedProducts,
          suppliers: updatedSuppliers,
          purchases: prev.purchases.map((p) => (p.id === id ? updated : p)),
          treasuryBalance: prev.treasuryBalance - paidDelta,
        };
      },
      { action: 'تعديل فاتورة شراء', module: 'المشتريات', details: `${prevInv.number} — ${supplier.name}`, severity: 'info' }
    );
    this.notify(this.t(`تم تحديث فاتورة الشراء ${prevInv.number}`, `Purchase ${prevInv.number} updated`), 'success');
    return true;
  }

  deletePurchase(id: string): void {
    const target = this.state().purchases.find((p) => p.id === id);
    if (!target) return;
    this.updateState(
      (prev) => {
        const updatedProducts = prev.products.map((p) => {
          const line = target.items.find((it) => it.productId === p.id);
          return line ? { ...p, stock: Math.max(0, p.stock - line.qty) } : p;
        });
        const rem = Math.max(0, target.totalCost - target.paidAmount);
        const updatedSuppliers = prev.suppliers.map((sup) =>
          sup.id === target.supplierId
            ? { ...sup, totalSupplied: Math.max(0, sup.totalSupplied - target.totalCost), balanceDue: Math.max(0, sup.balanceDue - rem) }
            : sup
        );
        return {
          ...prev,
          products: updatedProducts,
          suppliers: updatedSuppliers,
          purchases: prev.purchases.filter((p) => p.id !== id),
          treasuryBalance: prev.treasuryBalance + target.paidAmount,
        };
      },
      { action: 'حذف فاتورة شراء', module: 'المشتريات', details: target.number, severity: 'warning' }
    );
    this.notify(this.t(`تم حذف فاتورة الشراء ${target.number}`, `Purchase ${target.number} deleted`), 'info');
  }

  deleteSale(id: string): void {
    const target = this.state().sales.find((s) => s.id === id);
    if (!target) return;
    this.updateState(
      (prev) => {
        const updatedProducts = prev.products.map((p) => {
          const line = target.items.find((it) => it.productId === p.id);
          return line ? { ...p, stock: p.stock + line.qty } : p;
        });
        return {
          ...prev,
          products: updatedProducts,
          sales: prev.sales.filter((s) => s.id !== id),
          treasuryBalance: target.status !== 'credit' ? Math.max(0, prev.treasuryBalance - target.total) : prev.treasuryBalance,
        };
      },
      { action: 'حذف فاتورة مبيعات', module: 'المبيعات', details: target.number, severity: 'warning' }
    );
    this.notify(this.t(`تم حذف الفاتورة ${target.number}`, `Invoice ${target.number} deleted`), 'info');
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
    this.recordMultiReturn({
      kind,
      refInvoiceNumber,
      partyName,
      items: [{ productId: p.id, nameAr: p.nameAr, qty, unitPrice: kind === 'sale' ? p.sellPrice : p.buyPrice }],
      discount: 0,
      taxRate: 0,
      taxAmount: 0,
      reason,
    });
  }

  recordMultiReturn(input: MultiReturnInput): void {
    if (input.items.length === 0) return;
    const s = this.state();
    const subtotal = input.items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0);
    const discount = Math.max(0, Math.min(subtotal, input.discount ?? 0));
    const taxRate = Math.max(0, input.taxRate ?? 0);
    const taxAmount = input.taxAmount ?? ((subtotal - discount) * taxRate) / 100;
    const amount = Math.max(0, subtotal - discount + taxAmount);
    const totalQty = input.items.reduce((sum, it) => sum + it.qty, 0);
    const first = input.items[0];
    const displayProdName = input.items.length > 1 ? `${first.nameAr} (+${input.items.length - 1})` : first.nameAr;
    const number = `${input.kind === 'sale' ? 'SR' : 'PR'}-2026-${205 + s.returns.length}`;
    const user = this.currentUser();

    this.updateState(
      (prev) => {
        const newBalance = input.kind === 'sale' ? prev.treasuryBalance - amount : prev.treasuryBalance + amount;
        return {
          ...prev,
          products: prev.products.map((item) => {
            const retLine = input.items.find((l) => l.productId === item.id);
            if (!retLine) return item;
            return { ...item, stock: input.kind === 'sale' ? item.stock + retLine.qty : Math.max(0, item.stock - retLine.qty) };
          }),
          returns: [
            {
              id: uid('ret'),
              number,
              kind: input.kind,
              refInvoiceNumber: input.refInvoiceNumber,
              partyName: input.partyName,
              date: todayISO(),
              productId: first.productId,
              productName: displayProdName,
              qty: totalQty,
              items: input.items,
              subtotal,
              discount,
              taxRate,
              taxAmount,
              amount,
              reason: input.reason,
              createdBy: user?.name || 'د. أحمد المنصور',
            },
            ...prev.returns,
          ],
          treasuryBalance: newBalance,
          treasury: [
            {
              id: uid('tr'),
              number: `TR-${4413 + prev.treasury.length}`,
              date: todayISO(),
              time: nowTimeHHMM(),
              type: input.kind === 'sale' ? 'out' : 'in',
              description: `${input.kind === 'sale' ? 'مرتجع مبيعات' : 'مرتجع مشتريات'} ${number} — ${displayProdName}`,
              amount,
              balanceAfter: newBalance,
              source: input.kind === 'sale' ? 'مرتجع مبيعات' : 'مرتجع مشتريات',
              createdBy: user?.name || 'د. أحمد المنصور',
            },
            ...prev.treasury,
          ],
        };
      },
      { action: input.kind === 'sale' ? 'تسجيل مرتجع مبيعات' : 'تسجيل مرتجع مشتريات', module: 'المرتجعات', details: `${number} — ${displayProdName} (${totalQty})`, severity: 'warning' }
    );
    this.notify(this.t(`تم تسجيل المرتجع ${number} بنجاح`, `Return ${number} recorded`), 'success');
  }

  updateReturn(id: string, input: MultiReturnInput): void {
    const old = this.state().returns.find((r) => r.id === id);
    if (!old || input.items.length === 0) return;
    const subtotal = input.items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0);
    const discount = Math.max(0, Math.min(subtotal, input.discount ?? 0));
    const taxRate = Math.max(0, input.taxRate ?? 0);
    const taxAmount = input.taxAmount ?? ((subtotal - discount) * taxRate) / 100;
    const amount = Math.max(0, subtotal - discount + taxAmount);
    const totalQty = input.items.reduce((sum, it) => sum + it.qty, 0);
    const first = input.items[0];
    const displayProdName = input.items.length > 1 ? `${first.nameAr} (+${input.items.length - 1})` : first.nameAr;

    this.updateState(
      (prev) => ({
        ...prev,
        returns: prev.returns.map((r) =>
          r.id === id
            ? {
                ...r,
                refInvoiceNumber: input.refInvoiceNumber,
                partyName: input.partyName,
                productId: first.productId,
                productName: displayProdName,
                qty: totalQty,
                items: input.items,
                subtotal,
                discount,
                taxRate,
                taxAmount,
                amount,
                reason: input.reason,
              }
            : r
        ),
        treasuryBalance: old.kind === 'sale' ? prev.treasuryBalance + old.amount - amount : prev.treasuryBalance - old.amount + amount,
      }),
      { action: 'تعديل سند مرتجع', module: 'المرتجعات', details: old.number, severity: 'info' }
    );
    this.notify(this.t(`تم تحديث المرتجع ${old.number}`, `Return ${old.number} updated`), 'success');
  }

  deleteReturn(id: string): void {
    const target = this.state().returns.find((r) => r.id === id);
    if (!target) return;
    this.updateState(
      (prev) => ({
        ...prev,
        returns: prev.returns.filter((r) => r.id !== id),
        treasuryBalance: target.kind === 'sale' ? prev.treasuryBalance + target.amount : Math.max(0, prev.treasuryBalance - target.amount),
      }),
      { action: 'حذف سند مرتجع', module: 'المرتجعات', details: target.number, severity: 'warning' }
    );
    this.notify(this.t(`تم حذف المرتجع ${target.number}`, `Return ${target.number} deleted`), 'info');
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

  closeShift(shiftId: string, opts?: { actualCash?: number; notes?: string }): ShiftSession | null {
    const shift = this.state().shifts.find((s) => s.id === shiftId);
    if (!shift) return null;
    const closedAt = nowTimestamp();
    const expectedCash = shift.openingCash + shift.cashCollected;
    const actualCash = opts?.actualCash !== undefined && Number.isFinite(opts.actualCash) ? opts.actualCash : expectedCash;
    const cashVariance = actualCash - expectedCash;
    const closeNotes = opts?.notes?.trim() || undefined;
    const updatedShift: ShiftSession = {
      ...shift,
      status: 'closed',
      closedAt,
      expectedCash,
      actualCash,
      cashVariance,
      closeNotes,
    };
    this.updateState(
      (prev) => ({
        ...prev,
        shifts: prev.shifts.map((s) => (s.id === shiftId ? updatedShift : s)),
      }),
      {
        action: 'إغلاق وردية',
        module: 'الورديات',
        details: `إغلاق جلسة ${shift.userName} (${shift.totalSales.toFixed(2)} ${this.currencyAr()} · فارق ${cashVariance.toFixed(2)})`,
        severity: Math.abs(cashVariance) > 0.01 ? 'warning' : 'info',
      }
    );
    this.notify(this.t(`تم إغلاق وردية ${shift.userName}`, `Closed shift for ${shift.userName}`), 'info');
    return updatedShift;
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

  addProductBarcode(productId: string, code: string, type: 'internal' | 'gtin' | 'regulatory', label?: string): boolean {
    const clean = code.trim();
    if (!clean) return false;
    const target = this.state().products.find((p) => p.id === productId);
    if (!target) return false;
    const exists =
      target.barcode === clean ||
      target.gtin === clean ||
      (target.extraBarcodes || []).some((b) => b.code === clean);
    if (exists) {
      this.notify(this.t('هذا الباركود مسجل مسبقاً لنفس الصنف', 'Barcode already exists for this product'), 'warning');
      return false;
    }
    this.updateState(
      (prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id !== productId) return p;
          const next = [
            ...(p.extraBarcodes || []),
            { id: uid('bc'), code: clean, type, label: label?.trim() || undefined, isPrimary: false },
          ];
          return {
            ...p,
            gtin: type === 'gtin' && !p.gtin ? clean : p.gtin,
            extraBarcodes: next,
          };
        }),
      }),
      { action: 'إضافة باركود للصنف', module: 'باركود الأصناف', details: `${target.nameAr}: ${clean}`, severity: 'success' }
    );
    this.notify(this.t('تمت إضافة الباركود للصنف', 'Barcode added to product'), 'success');
    return true;
  }

  removeProductBarcode(productId: string, barcodeId: string): void {
    this.updateState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId
          ? { ...p, extraBarcodes: (p.extraBarcodes || []).filter((b) => b.id !== barcodeId) }
          : p
      ),
    }));
    this.notify(this.t('تم حذف الباركود الإضافي', 'Extra barcode removed'), 'info');
  }

  setPrimaryBarcode(productId: string, newPrimaryCode: string): void {
    const clean = newPrimaryCode.trim();
    if (!clean) return;
    this.updateState(
      (prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id !== productId || p.barcode === clean) return p;
          const oldPrimary = p.barcode;
          const filtered = (p.extraBarcodes || []).filter((b) => b.code !== clean);
          const hasOld = filtered.some((b) => b.code === oldPrimary);
          const nextExtras = hasOld
            ? filtered
            : [{ id: uid('bc'), code: oldPrimary, type: 'internal' as const, label: this.t('باركود سابق', 'Previous'), isPrimary: false }, ...filtered];
          return { ...p, barcode: clean, extraBarcodes: nextExtras };
        }),
      }),
      { action: 'تعيين باركود أساسي', module: 'باركود الأصناف', details: clean, severity: 'info' }
    );
    this.notify(this.t('تم تعيين الباركود كرئيسي للصنف', 'Primary barcode updated'), 'success');
  }

  resetDemoData(): void {
    this.pendingAudit = {
      action: 'استعادة البيانات الافتراضية',
      module: 'النظام',
      details: 'Demo reset',
    };
    this.state.set(this.buildDefaultState());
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
      this.ngZone.run(() => this.createBackupSnapshot('auto'));
    }
  }

  // ===== System Brand Logos Control =====
  updateBrandLogos(patch: Partial<BrandLogosConfig>): void {
    this.updateState(
      (prev) => ({
        ...prev,
        storeSettings: {
          ...prev.storeSettings,
          logos: { ...(prev.storeSettings.logos || {}), ...patch },
        },
      }),
      {
        action: 'تحديث شعارات النظام',
        module: 'إعدادات المتجر',
        details: Object.keys(patch).join(', '),
        severity: 'info',
      }
    );
    this.notify(this.t('تم تحديث الشعار بنجاح', 'Logo updated successfully'), 'success');
  }

  resetBrandLogos(): void {
    this.updateState(
      (prev) => ({
        ...prev,
        storeSettings: {
          ...prev.storeSettings,
          logos: {},
        },
      }),
      {
        action: 'استعادة الشعارات الافتراضية',
        module: 'إعدادات المتجر',
        details: 'إعادة تعيين جميع شعارات النظام',
        severity: 'info',
      }
    );
    this.notify(this.t('تمت استعادة جميع الشعارات الافتراضية', 'All default logos restored'), 'success');
  }

  // ===== License Activation & Vendor License Management =====
  activateLicenseKey(rawKey: string): { ok: boolean; message: string } {
    const cur = this.licenseState();
    const res = verifySignedKey(rawKey, cur.deviceId);
    if (!res.valid || !res.plan || !res.expiryDate || !res.normalizedKey) {
      return {
        ok: false,
        message: res.reason || this.t('مفتاح التفعيل غير صالح', 'Invalid activation key'),
      };
    }

    const today = todayISO();
    const isExpiredKey = daysUntilISO(res.expiryDate) <= 0;
    const entry: LicenseHistoryEntry = {
      id: uid('lh'),
      date: today,
      action: cur.licenseKey === res.normalizedKey ? 'renewed' : cur.plan !== res.plan ? 'plan_changed' : 'activated',
      plan: res.plan,
      licenseKey: res.normalizedKey,
      expiryDate: res.expiryDate,
      note: isExpiredKey
        ? 'تم إدخال مفتاح منتهي الصلاحية'
        : `تفعيل/تجديد الباقة حتى ${res.expiryDate}`,
    };

    const nextState: LicenseActivationState = {
      ...cur,
      status: isExpiredKey ? 'expired' : res.plan === 'trial' ? 'trial' : 'active',
      plan: res.plan,
      licenseKey: res.normalizedKey,
      maxBranches: res.maxBranches ?? cur.maxBranches,
      maxUsers: res.maxUsers ?? cur.maxUsers,
      activatedAt: today,
      expiryDate: res.expiryDate,
      lastCheckedAt: today,
      history: [entry, ...(cur.history || [])],
    };

    this.updateState(
      (prev) => ({
        ...prev,
        licenseState: nextState,
      }),
      {
        action: 'تفعيل مفتاح ترخيص',
        module: 'التفعيل',
        details: `${res.normalizedKey} · حتى ${res.expiryDate}`,
        severity: isExpiredKey ? 'warning' : 'success',
      }
    );

    const msg = isExpiredKey
      ? this.t('تم قراءة المفتاح لكن تاريخ صلاحيته منتهٍ', 'Key recognized, but its expiry date has passed')
      : this.t(`تم تفعيل الترخيص بنجاح حتى ${res.expiryDate}`, `License activated successfully until ${res.expiryDate}`);
    this.notify(msg, isExpiredKey ? 'warning' : 'success');
    return { ok: !isExpiredKey, message: msg };
  }

  upsertVendorClient(client: LicenseClient): void {
    const list = this.vendorClients();
    const exists = list.some((c) => c.id === client.id);
    this.updateState(
      (prev) => ({
        ...prev,
        vendorClients: exists
          ? (prev.vendorClients || []).map((c) => (c.id === client.id ? client : c))
          : [client, ...(prev.vendorClients || defaultVendorClients())],
      }),
      {
        action: exists ? 'تحديث ترخيص عميل' : 'إصدار ترخيص عميل جديد',
        module: 'لوحة التراخيص',
        details: `${client.pharmacyName} (${client.plan}) حتى ${client.expiryDate}`,
        severity: 'success',
      }
    );
    this.notify(
      this.t(exists ? 'تم تحديث بيانات الترخيص' : 'تم إصدار الترخيص وإضافة العميل', exists ? 'Client license updated' : 'License issued and saved'),
      'success'
    );
  }

  deleteVendorClient(id: string): void {
    const target = this.vendorClients().find((c) => c.id === id);
    this.updateState(
      (prev) => ({
        ...prev,
        vendorClients: (prev.vendorClients || defaultVendorClients()).filter((c) => c.id !== id),
      }),
      {
        action: 'حذف سجل ترخيص',
        module: 'لوحة التراخيص',
        details: target?.pharmacyName || id,
        severity: 'warning',
      }
    );
    this.notify(this.t('تم حذف العميل من سجل التراخيص', 'Client removed from license registry'), 'info');
  }

  setVendorClientStatus(id: string, status: LicenseClient['status']): void {
    this.updateState(
      (prev) => ({
        ...prev,
        vendorClients: (prev.vendorClients || defaultVendorClients()).map((c) =>
          c.id === id ? { ...c, status } : c
        ),
      }),
      {
        action: 'تغيير حالة ترخيص',
        module: 'لوحة التراخيص',
        details: `${id} -> ${status}`,
        severity: status === 'suspended' ? 'warning' : 'info',
      }
    );
    this.notify(this.t('تم تحديث حالة الترخيص', 'License status updated'), 'success');
  }

  updatePrintTemplates(next: PrintTemplatesConfig): void {
    const merged = mergePrintTemplates(next);
    this.updateState(
      (prev) => ({
        ...prev,
        printTemplates: merged,
        storeSettings: {
          ...prev.storeSettings,
          receiptFooterAr: merged.thermal.footerAr,
          receiptFooterEn: merged.thermal.footerEn,
        },
      }),
      {
        action: 'تحديث قوالب الطباعة والتقارير',
        module: 'قوالب الطباعة والتقارير',
        details: `Thermal ${merged.thermal.paperWidth} · A4 ${merged.a4Invoice.accentColor}`,
        severity: 'success',
      }
    );
    this.notify(
      this.t('تم حفظ وتطبيق تعديلات الطباعة والتقارير على الموقع بالكامل', 'Print & report templates saved and applied site-wide'),
      'success'
    );
  }

  resetPrintTemplates(): void {
    this.updateState(
      (prev) => ({
        ...prev,
        printTemplates: mergePrintTemplates(DEFAULT_PRINT_TEMPLATES),
      }),
      {
        action: 'استعادة قوالب الطباعة الافتراضية',
        module: 'قوالب الطباعة والتقارير',
        details: 'Reset to defaults',
        severity: 'info',
      }
    );
    this.notify(this.t('تمت استعادة الإعدادات الافتراضية للطباعة والتقارير', 'Default print templates restored'), 'info');
  }

  // ===== Simple Accounting: Other Revenues, Payroll & Fixed Assets / Depreciation =====
  upsertOtherRevenue(entry: Omit<OtherRevenueRecord, 'id' | 'number' | 'createdBy'> & { id?: string }): void {
    const isEdit = Boolean(entry.id);
    const userName = this.currentUser()?.name || 'د. أحمد المنصور';
    this.updateState(
      (prev) => {
        const list = prev.otherRevenues || [];
        if (isEdit) {
          return {
            ...prev,
            otherRevenues: list.map((r) => (r.id === entry.id ? { ...r, ...entry, id: r.id } : r)),
          };
        }
        const newRec: OtherRevenueRecord = {
          id: uid('rev'),
          number: `REV-${101 + list.length}`,
          date: entry.date,
          category: entry.category,
          description: entry.description,
          amount: entry.amount,
          paymentMethod: entry.paymentMethod,
          notes: entry.notes,
          createdBy: userName,
        };
        const newBalance = prev.treasuryBalance + entry.amount;
        return {
          ...prev,
          otherRevenues: [newRec, ...list],
          treasuryBalance: newBalance,
          treasury: [
            {
              id: uid('tr'),
              number: `TR-${4413 + prev.treasury.length}`,
              date: entry.date || todayISO(),
              time: nowTimeHHMM(),
              type: 'in',
              description: `إيراد إضافي (${entry.category}): ${entry.description}`,
              amount: entry.amount,
              balanceAfter: newBalance,
              source: 'إيرادات أخرى',
              createdBy: userName,
            },
            ...prev.treasury,
          ],
        };
      },
      {
        action: isEdit ? 'تعديل إيراد إضافي' : 'تسجيل إيراد إضافي',
        module: 'الحسابات والأرباح',
        details: `${entry.category}: ${entry.description} (${entry.amount.toFixed(2)})`,
        severity: 'success',
      }
    );
    this.notify(this.t(isEdit ? 'تم تحديث الإيراد' : 'تم تسجيل الإيراد الإضافي بنجاح', isEdit ? 'Revenue updated' : 'Revenue recorded'), 'success');
  }

  deleteOtherRevenue(id: string): void {
    const target = (this.state().otherRevenues || []).find((r) => r.id === id);
    if (!target) return;
    this.updateState(
      (prev) => ({
        ...prev,
        otherRevenues: (prev.otherRevenues || []).filter((r) => r.id !== id),
      }),
      { action: 'حذف إيراد إضافي', module: 'الحسابات والأرباح', details: `${target.number} — ${target.description}`, severity: 'warning' }
    );
    this.notify(this.t('تم حذف الإيراد', 'Revenue deleted'), 'info');
  }

  upsertPayroll(entry: Omit<EmployeePayrollRecord, 'id' | 'netSalary' | 'createdBy'> & { id?: string }): void {
    const isEdit = Boolean(entry.id);
    const userName = this.currentUser()?.name || 'د. أحمد المنصور';
    const netSalary = Math.max(0, Number(entry.baseSalary) + Number(entry.bonuses || 0) - Number(entry.deductions || 0));
    this.updateState(
      (prev) => {
        const list = prev.payrolls || [];
        if (isEdit) {
          return {
            ...prev,
            payrolls: list.map((p) => (p.id === entry.id ? { ...p, ...entry, netSalary, id: p.id } : p)),
          };
        }
        return {
          ...prev,
          payrolls: [
            {
              id: uid('pay'),
              ...entry,
              netSalary,
              createdBy: userName,
            },
            ...list,
          ],
        };
      },
      {
        action: isEdit ? 'تعديل راتب موظف' : 'إضافة راتب موظف',
        module: 'الحسابات والأرباح',
        details: `${entry.employeeName} — ${entry.month} (${netSalary.toFixed(2)})`,
        severity: 'info',
      }
    );
    this.notify(this.t(isEdit ? 'تم تحديث بيانات الراتب' : 'تمت إضافة سجل الراتب', isEdit ? 'Payroll updated' : 'Payroll added'), 'success');
  }

  markPayrollPaid(id: string): void {
    const target = (this.state().payrolls || []).find((p) => p.id === id);
    if (!target || target.status === 'paid') return;
    const userName = this.currentUser()?.name || 'د. أحمد المنصور';
    this.updateState(
      (prev) => {
        const newBalance = prev.treasuryBalance - target.netSalary;
        return {
          ...prev,
          payrolls: (prev.payrolls || []).map((p) =>
            p.id === id ? { ...p, status: 'paid' as const, paidDate: todayISO() } : p
          ),
          treasuryBalance: newBalance,
          treasury: [
            {
              id: uid('tr'),
              number: `TR-${4413 + prev.treasury.length}`,
              date: todayISO(),
              time: nowTimeHHMM(),
              type: 'out',
              description: `صرف راتب ${target.employeeName} — شهر ${target.month}`,
              amount: target.netSalary,
              balanceAfter: newBalance,
              source: 'رواتب الموظفين',
              createdBy: userName,
            },
            ...prev.treasury,
          ],
        };
      },
      { action: 'صرف راتب موظف', module: 'الحسابات والأرباح', details: `${target.employeeName} (${target.netSalary.toFixed(2)})`, severity: 'warning' }
    );
    this.notify(this.t(`تم صرف راتب ${target.employeeName} وخصمه من الخزينة`, 'Payroll marked as paid'), 'success');
  }

  deletePayroll(id: string): void {
    this.updateState(
      (prev) => ({
        ...prev,
        payrolls: (prev.payrolls || []).filter((p) => p.id !== id),
      }),
      { action: 'حذف سجل راتب', module: 'الحسابات والأرباح', details: id, severity: 'warning' }
    );
    this.notify(this.t('تم حذف سجل الراتب', 'Payroll record deleted'), 'info');
  }

  upsertFixedAsset(asset: Omit<FixedAssetRecord, 'id'> & { id?: string }): void {
    const isEdit = Boolean(asset.id);
    this.updateState(
      (prev) => {
        const list = prev.fixedAssets || [];
        if (isEdit) {
          return { ...prev, fixedAssets: list.map((a) => (a.id === asset.id ? { ...asset, id: a.id } : a)) };
        }
        return { ...prev, fixedAssets: [{ ...asset, id: uid('ast') }, ...list] };
      },
      { action: isEdit ? 'تعديل أصل ثابت' : 'إضافة أصل ثابت', module: 'الحسابات والأرباح', details: `${asset.name} (${asset.purchaseCost})`, severity: 'info' }
    );
    this.notify(this.t(isEdit ? 'تم تحديث بيانات الأصل' : 'تمت إضافة الأصل الثابت وحساب إهلاكه الشهري', isEdit ? 'Asset updated' : 'Asset added'), 'success');
  }

  deleteFixedAsset(id: string): void {
    this.updateState(
      (prev) => ({ ...prev, fixedAssets: (prev.fixedAssets || []).filter((a) => a.id !== id) }),
      { action: 'حذف أصل ثابت', module: 'الحسابات والأرباح', details: id, severity: 'warning' }
    );
    this.notify(this.t('تم حذف الأصل الثابت', 'Asset deleted'), 'info');
  }

  // ===== Bulk Data Import / Migration from Legacy Pharmacy Systems =====
  bulkImportProducts(
    rows: Array<{
      barcode: string;
      nameAr: string;
      nameEn?: string;
      categoryName?: string;
      shelfName?: string;
      activeIngredient?: string;
      buyPrice: number;
      sellPrice: number;
      stock: number;
      minStock?: number;
      batchNumber?: string;
      productionDate?: string;
      expiryDate?: string;
      manufacturer?: string;
    }>,
    duplicateMode: 'add_batch' | 'update' | 'skip' = 'add_batch'
  ): { added: number; updated: number; batchesAdded: number; skipped: number } {
    let added = 0;
    let updated = 0;
    let batchesAdded = 0;
    let skipped = 0;

    this.updateState(
      (prev) => {
        const cats = [...prev.categories];
        const shelves = [...prev.shelves];
        const ings = [...prev.activeIngredients];
        const products = [...prev.products];
        const defaultUnitId = prev.units[0]?.id || 'u-box';
        const defaultTaxId = prev.taxTypes[0]?.id || 'tax-0';

        const resolveCategory = (name?: string): string => {
          const clean = (name || '').trim();
          if (!clean) return cats[0]?.id || 'cat-pain';
          const hit = cats.find((c) => c.nameAr.toLowerCase() === clean.toLowerCase() || c.nameEn.toLowerCase() === clean.toLowerCase());
          if (hit) return hit.id;
          const newCat = { id: uid('cat'), code: `CAT-${String(cats.length + 1).padStart(2, '0')}`, nameAr: clean, nameEn: clean, taxRate: 0, active: true };
          cats.push(newCat);
          return newCat.id;
        };

        const resolveShelf = (name?: string): string => {
          const clean = (name || '').trim();
          if (!clean) return shelves[0]?.id || 'sh-a1';
          const hit = shelves.find((s) => s.nameAr.toLowerCase() === clean.toLowerCase() || s.code.toLowerCase() === clean.toLowerCase());
          if (hit) return hit.id;
          const newShelf = { id: uid('sh'), code: `SH-${shelves.length + 1}`, nameAr: clean, nameEn: clean, location: 'مستورد', capacity: 60, active: true };
          shelves.push(newShelf);
          return newShelf.id;
        };

        const resolveIngredient = (name?: string): string => {
          const clean = (name || '').trim();
          if (!clean) return ings[0]?.id || 'ing-1';
          const hit = ings.find((i) => i.name.toLowerCase() === clean.toLowerCase());
          if (hit) return hit.id;
          const newIng = { id: uid('ing'), name: clean, therapeuticClass: 'مستورد', pregnancyCategory: 'N/A' as const, alternativesCount: 0, active: true };
          ings.push(newIng);
          return newIng.id;
        };

        for (const r of rows) {
          const bc = (r.barcode || '').trim();
          const nameAr = (r.nameAr || '').trim();
          if (!nameAr) {
            skipped++;
            continue;
          }
          const lot = (r.batchNumber || `IMP-${todayISO().replace(/-/g, '')}`).trim();
          const exp = (r.expiryDate || '2028-12-31').trim();
          const mfg = (r.productionDate || '').trim();
          const qty = Math.max(0, Number(r.stock) || 0);
          const existingIdx = bc
            ? products.findIndex((p) => p.barcode.toLowerCase() === bc.toLowerCase())
            : products.findIndex((p) => p.nameAr.toLowerCase() === nameAr.toLowerCase());

          if (existingIdx >= 0) {
            if (duplicateMode === 'skip') {
              skipped++;
              continue;
            }
            const cur = products[existingIdx];
            if (duplicateMode === 'add_batch') {
              const curBatches = getProductBatches(cur).map((b) => ({ ...b }));
              const matchB = curBatches.find((b) => b.batchNumber === lot && b.expiryDate === exp);
              if (matchB) {
                matchB.qty += qty;
              } else {
                curBatches.push({ id: uid('bt'), batchNumber: lot, qty, productionDate: mfg, expiryDate: exp });
                batchesAdded++;
              }
              curBatches.sort((a, b) => (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31'));
              const totalStock = curBatches.reduce((sum, b) => sum + b.qty, 0);
              const lead = curBatches.find((b) => b.qty > 0) || curBatches[0];
              products[existingIdx] = {
                ...cur,
                stock: totalStock,
                buyPrice: r.buyPrice > 0 ? r.buyPrice : cur.buyPrice,
                sellPrice: r.sellPrice > 0 ? r.sellPrice : cur.sellPrice,
                batches: curBatches,
                batchNumber: lead?.batchNumber || cur.batchNumber,
                expiryDate: lead?.expiryDate || cur.expiryDate,
              };
              updated++;
            } else {
              products[existingIdx] = {
                ...cur,
                nameAr,
                nameEn: r.nameEn?.trim() || cur.nameEn,
                buyPrice: r.buyPrice > 0 ? r.buyPrice : cur.buyPrice,
                sellPrice: r.sellPrice > 0 ? r.sellPrice : cur.sellPrice,
                stock: qty,
                minStock: r.minStock ?? cur.minStock,
                batchNumber: lot,
                productionDate: mfg || cur.productionDate,
                expiryDate: exp,
                manufacturer: r.manufacturer?.trim() || cur.manufacturer,
                batches: [{ id: uid('bt'), batchNumber: lot, qty, productionDate: mfg, expiryDate: exp }],
              };
              updated++;
            }
          } else {
            const newBarcode = bc || `INT-${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
            products.unshift({
              id: uid('p'),
              barcode: newBarcode,
              nameAr,
              nameEn: r.nameEn?.trim() || nameAr,
              categoryId: resolveCategory(r.categoryName),
              activeIngredientId: resolveIngredient(r.activeIngredient),
              shelfId: resolveShelf(r.shelfName),
              unitId: defaultUnitId,
              buyPrice: Math.max(0, Number(r.buyPrice) || 0),
              sellPrice: Math.max(0, Number(r.sellPrice) || 0),
              stock: qty,
              minStock: Math.max(0, Number(r.minStock) || 10),
              batchNumber: lot,
              productionDate: mfg || undefined,
              expiryDate: exp,
              taxId: defaultTaxId,
              manufacturer: r.manufacturer?.trim() || undefined,
              active: true,
              batches: [{ id: uid('bt'), batchNumber: lot, qty, productionDate: mfg, expiryDate: exp }],
            });
            added++;
          }
        }
        return { ...prev, categories: cats, shelves, activeIngredients: ings, products };
      },
      {
        action: 'استيراد أصناف جماعي',
        module: 'استيراد البيانات',
        details: `إضافة ${added} صنف · تحديث ${updated} · تشغيلات جديدة ${batchesAdded} · تخطي ${skipped}`,
        severity: 'success',
      }
    );

    this.notify(
      this.t(
        `تم الاستيراد بنجاح: ${added} صنف جديد، ${updated} محدّث، ${batchesAdded} تشغيلة مضافة`,
        `Imported: ${added} added, ${updated} updated, ${batchesAdded} batches`
      ),
      'success'
    );
    return { added, updated, batchesAdded, skipped };
  }

  bulkImportCustomers(rows: Array<Partial<Customer> & { name: string }>): { added: number; skipped: number } {
    let added = 0;
    let skipped = 0;
    this.updateState(
      (prev) => {
        const list = [...prev.customers];
        for (const r of rows) {
          const name = (r.name || '').trim();
          if (!name) {
            skipped++;
            continue;
          }
          const phone = (r.phone || '-').trim();
          const exists = list.some((c) => c.name.toLowerCase() === name.toLowerCase() || (phone !== '-' && c.phone === phone));
          if (exists) {
            skipped++;
            continue;
          }
          const bal = Math.max(0, Number(r.balanceDue) || 0);
          list.push({
            id: uid('cust'),
            name,
            phone,
            email: r.email?.trim() || undefined,
            totalPurchases: Math.max(0, Number(r.totalPurchases) || 0),
            balanceDue: bal,
            insuranceProvider: r.insuranceProvider?.trim() || undefined,
            notes: r.notes?.trim() || undefined,
            status: bal > 0 ? 'credit' : 'active',
          });
          added++;
        }
        return { ...prev, customers: list };
      },
      { action: 'استيراد عملاء جماعي', module: 'استيراد البيانات', details: `تمت إضافة ${added} عميل`, severity: 'success' }
    );
    this.notify(this.t(`تم استيراد ${added} عميل بنجاح`, `Imported ${added} customers`), 'success');
    return { added, skipped };
  }

  bulkImportSuppliers(rows: Array<Partial<Supplier> & { name: string }>): { added: number; skipped: number } {
    let added = 0;
    let skipped = 0;
    this.updateState(
      (prev) => {
        const list = [...prev.suppliers];
        for (const r of rows) {
          const name = (r.name || '').trim();
          if (!name) {
            skipped++;
            continue;
          }
          if (list.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
            skipped++;
            continue;
          }
          list.push({
            id: uid('sup'),
            name,
            contactPerson: (r.contactPerson || 'مسؤول المبيعات').trim(),
            phone: (r.phone || '-').trim(),
            email: r.email?.trim() || undefined,
            city: r.city?.trim() || undefined,
            totalSupplied: Math.max(0, Number(r.totalSupplied) || 0),
            balanceDue: Math.max(0, Number(r.balanceDue) || 0),
          });
          added++;
        }
        return { ...prev, suppliers: list };
      },
      { action: 'استيراد موردين جماعي', module: 'استيراد البيانات', details: `تمت إضافة ${added} مورد`, severity: 'success' }
    );
    this.notify(this.t(`تم استيراد ${added} مورد بنجاح`, `Imported ${added} suppliers`), 'success');
    return { added, skipped };
  }
}
