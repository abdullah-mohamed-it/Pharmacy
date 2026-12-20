import React, { useMemo, useState, useEffect } from 'react';
import * as Icons from 'lucide-react';
import {
  Bell,
  CalendarClock,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  PackageX,
  RotateCcw,
  Search,
  ShoppingCart,
  Sun,
  Globe,
  X,
  Command,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ALL_VIEWS_META, ALL_VIEW_IDS, NAV_GROUPS, QUICK_NAV_ITEMS } from '../../data/navConfig';
import { ViewId } from '../../types/pharmacy';
import { daysUntil } from '../../utils/format';
import { BrandLogo, Modal } from '../ui/DataPrimitives';

function renderIcon(name: string, className = 'w-4 h-4 shrink-0') {
  const IconComp = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[name];
  if (!IconComp) return <Icons.Circle className={className} />;
  return <IconComp className={className} />;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    lang,
    theme,
    currentUser,
    activeView,
    readNotificationIds,
    setActiveView,
    navigateWithIntent,
    markNotificationRead,
    markAllNotificationsRead,
    resetReadNotifications,
    toggleLanguage,
    toggleTheme,
    logout,
    hasPermission,
    t,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<'all' | 'stock' | 'expiry'>('all');
  const notifRef = React.useRef<HTMLDivElement>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    catalog: true,
    inventory: false,
    sales: false,
    purchases: false,
    expenses: false,
    reports: false,
    system: false,
  });
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  // Auto-expand the group containing the active view
  useEffect(() => {
    const parentGroup = NAV_GROUPS.find((g) => g.items.some((i) => i.id === activeView));
    if (parentGroup) {
      setOpenGroups((prev) => (prev[parentGroup.id] ? prev : { ...prev, [parentGroup.id]: true }));
    }
  }, [activeView]);

  // Global Ctrl+K / Cmd+K quick navigation palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close notifications dropdown on outside click or Escape
  useEffect(() => {
    if (!notifOpen) return;
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, [notifOpen]);

  const pendingRasdCount = useMemo(
    () => state.rasdAlerts.filter((a) => a.status === 'pending').length,
    [state.rasdAlerts]
  );

  const notifications = useMemo(() => {
    const threshold = state.storeSettings.nearExpiryDaysThreshold;
    const lowStock = state.products
      .filter((p) => p.stock <= p.minStock)
      .map((p) => {
        const key = `low-${p.id}-${p.stock}`;
        return {
          id: key,
          kind: 'stock' as const,
          productId: p.id,
          title: lang === 'ar' ? p.nameAr : p.nameEn,
          detail:
            p.stock === 0
              ? t('نفد من المخزون تماماً', 'Out of stock')
              : t(
                  `الرصيد منخفض: ${p.stock} / الحد الأدنى ${p.minStock}`,
                  `Low stock: ${p.stock} / min ${p.minStock}`
                ),
          barcode: p.barcode,
          isRead: readNotificationIds.includes(key),
        };
      });
    const nearExpiry = state.products
      .map((p) => ({ p, daysLeft: daysUntil(p.expiryDate) }))
      .filter((x) => x.daysLeft <= threshold)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .map(({ p, daysLeft }) => {
        const key = `exp-${p.id}-${p.expiryDate}`;
        return {
          id: key,
          kind: 'expiry' as const,
          productId: p.id,
          title: lang === 'ar' ? p.nameAr : p.nameEn,
          detail:
            daysLeft <= 0
              ? t(`منتهي الصلاحية · تشغيلة ${p.batchNumber}`, `Expired · batch ${p.batchNumber}`)
              : t(
                  `ينتهي خلال ${daysLeft} يوم · تشغيلة ${p.batchNumber}`,
                  `Expires in ${daysLeft}d · batch ${p.batchNumber}`
                ),
          barcode: p.barcode,
          isRead: readNotificationIds.includes(key),
        };
      });

    const all = [...nearExpiry, ...lowStock];
    const unreadCount = all.filter((n) => !n.isRead).length;
    return {
      lowStock,
      nearExpiry,
      total: all.length,
      unreadCount,
      all,
    };
  }, [state.products, state.storeSettings.nearExpiryDaysThreshold, readNotificationIds, lang, t]);

  const displayedNotifications =
    notifTab === 'stock'
      ? notifications.lowStock
      : notifTab === 'expiry'
      ? notifications.nearExpiry
      : notifications.all;

  const handleNotificationClick = (item: (typeof notifications.all)[number]) => {
    markNotificationRead(item.id);
    setNotifOpen(false);
    if (item.kind === 'stock') {
      navigateWithIntent('products', {
        search: item.barcode,
        productStatus: 'low',
        highlightProductId: item.productId,
      });
    } else {
      navigateWithIntent('near-expiry', {
        search: item.barcode,
        highlightProductId: item.productId,
      });
    }
  };

  const visibleGroups = useMemo(() => {
    const cfgMap = new Map(state.menuGroups.map((g) => [g.id, g]));
    return NAV_GROUPS.filter((g) => cfgMap.get(g.id)?.visible !== false)
      .sort((a, b) => (cfgMap.get(a.id)?.order ?? 99) - (cfgMap.get(b.id)?.order ?? 99))
      .map((g) => ({
        ...g,
        labelAr: cfgMap.get(g.id)?.labelAr || g.labelAr,
        labelEn: cfgMap.get(g.id)?.labelEn || g.labelEn,
        items: g.items.filter((it) => hasPermission(it.id)),
      }))
      .filter((g) => g.items.length > 0);
  }, [state.menuGroups, hasPermission]);

  const queryNorm = sidebarSearch.trim().toLowerCase();
  const filteredQuick = useMemo(
    () =>
      QUICK_NAV_ITEMS.filter(
        (it) =>
          hasPermission(it.id) &&
          (!queryNorm ||
            it.labelAr.toLowerCase().includes(queryNorm) ||
            it.labelEn.toLowerCase().includes(queryNorm))
      ),
    [hasPermission, queryNorm]
  );

  const filteredGroups = useMemo(
    () =>
      visibleGroups
        .map((g) => ({
          ...g,
          items: g.items.filter(
            (it) =>
              !queryNorm ||
              it.labelAr.toLowerCase().includes(queryNorm) ||
              it.labelEn.toLowerCase().includes(queryNorm) ||
              g.labelAr.toLowerCase().includes(queryNorm) ||
              g.labelEn.toLowerCase().includes(queryNorm)
          ),
        }))
        .filter((g) => g.items.length > 0),
    [visibleGroups, queryNorm]
  );

  const go = (view: ViewId) => {
    setActiveView(view);
    setMobileOpen(false);
    setCmdOpen(false);
    setCmdQuery('');
  };

  const activeMeta = ALL_VIEWS_META[activeView];
  const openShiftsCount = state.shifts.filter((s) => s.status === 'open').length;

  const cmdMatches = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const screens = ALL_VIEW_IDS.filter((id) => hasPermission(id))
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
      ? state.products
          .filter(
            (p) =>
              p.nameAr.toLowerCase().includes(q) ||
              p.nameEn.toLowerCase().includes(q) ||
              p.barcode.includes(q)
          )
          .slice(0, 5)
      : [];
    return { screens, meds };
  }, [cmdQuery, hasPermission, state.products]);

  const getGroupBadgeCount = (groupId: string) => {
    if (groupId === 'catalog') return notifications.nearExpiry.length;
    if (groupId === 'inventory') return notifications.lowStock.length;
    return 0;
  };

  const CollapseArrow = collapsed
    ? lang === 'ar'
      ? ChevronLeft
      : ChevronRight
    : lang === 'ar'
    ? ChevronRight
    : ChevronLeft;

  const SidebarContent = (isDrawer: boolean) => {
    const isCollapsed = collapsed && !isDrawer;
    return (
      <div className="relative flex flex-col h-full bg-gradient-to-b from-[#041438] via-[#061A4D] to-[#081F57] text-white select-none">
        {/* Top Brand Area */}
        <div
          className={`${isCollapsed ? 'px-2 py-4 justify-center' : 'px-4 py-4 justify-between'} flex items-center gap-2 border-b border-white/10 shrink-0`}
        >
          <button
            type="button"
            onClick={() => go('dashboard')}
            title="ARTech"
            className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3 min-w-0'} text-start cursor-pointer group`}
          >
            {isCollapsed ? (
              <div className="w-[58px] h-10 rounded-xl bg-gradient-to-br from-white via-[#F5FAFF] to-[#E3F1FF] ring-1 ring-[#00B8FF]/35 shadow-[0_4px_14px_rgba(0,184,255,0.22)] flex items-center justify-center px-1.5 py-1 shrink-0 transition-transform duration-150 group-hover:scale-[1.03]">
                <BrandLogo size="badge" onLightSurface className="h-6 w-auto max-w-[46px]" />
              </div>
            ) : (
              <div className="h-11 px-2.5 py-1.5 rounded-xl bg-gradient-to-br from-white via-[#F5FAFF] to-[#E3F1FF] ring-1 ring-[#00B8FF]/35 shadow-[0_4px_16px_rgba(0,184,255,0.22)] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-[1.02]">
                <BrandLogo size="badge" onLightSurface className="h-7 w-auto max-w-[66px]" />
              </div>
            )}
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="text-[15px] font-bold tracking-tight text-white leading-tight truncate">
                  ARTech
                </div>
                <div className="text-[11px] font-medium text-[#7DD3FC] truncate mt-0.5">
                  {t('نظام إدارة الصيدلية', 'Pharmacy ERP')}
                </div>
              </div>
            )}
          </button>
          {isDrawer && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t('إغلاق القائمة', 'Close menu')}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sidebar search (expanded only) */}
        {!isCollapsed && (
          <div className="px-3.5 py-3 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7DD3FC]/70 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="search"
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                placeholder={t('بحث في القائمة...', 'Search menu...')}
                className="w-full ps-8 pe-3 py-2 text-xs rounded-xl border border-white/15 bg-white/[0.06] text-white placeholder:text-white/45 focus:border-[#00B8FF] focus:bg-white/[0.1] transition-colors"
              />
            </div>
          </div>
        )}

        {/* Navigation scroll list */}
        <nav
          aria-label={t('القائمة الرئيسية', 'Main navigation')}
          className={`flex-1 overflow-y-auto ${
            isCollapsed ? 'px-2.5 py-3 space-y-2' : 'px-3 py-2 space-y-1.5'
          } pb-4`}
        >
          {/* Quick Links */}
          {filteredQuick.map((item) => {
            const active = activeView === item.id;
            const badge = item.id === 'rasd-alerts' ? pendingRasdCount : 0;

            if (isCollapsed) {
              return (
                <button
                  key={item.id}
                  type="button"
                  title={t(item.labelAr, item.labelEn)}
                  onClick={() => go(item.id)}
                  className={`relative mx-auto w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-150 cursor-pointer ${
                    active
                      ? 'bg-[#0066FF] text-[#38E1FF] shadow-lg shadow-[#0066FF]/40'
                      : 'text-[#B8C7E8] hover:bg-white/10 hover:text-[#38E1FF]'
                  }`}
                >
                  {renderIcon(item.icon, 'w-5 h-5 shrink-0')}
                  {badge > 0 && (
                    <span className="absolute -top-0.5 -start-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00B8FF] text-[#061A4D] text-[10px] font-bold font-data flex items-center justify-center shadow">
                      {badge}
                    </span>
                  )}
                </button>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#0066FF] text-white shadow-lg shadow-[#0066FF]/35'
                    : 'text-[#E1ECFF] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {renderIcon(item.icon, `w-[18px] h-[18px] shrink-0 ${active ? 'text-[#7CE8FF]' : 'text-[#00B8FF]'}`)}
                  <span className="truncate">{t(item.labelAr, item.labelEn)}</span>
                </span>
                {badge > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#00B8FF] text-[#061A4D] text-[11px] font-bold font-data flex items-center justify-center shrink-0">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Divider between quick items and collapsible groups */}
          <div className="my-3 border-t border-white/10" />

          {/* Groups */}
          {filteredGroups.map((group) => {
            const isOpen = Boolean(queryNorm) || Boolean(openGroups[group.id]);
            const hasActiveChild = group.items.some((it) => it.id === activeView);
            const collapsedBadge = getGroupBadgeCount(group.id);

            if (isCollapsed) {
              return (
                <button
                  key={group.id}
                  type="button"
                  title={t(group.labelAr, group.labelEn)}
                  onClick={() => {
                    setCollapsed(false);
                    setOpenGroups((prev) => ({ ...prev, [group.id]: true }));
                  }}
                  className={`relative mx-auto w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-150 cursor-pointer ${
                    hasActiveChild
                      ? 'bg-[#0066FF] text-[#38E1FF] shadow-lg shadow-[#0066FF]/40'
                      : 'text-[#B8C7E8] hover:bg-white/10 hover:text-[#38E1FF]'
                  }`}
                >
                  {renderIcon(group.icon, 'w-5 h-5 shrink-0')}
                  {collapsedBadge > 0 && (
                    <span className="absolute -top-0.5 -start-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00B8FF] text-[#061A4D] text-[10px] font-bold font-data flex items-center justify-center shadow">
                      {collapsedBadge}
                    </span>
                  )}
                </button>
              );
            }

            return (
              <div key={group.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all duration-150 cursor-pointer border ${
                    isOpen || hasActiveChild
                      ? 'bg-[#0057D9]/25 border-[#0094FF]/45 text-white'
                      : 'border-transparent text-[#E1ECFF] hover:bg-white/[0.06] hover:border-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {renderIcon(group.icon, 'w-[18px] h-[18px] text-[#00C8FF] shrink-0')}
                    <span className="truncate">{t(group.labelAr, group.labelEn)}</span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-data text-[#93C5FD]">{group.items.length}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#93C5FD] transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                {isOpen && (
                  <div className="mt-1 ms-3 ps-3 border-s border-[#0094FF]/30 space-y-1 py-0.5">
                    {group.items.map((item) => {
                      const active = activeView === item.id;
                      return (
                        <button
                          key={`${group.id}-${item.id}`}
                          type="button"
                          onClick={() => go(item.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${
                            active
                              ? 'bg-[#0066FF] text-white shadow-lg shadow-[#0066FF]/35'
                              : 'text-[#C8DAFF] hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          {renderIcon(
                            item.icon,
                            `w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#00B8FF]'}`
                          )}
                          <span className="truncate">{t(item.labelAr, item.labelEn)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom User Card */}
        <div className="p-3 border-t border-white/10 shrink-0">
          <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'} gap-2`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#0066FF] text-white text-xs font-bold flex items-center justify-center shrink-0 shadow">
                {currentUser?.initials || 'AR'}
              </div>
              {!isCollapsed && (
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {currentUser?.name}
                  </div>
                  <div className="text-[11px] text-[#7DD3FC] truncate">
                    {t(currentUser?.roleLabelAr || '', currentUser?.roleLabelEn || '')}
                  </div>
                </div>
              )}
            </div>
            {!isCollapsed && (
              <button
                type="button"
                onClick={logout}
                title={t('تسجيل الخروج', 'Sign out')}
                aria-label={t('تسجيل الخروج', 'Sign out')}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#FFB4AB] hover:bg-[#BA1A1A]/30 transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F4F6FC] dark:bg-[#0F131D]">
      {/* Desktop Deep-Navy Sidebar with Floating Circular Collapse Toggle */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen z-40 transition-[width] duration-150 no-print ${
          collapsed ? 'w-[78px]' : 'w-[276px]'
        }`}
      >
        {SidebarContent(false)}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? t('توسيع القائمة', 'Expand menu') : t('طي القائمة', 'Collapse menu')}
          className="absolute top-6 -end-3.5 w-7 h-7 rounded-full bg-white dark:bg-[#1D2230] text-[#061A4D] dark:text-[#E1E2ED] border border-[#DFE2F3] dark:border-[#323747] shadow-md flex items-center justify-center hover:bg-[#E4F3FF] dark:hover:bg-[#272C3B] transition-colors cursor-pointer z-50"
        >
          <CollapseArrow className="w-4 h-4" />
        </button>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-[#061A4D]/60 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <div className="relative w-[280px] max-w-[85vw] h-full shadow-2xl animate-fade-in">
            {SidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white/95 dark:bg-[#161B26]/95 backdrop-blur border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t('فتح القائمة', 'Open menu')}
              className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center border border-[#DFE2F3] dark:border-[#323747] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                {t(activeMeta.labelAr, activeMeta.labelEn)}
              </div>
              <div className="text-[11px] text-[#737686] dark:text-[#8D90A0] truncate hidden sm:block">
                {t(activeMeta.groupAr, activeMeta.groupEn)} · {state.storeSettings.branchName} ·{' '}
                <button
                  type="button"
                  onClick={() => go('shifts')}
                  className={`font-semibold hover:underline cursor-pointer ${
                    openShiftsCount > 0
                      ? 'text-[#0F7A43] dark:text-[#6EE7B7]'
                      : 'text-[#A14A05] dark:text-[#FCD34D]'
                  }`}
                >
                  <span className="font-data">{openShiftsCount}</span> {t('وردية نشطة', 'active shifts')}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-[#F4F6FC] dark:bg-[#0F131D] text-[#737686] dark:text-[#8D90A0] hover:text-[#191B23] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t('انتقال سريع...', 'Quick jump...')}</span>
              <kbd className="inline-flex items-center gap-0.5 text-[10px] font-data px-1.5 py-0.5 rounded bg-white dark:bg-[#1D2230] border border-[#DFE2F3] dark:border-[#323747]">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </button>

            {activeView !== 'pos' && hasPermission('pos') && (
              <button
                type="button"
                onClick={() => go('pos')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0057D9] hover:bg-[#0041A7] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('نقطة البيع', 'POS')}</span>
              </button>
            )}

            {/* Notifications Bell Dropdown with Read / Unread & Mark All Read */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={t('إشعارات الرصيد والصلاحية', 'Stock & Expiry Notifications')}
                className="relative w-9 h-9 rounded-lg flex items-center justify-center border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors shrink-0 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {notifications.unreadCount > 0 && (
                  <span className="absolute -top-1.5 -end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#BA1A1A] text-white text-[10px] font-bold font-data flex items-center justify-center shadow-sm">
                    {notifications.unreadCount > 99 ? '99+' : notifications.unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed sm:absolute top-16 sm:top-full sm:mt-2 inset-x-3 sm:inset-x-auto sm:end-0 sm:w-[380px] bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-2xl shadow-2xl z-50 overflow-hidden animate-fade-in">
                  <div className="px-4 py-3 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
                        {t('إشعارات الرصيد والصلاحية', 'Stock & Expiry Alerts')}
                      </h3>
                      <p className="text-[11px] text-[#737686] dark:text-[#8D90A0]">
                        {notifications.unreadCount > 0
                          ? t(`${notifications.unreadCount} غير مقروء من ${notifications.total}`, `${notifications.unreadCount} unread of ${notifications.total}`)
                          : t('تمت قراءة جميع الإشعارات', 'All alerts marked read')}
                      </p>
                    </div>
                    {notifications.unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => markAllNotificationsRead(notifications.all.map((n) => n.id))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg text-[#0057D9] dark:text-[#84CFFF] hover:bg-[#0057D9]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>{t('تحديد الكل كمقروء', 'Mark all read')}</span>
                      </button>
                    ) : (
                      notifications.total > 0 && (
                        <button
                          type="button"
                          onClick={resetReadNotifications}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg text-[#737686] dark:text-[#8D90A0] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{t('إعادة تعيين', 'Reset')}</span>
                        </button>
                      )
                    )}
                  </div>

                  {/* Filter Tabs */}
                  <div className="px-3 py-2 bg-[#F4F6FC] dark:bg-[#0F131D] border-b border-[#DFE2F3] dark:border-[#272C3B] grid grid-cols-3 gap-1">
                    {[
                      { id: 'all' as const, label: `${t('الكل', 'All')} (${notifications.total})` },
                      { id: 'stock' as const, label: `${t('الرصيد', 'Stock')} (${notifications.lowStock.length})` },
                      { id: 'expiry' as const, label: `${t('الصلاحية', 'Expiry')} (${notifications.nearExpiry.length})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setNotifTab(tab.id)}
                        className={`px-2 py-1.5 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer truncate ${
                          notifTab === tab.id
                            ? 'bg-white dark:bg-[#1D2230] text-[#0057D9] dark:text-[#84CFFF] shadow-sm'
                            : 'text-[#424654] dark:text-[#C3C6D7] hover:text-[#191B23] dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* List */}
                  <div className="max-h-[320px] overflow-y-auto divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
                    {displayedNotifications.length === 0 ? (
                      <div className="py-10 px-4 text-center text-xs text-[#737686]">
                        {t('لا توجد تنبيهات في هذا القسم حالياً', 'No active alerts in this section')}
                      </div>
                    ) : (
                      displayedNotifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleNotificationClick(n)}
                          className={`w-full px-4 py-3 flex items-start gap-3 text-start hover:bg-[#F4F6FC] dark:hover:bg-[#1D2230] transition-colors cursor-pointer ${
                            !n.isRead ? 'bg-[#0057D9]/[0.04] dark:bg-[#0057D9]/10' : 'opacity-70'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                              n.kind === 'expiry'
                                ? 'bg-[#BA1A1A]/10 text-[#BA1A1A] dark:bg-[#BA1A1A]/25 dark:text-[#FFB4AB]'
                                : 'bg-[#A14A05]/10 text-[#A14A05] dark:bg-[#A14A05]/25 dark:text-[#FCD34D]'
                            }`}
                          >
                            {n.kind === 'expiry' ? (
                              <CalendarClock className="w-4 h-4" />
                            ) : (
                              <PackageX className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {!n.isRead && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#0057D9] shrink-0" aria-hidden="true" />
                                )}
                                <span className="text-xs font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                                  {n.title}
                                </span>
                              </div>
                              <span
                                className={`text-[10px] font-semibold shrink-0 ${
                                  n.isRead
                                    ? 'text-[#737686] dark:text-[#8D90A0]'
                                    : 'text-[#0057D9] dark:text-[#84CFFF]'
                                }`}
                              >
                                {n.isRead ? t('مقروء', 'Read') : t('جديد', 'New')}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#424654] dark:text-[#C3C6D7] mt-0.5">
                              {n.detail}
                            </div>
                          </div>
                          {lang === 'ar' ? (
                            <ArrowLeft className="w-3.5 h-3.5 text-[#737686] shrink-0 mt-1" />
                          ) : (
                            <ArrowRight className="w-3.5 h-3.5 text-[#737686] shrink-0 mt-1" />
                          )}
                        </button>
                      ))
                    )}
                  </div>

                  {/* Quick Footer Actions */}
                  <div className="px-3 py-2.5 bg-[#F4F6FC] dark:bg-[#0F131D] border-t border-[#DFE2F3] dark:border-[#272C3B] grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigateWithIntent('products', { productStatus: 'low', search: '' });
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9] cursor-pointer"
                    >
                      {t('كل النواقص', 'All Low Stock')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        go('near-expiry');
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9] cursor-pointer"
                    >
                      {t('قريب الانتهاء', 'Near Expiry')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={t('تبديل اللغة', 'Switch language')}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'EN' : 'ع'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('تبديل الوضع الليلي', 'Toggle dark mode')}
              className="w-9 h-9 rounded-lg flex items-center justify-center border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto min-w-0 animate-fade-in">
          {children}
        </main>
      </div>

      {/* Quick Jump Command Palette */}
      <Modal
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        title={t('الانتقال السريع والبحث الشامل', 'Quick Navigation & Search')}
        subtitle={t('ابحث عن أي شاشة أو صنف بالاسم أو الباركود', 'Find any module or medicine by name or barcode')}
        size="md"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#737686] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="search"
              autoFocus
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder={t('اكتب مثلاً: تقرير الأرباح، الجرد، بانادول...', 'Try: Profit Report, Stock Count, Panadol...')}
              className="w-full ps-9 pe-3 py-2.5 text-sm rounded-lg border border-[#C3C6D7] dark:border-[#323747] bg-[#F4F6FC] dark:bg-[#0F131D] text-[#191B23] dark:text-[#E1E2ED]"
            />
          </div>

          {cmdMatches.meds.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#737686] mb-2">{t('الأصناف المطابقة', 'Matching Products')}</div>
              <div className="divide-y divide-[#EDEDF8] dark:divide-[#272C3B] border border-[#DFE2F3] dark:border-[#272C3B] rounded-lg overflow-hidden">
                {cmdMatches.meds.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => go('products')}
                    className="w-full flex items-center justify-between px-3 py-2 text-start text-xs hover:bg-[#F2F3FE] dark:hover:bg-[#1D2230] cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold text-[#191B23] dark:text-[#E1E2ED]">{m.nameAr}</div>
                      <div className="text-[11px] font-data text-[#737686]">{m.barcode}</div>
                    </div>
                    <span className="font-data font-bold text-[#0057D9] dark:text-[#84CFFF]">
                      {m.stock} {t('عبوة', 'qty')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="text-xs font-semibold text-[#737686] mb-2">{t('الشاشات والوحدات', 'Modules & Views')}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {cmdMatches.screens.map((id) => {
                const m = ALL_VIEWS_META[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => go(id)}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-start text-xs border border-[#DFE2F3] dark:border-[#272C3B] hover:border-[#0057D9]/40 hover:bg-[#F2F3FE] dark:hover:bg-[#1D2230] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#191B23] dark:text-[#E1E2ED] truncate">{t(m.labelAr, m.labelEn)}</div>
                      <div className="text-[10px] text-[#737686] truncate">{t(m.groupAr, m.groupEn)}</div>
                    </div>
                    {lang === 'ar' ? (
                      <ArrowLeft className="w-3.5 h-3.5 text-[#737686] shrink-0" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5 text-[#737686] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};
