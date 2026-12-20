import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  ActivityLog,
  AppUser,
  HeldCart,
  InvoiceItem,
  Language,
  PharmacyState,
  Product,
  PurchaseInvoice,
  SaleInvoice,
  StoreSettings,
  ThemeMode,
  UserRole,
  ViewId,
} from '../types/pharmacy';
import { INITIAL_PHARMACY_STATE } from '../data/seedData';
import { nowTimeHHMM, nowTimestamp, todayISO, uid } from '../utils/format';

const STORAGE_KEY = 'artech_pharmacy_db_v1';
const UI_KEY = 'artech_pharmacy_ui_v1';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface UiPrefs {
  lang: Language;
  theme: ThemeMode;
  loggedInUserId: string | null;
  readNotificationIds: string[];
}

interface CompleteSaleInput {
  customerId: string;
  items: InvoiceItem[];
  discount: number;
  taxAmount: number;
  paymentMethodId: string;
}

interface CreatePurchaseInput {
  supplierId: string;
  items: PurchaseInvoice['items'];
  paidAmount: number;
}

export interface NavIntent {
  search?: string;
  productStatus?: 'all' | 'low' | 'expiry';
  highlightProductId?: string;
}

interface AppContextValue {
  state: PharmacyState;
  lang: Language;
  theme: ThemeMode;
  currentUser: AppUser | null;
  activeView: ViewId;
  navIntent: NavIntent | null;
  readNotificationIds: string[];
  toasts: ToastMessage[];
  setActiveView: (view: ViewId) => void;
  navigateWithIntent: (view: ViewId, intent: NavIntent) => void;
  clearNavIntent: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (ids: string[]) => void;
  resetReadNotifications: () => void;
  toggleLanguage: () => void;
  toggleTheme: () => void;
  loginAs: (emailOrRole: string, isRole?: boolean) => boolean;
  logout: () => void;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  updateState: (updater: (prev: PharmacyState) => PharmacyState, logEntry?: Omit<ActivityLog, 'id' | 'timestamp' | 'userName'>) => void;
  completeSale: (input: CompleteSaleInput) => SaleInvoice | null;
  createPurchase: (input: CreatePurchaseInput) => PurchaseInvoice | null;
  createExpense: (category: string, description: string, amount: number) => void;
  createTreasuryEntry: (type: 'in' | 'out', description: string, amount: number, source: string) => void;
  createStockVoucher: (kind: 'in' | 'out' | 'damaged', productId: string, qty: number, reason: string) => boolean;
  applyStockCount: (scope: string, counts: Record<string, number>, notes: string) => void;
  recordReturn: (kind: 'sale' | 'purchase', refInvoiceNumber: string, partyName: string, productId: string, qty: number, reason: string) => void;
  payCustomerDebt: (customerId: string, amount: number) => void;
  paySupplierBalance: (supplierId: string, amount: number) => void;
  closeShift: (shiftId: string) => void;
  openShift: (openingCash: number) => void;
  holdCart: (label: string, customerId: string, items: InvoiceItem[]) => void;
  removeHeldCart: (id: string) => HeldCart | undefined;
  saveStoreSettings: (patch: Partial<StoreSettings>) => void;
  upsertProduct: (product: Omit<Product, 'id'> & { id?: string }) => void;
  deleteProduct: (id: string) => void;
  resetDemoData: () => void;
  importBackupJson: (jsonText: string) => boolean;
  t: (ar: string, en: string) => string;
  hasPermission: (view: ViewId) => boolean;
  canAccessRole: UserRole;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialState(): PharmacyState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PharmacyState>;
      return { ...INITIAL_PHARMACY_STATE, ...parsed };
    }
  } catch {
    // Fallback to initial seed
  }
  return INITIAL_PHARMACY_STATE;
}

function loadUiPrefs(): UiPrefs {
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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PharmacyState>(loadInitialState);
  const [ui, setUi] = useState<UiPrefs>(loadUiPrefs);
  const [activeView, setActiveView] = useState<ViewId>(ui.loggedInUserId ? 'dashboard' : 'login');
  const [navIntent, setNavIntent] = useState<NavIntent | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = uid('tst');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const t = useCallback((ar: string, en: string) => (ui.lang === 'ar' ? ar : en), [ui.lang]);

  const hasOpenShift = state.shifts.some((s) => s.status === 'open');

  const guardedSetActiveView = useCallback(
    (view: ViewId) => {
      if (view === 'pos' && !hasOpenShift) {
        setActiveView('shifts');
        notify(
          t(
            'لا توجد وردية مفتوحة حالياً — يرجى فتح وردية جديدة أولاً لبدء البيع',
            'No open shift — please open a shift first before entering POS'
          ),
          'warning'
        );
        return;
      }
      setActiveView(view);
    },
    [hasOpenShift, notify, t]
  );

  const navigateWithIntent = useCallback(
    (view: ViewId, intent: NavIntent) => {
      if (view === 'pos' && !hasOpenShift) {
        setNavIntent(null);
        setActiveView('shifts');
        notify(
          t(
            'لا توجد وردية مفتوحة حالياً — يرجى فتح وردية جديدة أولاً لبدء البيع',
            'No open shift — please open a shift first before entering POS'
          ),
          'warning'
        );
        return;
      }
      setNavIntent(intent);
      setActiveView(view);
    },
    [hasOpenShift, notify, t]
  );

  const clearNavIntent = useCallback(() => {
    setNavIntent(null);
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setUi((prev) =>
      prev.readNotificationIds.includes(id)
        ? prev
        : { ...prev, readNotificationIds: [...prev.readNotificationIds, id].slice(-200) }
    );
  }, []);

  const markAllNotificationsRead = useCallback((ids: string[]) => {
    setUi((prev) => ({
      ...prev,
      readNotificationIds: Array.from(new Set([...prev.readNotificationIds, ...ids])).slice(-200),
    }));
  }, []);

  const resetReadNotifications = useCallback(() => {
    setUi((prev) => ({ ...prev, readNotificationIds: [] }));
  }, []);

  const currentUser = ui.loggedInUserId
    ? state.users.find((u) => u.id === ui.loggedInUserId) || state.users[0] || null
    : null;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(UI_KEY, JSON.stringify(ui));
    } catch {
      // Ignore
    }
    const html = document.documentElement;
    html.lang = ui.lang;
    html.dir = ui.lang === 'ar' ? 'rtl' : 'ltr';
    if (ui.theme === 'dark') {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [ui]);

  const toggleLanguage = useCallback(() => {
    setUi((prev) => ({ ...prev, lang: prev.lang === 'ar' ? 'en' : 'ar' }));
  }, []);

  const toggleTheme = useCallback(() => {
    setUi((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));
  }, []);

  const updateState = useCallback(
    (updater: (prev: PharmacyState) => PharmacyState, logEntry?: Omit<ActivityLog, 'id' | 'timestamp' | 'userName'>) => {
      const userName = currentUser?.name || 'النظام';
      setState((prev) => {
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
    },
    [currentUser]
  );

  const loginAs = useCallback(
    (emailOrRole: string, isRole = false) => {
      const user = isRole
        ? state.users.find((u) => u.role === emailOrRole && u.active)
        : state.users.find((u) => u.email.toLowerCase() === emailOrRole.toLowerCase().trim() && u.active) || state.users[0];
      if (!user) return false;
      setUi((prev) => ({ ...prev, loggedInUserId: user.id }));
      setActiveView('dashboard');
      notify(ui.lang === 'ar' ? `مرحباً، ${user.name}` : `Welcome, ${user.name}`, 'success');
      return true;
    },
    [state.users, ui.lang, notify]
  );

  const logout = useCallback(() => {
    setUi((prev) => ({ ...prev, loggedInUserId: null }));
    setActiveView('login');
    notify(ui.lang === 'ar' ? 'تم تسجيل الخروج بنجاح' : 'Signed out successfully', 'info');
  }, [ui.lang, notify]);

  const hasPermission = useCallback(
    (view: ViewId) => {
      if (!currentUser) return view === 'login';
      if (currentUser.role === 'admin') return true;
      const list = state.rolePermissions[currentUser.role] || [];
      return list.includes(view);
    },
    [currentUser, state.rolePermissions]
  );

  const completeSale = useCallback(
    (input: CompleteSaleInput): SaleInvoice | null => {
      if (input.items.length === 0) return null;
      const customer = state.customers.find((c) => c.id === input.customerId) || state.customers[0];
      const pm = state.paymentMethods.find((p) => p.id === input.paymentMethodId) || state.paymentMethods[0];
      const subtotal = input.items.reduce((sum, it) => sum + it.unitPrice * it.qty - it.discount, 0);
      const total = Math.max(0, subtotal - input.discount + input.taxAmount);
      const costTotal = input.items.reduce((sum, it) => sum + it.costPrice * it.qty, 0);
      const profit = Math.max(0, subtotal - input.discount - costTotal);
      const invoiceNum = `INV-2026-${8413 + state.sales.length}`;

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
        cashierId: currentUser?.id || 'u-1',
        cashierName: currentUser?.name || 'د. أحمد المنصور',
        status: pm.type === 'credit' ? 'credit' : 'paid',
      };

      updateState(
        (prev) => {
          const updatedProducts = prev.products.map((p) => {
            const sold = input.items.find((it) => it.productId === p.id);
            if (!sold) return p;
            return { ...p, stock: Math.max(0, p.stock - sold.qty) };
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
                  createdBy: currentUser?.name || 'د. أحمد المنصور',
                },
                ...prev.treasury,
              ]
            : prev.treasury;

          let shiftUpdated = false;
          const updatedShifts = prev.shifts.map((s) => {
            if (!shiftUpdated && s.status === 'open') {
              shiftUpdated = true;
              return {
                ...s,
                invoicesCount: s.invoicesCount + 1,
                totalSales: s.totalSales + total,
                cashCollected: pm.type === 'cash' ? s.cashCollected + total : s.cashCollected,
              };
            }
            return s;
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
          details: `${invoiceNum} — ${customer.name} بقيمة ${total.toFixed(2)} ج.م`,
          severity: 'success',
        }
      );

      notify(t(`تم إصدار الفاتورة ${invoiceNum} بنجاح`, `Invoice ${invoiceNum} completed`), 'success');
      return invoice;
    },
    [state.customers, state.paymentMethods, state.sales.length, currentUser, updateState, notify, t]
  );

  const createPurchase = useCallback(
    (input: CreatePurchaseInput): PurchaseInvoice | null => {
      if (input.items.length === 0) return null;
      const supplier = state.suppliers.find((s) => s.id === input.supplierId) || state.suppliers[0];
      const totalCost = input.items.reduce((sum, it) => sum + it.unitCost * it.qty, 0);
      const paid = Math.min(totalCost, Math.max(0, input.paidAmount));
      const number = `PUR-2026-${4411 + state.purchases.length}`;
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
        createdBy: currentUser?.name || 'د. أحمد المنصور',
      };

      updateState(
        (prev) => {
          const updatedProducts = prev.products.map((p) => {
            const added = input.items.find((it) => it.productId === p.id);
            if (!added) return p;
            return {
              ...p,
              stock: p.stock + added.qty,
              buyPrice: added.unitCost,
              batchNumber: added.batchNumber || p.batchNumber,
              expiryDate: added.expiryDate || p.expiryDate,
            };
          });
          const remaining = totalCost - paid;
          const updatedSuppliers = prev.suppliers.map((s) =>
            s.id === supplier.id
              ? { ...s, totalSupplied: s.totalSupplied + totalCost, balanceDue: s.balanceDue + remaining }
              : s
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
                    createdBy: currentUser?.name || 'د. أحمد المنصور',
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
          details: `${number} — ${supplier.name} بإجمالي ${totalCost.toFixed(2)} ج.م`,
          severity: 'info',
        }
      );

      notify(t(`تم حفظ فاتورة الشراء ${number} وتحديث المخزون`, `Purchase ${number} saved and stock updated`), 'success');
      return purchase;
    },
    [state.suppliers, state.purchases.length, currentUser, updateState, notify, t]
  );

  const createExpense = useCallback(
    (category: string, description: string, amount: number) => {
      const number = `EXP-${905 + state.expenses.length}`;
      updateState(
        (prev) => {
          const newBalance = prev.treasuryBalance - amount;
          return {
            ...prev,
            expenses: [
              { id: uid('exp'), number, date: todayISO(), category, description, amount, createdBy: currentUser?.name || 'د. أحمد المنصور' },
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
                createdBy: currentUser?.name || 'د. أحمد المنصور',
              },
              ...prev.treasury,
            ],
          };
        },
        { action: 'تسجيل مصروف', module: 'المصروفات', details: `${number} — ${description} (${amount.toFixed(2)} ج.م)`, severity: 'warning' }
      );
      notify(t('تم تسجيل المصروف وخصمه من الخزينة', 'Expense recorded and deducted from treasury'), 'success');
    },
    [state.expenses.length, currentUser, updateState, notify, t]
  );

  const createTreasuryEntry = useCallback(
    (type: 'in' | 'out', description: string, amount: number, source: string) => {
      updateState(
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
                createdBy: currentUser?.name || 'د. أحمد المنصور',
              },
              ...prev.treasury,
            ],
          };
        },
        { action: type === 'in' ? 'إيداع خزينة' : 'صرف خزينة', module: 'الخزينة', details: `${description} (${amount.toFixed(2)} ج.م)`, severity: 'info' }
      );
      notify(t('تم تسجيل حركة الخزينة بنجاح', 'Treasury entry recorded'), 'success');
    },
    [currentUser, updateState, notify, t]
  );

  const createStockVoucher = useCallback(
    (kind: 'in' | 'out' | 'damaged', productId: string, qty: number, reason: string) => {
      const product = state.products.find((p) => p.id === productId);
      if (!product || qty <= 0) return false;
      const prefix = kind === 'in' ? 'IN-2026' : kind === 'out' ? 'OUT-2026' : 'DMG';
      const number = `${prefix}-${310 + state.stockVouchers.length}`;
      const value = qty * product.buyPrice;

      updateState(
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
              createdBy: currentUser?.name || 'د. أحمد المنصور',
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
      notify(t(`تم اعتماد السند ${number} وتحديث الرصيد`, `Voucher ${number} recorded and stock updated`), 'success');
      return true;
    },
    [state.products, state.stockVouchers.length, currentUser, updateState, notify, t]
  );

  const applyStockCount = useCallback(
    (scope: string, counts: Record<string, number>, notes: string) => {
      const details = Object.entries(counts)
        .map(([pid, actualQty]) => {
          const p = state.products.find((x) => x.id === pid);
          if (!p) return null;
          return { productId: pid, nameAr: p.nameAr, systemQty: p.stock, actualQty, diff: actualQty - p.stock, cost: p.buyPrice };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      const varianceUnits = details.reduce((s, d) => s + d.diff, 0);
      const varianceValue = details.reduce((s, d) => s + d.diff * d.cost, 0);
      const number = `CNT-2026-${42 + state.stockCounts.length}`;

      updateState(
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
              createdBy: currentUser?.name || 'د. أحمد المنصور',
              details: details.map(({ productId, nameAr, systemQty, actualQty, diff }) => ({ productId, nameAr, systemQty, actualQty, diff })),
            },
            ...prev.stockCounts,
          ],
        }),
        { action: 'اعتماد جرد مخزني', module: 'الجرد', details: `${number} — ${details.length} صنف (فارق ${varianceUnits})`, severity: varianceUnits === 0 ? 'success' : 'warning' }
      );
      notify(t(`تم اعتماد الجرد ${number} وتسوية الكميات`, `Stock count ${number} applied`), 'success');
    },
    [state.products, state.stockCounts.length, currentUser, updateState, notify, t]
  );

  const recordReturn = useCallback(
    (kind: 'sale' | 'purchase', refInvoiceNumber: string, partyName: string, productId: string, qty: number, reason: string) => {
      const p = state.products.find((x) => x.id === productId);
      if (!p || qty <= 0) return;
      const amount = qty * (kind === 'sale' ? p.sellPrice : p.buyPrice);
      const number = `${kind === 'sale' ? 'SR' : 'PR'}-2026-${205 + state.returns.length}`;

      updateState(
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
              { id: uid('ret'), number, kind, refInvoiceNumber, partyName, date: todayISO(), productId, productName: p.nameAr, qty, amount, reason, createdBy: currentUser?.name || 'د. أحمد المنصور' },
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
                createdBy: currentUser?.name || 'د. أحمد المنصور',
              },
              ...prev.treasury,
            ],
          };
        },
        { action: kind === 'sale' ? 'تسجيل مرتجع مبيعات' : 'تسجيل مرتجع مشتريات', module: 'المرتجعات', details: `${number} — ${p.nameAr} (${qty})`, severity: 'warning' }
      );
      notify(t(`تم تسجيل المرتجع ${number} بنجاح`, `Return ${number} recorded`), 'success');
    },
    [state.products, state.returns.length, currentUser, updateState, notify, t]
  );

  const payCustomerDebt = useCallback(
    (customerId: string, amount: number) => {
      const cust = state.customers.find((c) => c.id === customerId);
      if (!cust || amount <= 0) return;
      const paid = Math.min(cust.balanceDue, amount);
      updateState(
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
                createdBy: currentUser?.name || 'د. أحمد المنصور',
              },
              ...prev.treasury,
            ],
          };
        },
        { action: 'تحصيل مديونية عميل', module: 'العملاء', details: `${cust.name} — ${paid.toFixed(2)} ج.م`, severity: 'success' }
      );
      notify(t('تم تحصيل الدفعة وإيداعها بالخزينة', 'Payment collected and added to treasury'), 'success');
    },
    [state.customers, currentUser, updateState, notify, t]
  );

  const paySupplierBalance = useCallback(
    (supplierId: string, amount: number) => {
      const sup = state.suppliers.find((s) => s.id === supplierId);
      if (!sup || amount <= 0) return;
      const paid = Math.min(sup.balanceDue, amount);
      updateState(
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
                createdBy: currentUser?.name || 'د. أحمد المنصور',
              },
              ...prev.treasury,
            ],
          };
        },
        { action: 'سداد دفعة مورد', module: 'الموردين', details: `${sup.name} — ${paid.toFixed(2)} ج.م`, severity: 'info' }
      );
      notify(t('تم سداد الدفعة للمورد بنجاح', 'Supplier payment recorded'), 'success');
    },
    [state.suppliers, currentUser, updateState, notify, t]
  );

  const closeShift = useCallback(
    (shiftId: string) => {
      const shift = state.shifts.find((s) => s.id === shiftId);
      if (!shift) return;
      updateState(
        (prev) => ({
          ...prev,
          shifts: prev.shifts.map((s) => (s.id === shiftId ? { ...s, status: 'closed', closedAt: nowTimestamp() } : s)),
        }),
        { action: 'إغلاق وردية', module: 'الورديات', details: `إغلاق جلسة ${shift.userName} (${shift.totalSales.toFixed(2)} ج.م)`, severity: 'info' }
      );
      notify(t(`تم إغلاق وردية ${shift.userName}`, `Closed shift for ${shift.userName}`), 'info');
    },
    [state.shifts, updateState, notify, t]
  );

  const openShift = useCallback(
    (openingCash: number) => {
      updateState(
        (prev) => ({
          ...prev,
          shifts: [
            {
              id: uid('shf'),
              userId: currentUser?.id || 'u-1',
              userName: currentUser?.name || 'د. أحمد المنصور',
              roleLabel: currentUser?.roleLabelAr || 'مدير النظام',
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
        { action: 'فتح وردية جديدة', module: 'الورديات', details: `عهدة افتتاحية ${openingCash.toFixed(2)} ج.م`, severity: 'success' }
      );
      notify(t('تم فتح وردية جديدة بنجاح', 'New shift opened'), 'success');
    },
    [currentUser, updateState, notify, t]
  );

  const holdCart = useCallback(
    (label: string, customerId: string, items: InvoiceItem[]) => {
      if (items.length === 0) return;
      updateState((prev) => ({
        ...prev,
        heldCarts: [{ id: uid('hc'), label, createdAt: nowTimeHHMM(), customerId, items }, ...prev.heldCarts],
      }));
      notify(t('تم تعليق الفاتورة مؤقتاً', 'Cart placed on hold'), 'info');
    },
    [updateState, notify, t]
  );

  const removeHeldCart = useCallback(
    (id: string) => {
      const target = state.heldCarts.find((h) => h.id === id);
      if (target) {
        updateState((prev) => ({ ...prev, heldCarts: prev.heldCarts.filter((h) => h.id !== id) }));
      }
      return target;
    },
    [state.heldCarts, updateState]
  );

  const saveStoreSettings = useCallback(
    (patch: Partial<StoreSettings>) => {
      updateState(
        (prev) => ({ ...prev, storeSettings: { ...prev.storeSettings, ...patch } }),
        { action: 'تحديث إعدادات المتجر', module: 'إعدادات المتجر', details: 'تم حفظ تعديلات بيانات الصيدلية', severity: 'info' }
      );
      notify(t('تم حفظ الإعدادات بنجاح', 'Settings saved successfully'), 'success');
    },
    [updateState, notify, t]
  );

  const upsertProduct = useCallback(
    (product: Omit<Product, 'id'> & { id?: string }) => {
      const isEdit = Boolean(product.id);
      updateState(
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
      notify(t(isEdit ? 'تم تحديث بيانات الصنف' : 'تمت إضافة الصنف بنجاح', isEdit ? 'Product updated' : 'Product added'), 'success');
    },
    [updateState, notify, t]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const target = state.products.find((p) => p.id === id);
      updateState(
        (prev) => ({ ...prev, products: prev.products.filter((p) => p.id !== id) }),
        { action: 'حذف صنف', module: 'الأصناف', details: target?.nameAr || id, severity: 'warning' }
      );
      notify(t('تم حذف الصنف', 'Product removed'), 'info');
    },
    [state.products, updateState, notify, t]
  );

  const resetDemoData = useCallback(() => {
    setState(INITIAL_PHARMACY_STATE);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_PHARMACY_STATE));
    notify(t('تمت استعادة البيانات الافتراضية', 'Demo data restored'), 'info');
  }, [notify, t]);

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<PharmacyState>;
        if (!parsed.products || !parsed.storeSettings) return false;
        setState({ ...INITIAL_PHARMACY_STATE, ...parsed });
        notify(t('تم استيراد النسخة الاحتياطية بنجاح', 'Backup imported successfully'), 'success');
        return true;
      } catch {
        notify(t('ملف النسخة الاحتياطية غير صالح', 'Invalid backup JSON file'), 'error');
        return false;
      }
    },
    [notify, t]
  );

  return (
    <AppContext.Provider
      value={{
        state,
        lang: ui.lang,
        theme: ui.theme,
        currentUser,
        activeView,
        navIntent,
        readNotificationIds: ui.readNotificationIds,
        toasts,
        setActiveView: guardedSetActiveView,
        navigateWithIntent,
        clearNavIntent,
        markNotificationRead,
        markAllNotificationsRead,
        resetReadNotifications,
        toggleLanguage,
        toggleTheme,
        loginAs,
        logout,
        notify,
        dismissToast,
        updateState,
        completeSale,
        createPurchase,
        createExpense,
        createTreasuryEntry,
        createStockVoucher,
        applyStockCount,
        recordReturn,
        payCustomerDebt,
        paySupplierBalance,
        closeShift,
        openShift,
        holdCart,
        removeHeldCart,
        saveStoreSettings,
        upsertProduct,
        deleteProduct,
        resetDemoData,
        importBackupJson,
        t,
        hasPermission,
        canAccessRole: currentUser?.role || 'cashier',
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};
