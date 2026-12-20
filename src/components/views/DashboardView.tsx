import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Banknote,
  CalendarClock,
  CalendarRange,
  PackagePlus,
  PackageX,
  Plus,
  ReceiptText,
  ShoppingCart,
  TrendingUp,
  Wallet,
  BarChart3,
  Clock,
  Radar,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HOURLY_TRAFFIC_BASELINE, WEEKLY_SALES_BASELINE } from '../../data/seedData';
import { daysUntil, formatMoney, formatNumber, todayISO } from '../../utils/format';
import {
  KpiCard,
  Modal,
  StatusLabel,
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../ui/DataPrimitives';

const CHART_COLORS = ['#0057D9', '#007FB2', '#0F7A43', '#A14A05', '#6366F1', '#061A4D'];

export const DashboardView: React.FC = () => {
  const {
    state,
    lang,
    theme,
    currentUser,
    setActiveView,
    closeShift,
    openShift,
    createExpense,
    t,
  } = useApp();

  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [openingCash, setOpeningCash] = useState('1500');
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expCategory, setExpCategory] = useState('إيجار ومرافق');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  const today = todayISO();

  const metrics = useMemo(() => {
    const todayInvoices = state.sales.filter((s) => s.date === today);
    const todaySales = todayInvoices.reduce((s, inv) => s + inv.total, 0);
    const todayProfitGross = todayInvoices.reduce((s, inv) => s + inv.profit, 0);
    const todayExpenses = state.expenses.filter((e) => e.date === today).reduce((s, e) => s + e.amount, 0);
    const netProfitToday = todayProfitGross - todayExpenses;
    const avgTicket = todayInvoices.length ? todaySales / todayInvoices.length : 0;
    const monthSales = state.sales.reduce((s, inv) => s + inv.total, 0) + 478400;
    const lowStock = state.products.filter((p) => p.stock <= p.minStock);
    const nearExpiry = state.products.filter((p) => daysUntil(p.expiryDate) <= state.storeSettings.nearExpiryDaysThreshold);
    const openShifts = state.shifts.filter((s) => s.status === 'open');
    const pendingRasd = state.rasdAlerts.filter((a) => a.status === 'pending');

    return {
      todayInvoicesCount: todayInvoices.length,
      todaySales,
      netProfitToday,
      todayExpenses,
      todayExpensesCount: state.expenses.filter((e) => e.date === today).length,
      avgTicket,
      marginPercent: todaySales > 0 ? (netProfitToday / todaySales) * 100 : 0,
      monthSales,
      lowStock,
      nearExpiry,
      openShifts,
      pendingRasd,
    };
  }, [state.sales, state.expenses, state.products, state.shifts, state.rasdAlerts, state.storeSettings.nearExpiryDaysThreshold, today]);

  const weeklyChartData = useMemo(
    () => [
      ...WEEKLY_SALES_BASELINE.map((d) => ({
        name: lang === 'ar' ? d.dayAr : d.dayEn,
        sales: d.sales,
        profit: d.profit,
      })),
      {
        name: lang === 'ar' ? 'اليوم (مباشر)' : 'Today (Live)',
        sales: Math.max(metrics.todaySales, 2244),
        profit: Math.max(metrics.netProfitToday, 477),
      },
    ],
    [lang, metrics.todaySales, metrics.netProfitToday]
  );

  const categoryDistribution = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of state.sales) {
      for (const item of inv.items) {
        const prod = state.products.find((p) => p.id === item.productId);
        const cat = state.categories.find((c) => c.id === prod?.categoryId);
        const label = cat ? (lang === 'ar' ? cat.nameAr : cat.nameEn) : t('أخرى', 'Other');
        map.set(label, (map.get(label) || 0) + item.unitPrice * item.qty - item.discount);
      }
    }
    return [...map.entries()].map(([name, value]) => ({ name, value: Math.round(value) }));
  }, [state.sales, state.products, state.categories, lang, t]);

  const axisColor = theme === 'dark' ? '#8D90A0' : '#737686';
  const gridColor = theme === 'dark' ? '#272C3B' : '#EDEDF8';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#1D2230' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#323747' : '#DFE2F3',
    borderRadius: 10,
    fontSize: 12,
    color: theme === 'dark' ? '#E1E2ED' : '#191B23',
  };

  const handleQuickExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expAmount);
    if (!expDesc.trim() || !amt || amt <= 0) return;
    createExpense(expCategory, expDesc.trim(), amt);
    setExpDesc('');
    setExpAmount('');
    setExpenseModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <section className="rounded-2xl bg-gradient-to-l from-[#061A4D] via-[#003484] to-[#0057D9] text-white p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 12% 20%, #00B8FF 0%, transparent 45%)',
          }}
        />
        <div className="relative space-y-1.5 min-w-0">
          <div className="text-xs font-semibold text-white/80">
            {state.storeSettings.storeNameAr} · {state.storeSettings.branchName}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t(`مساء الخير، ${currentUser?.name || 'د. أحمد المنصور'}`, `Welcome back, ${currentUser?.name || 'Dr. Ahmed'}`)}
          </h1>
          <p className="text-xs sm:text-sm text-white/80">
            {t(
              `السبت، 19 ديسمبر 2026 · رصيد الخزينة الحالي ${formatMoney(state.treasuryBalance, 'ar')}`,
              `Saturday, Dec 19, 2026 · Current treasury balance ${formatMoney(state.treasuryBalance, 'en')}`
            )}
          </p>
        </div>
        <div className="relative flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('pos')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl bg-white text-[#061A4D] hover:bg-[#E4F3FF] transition-colors cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{t('فتح شاشة البيع', 'Open POS')}</span>
          </button>
          <button
            type="button"
            onClick={() => setShiftModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 transition-colors cursor-pointer"
          >
            <Clock className="w-4 h-4" />
            <span>{t('فتح وردية', 'New Shift')}</span>
          </button>
        </div>
      </section>

      {/* Quick Actions Bar */}
      <section aria-label={t('إجراءات سريعة', 'Quick actions')} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: t('بيع جديد', 'New Sale'), icon: <ShoppingCart className="w-4 h-4" />, onClick: () => setActiveView('pos') },
          { label: t('إضافة صنف', 'Add Product'), icon: <PackagePlus className="w-4 h-4" />, onClick: () => setActiveView('products') },
          { label: t('فاتورة شراء', 'Purchase'), icon: <Plus className="w-4 h-4" />, onClick: () => setActiveView('purchases') },
          { label: t('تسجيل مصروف', 'Add Expense'), icon: <Banknote className="w-4 h-4" />, onClick: () => setExpenseModalOpen(true) },
          { label: t('سجل الفواتير', 'Invoices'), icon: <ReceiptText className="w-4 h-4" />, onClick: () => setActiveView('sales') },
          { label: t('التقارير والتحليلات', 'Analytics'), icon: <BarChart3 className="w-4 h-4" />, onClick: () => setActiveView('reports') },
        ].map((qa) => (
          <button
            key={qa.label}
            type="button"
            onClick={qa.onClick}
            className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] text-xs sm:text-sm font-semibold text-[#191B23] dark:text-[#E1E2ED] hover:border-[#0057D9]/50 hover:text-[#0057D9] dark:hover:text-[#84CFFF] transition-colors cursor-pointer"
          >
            {qa.icon}
            <span className="truncate">{qa.label}</span>
          </button>
        ))}
      </section>

      {/* 7 Executive KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={t('مبيعات اليوم', "Today's Sales")}
          value={formatMoney(metrics.todaySales, lang)}
          sub={t(`${metrics.todayInvoicesCount} فاتورة مسجلة اليوم`, `${metrics.todayInvoicesCount} invoices today`)}
          icon={<Banknote className="w-5 h-5" />}
          tone="blue"
          onClick={() => setActiveView('sales')}
        />
        <KpiCard
          label={t('صافي ربح اليوم بعد المصروفات', 'Net Profit Today')}
          value={formatMoney(metrics.netProfitToday, lang)}
          sub={t(`هامش صافي ${metrics.marginPercent.toFixed(1)}%`, `Net margin ${metrics.marginPercent.toFixed(1)}%`)}
          icon={<TrendingUp className="w-5 h-5" />}
          tone="green"
          onClick={() => setActiveView('reports-profits')}
        />
        <KpiCard
          label={t('متوسط قيمة الفاتورة', 'Average Ticket')}
          value={formatMoney(metrics.avgTicket, lang)}
          sub={t('مقارنة بآخر جلسات اليوم', 'Live across today invoices')}
          icon={<ReceiptText className="w-5 h-5" />}
          tone="cyan"
        />
        <KpiCard
          label={t('مصروفات اليوم', "Today's Expenses")}
          value={formatMoney(metrics.todayExpenses, lang)}
          sub={t(`${metrics.todayExpensesCount} بند مسجل`, `${metrics.todayExpensesCount} expense items`)}
          icon={<Wallet className="w-5 h-5" />}
          tone="amber"
          onClick={() => setActiveView('expenses')}
        />
        <KpiCard
          label={t('مبيعات الشهر (التراكمي)', 'Monthly Sales')}
          value={formatMoney(metrics.monthSales, lang)}
          sub={t('ديسمبر 2026 — الفرع الرئيسي', 'December 2026 — Main branch')}
          icon={<CalendarRange className="w-5 h-5" />}
          tone="navy"
          onClick={() => setActiveView('reports')}
        />
        <KpiCard
          label={t('أصناف منخفضة المخزون', 'Low Stock Items')}
          value={`${formatNumber(metrics.lowStock.length)} ${t('صنف', 'items')}`}
          sub={t('تحتاج طلب توريد عاجل', 'Needs urgent reorder')}
          icon={<PackageX className="w-5 h-5" />}
          tone="red"
          onClick={() => setActiveView('products')}
        />
        <KpiCard
          label={t('قريبة الانتهاء الصلاحية', 'Near Expiry Batches')}
          value={`${formatNumber(metrics.nearExpiry.length)} ${t('دُفعة', 'batches')}`}
          sub={t(`خلال ${state.storeSettings.nearExpiryDaysThreshold} يوماً`, `Within ${state.storeSettings.nearExpiryDaysThreshold} days`)}
          icon={<CalendarClock className="w-5 h-5" />}
          tone="amber"
          onClick={() => setActiveView('near-expiry')}
        />
        <KpiCard
          label={t('تبليغات رصد النشطة', 'Pending Rasd Alerts')}
          value={`${formatNumber(metrics.pendingRasd.length)} ${t('تبليغ', 'alerts')}`}
          sub={t('تتبع ومراجعة هيئة الدواء', 'Regulatory batch tracking')}
          icon={<Radar className="w-5 h-5" />}
          tone="red"
          onClick={() => setActiveView('rasd-alerts')}
        />
      </section>

      {/* Interactive Recharts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className={`${cardCls} p-5 lg:col-span-2`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {t('حركة المبيعات وصافي الأرباح (الأسبوع الحالي)', 'Weekly Sales & Profit Trend')}
              </h2>
              <p className="text-xs text-[#737686] dark:text-[#8D90A0]">
                {t('محدث لحظياً مع فواتير شاشة البيع', 'Synced live with POS transactions')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('reports')}
              className="text-xs font-semibold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer"
            >
              {t('عرض التحليلات الكاملة', 'Full analytics')}
            </button>
          </div>
          <div className="h-[260px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0057D9" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0057D9" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F7A43" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0F7A43" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={50} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name={t('المبيعات', 'Sales')}
                  stroke="#0057D9"
                  strokeWidth={2.5}
                  fill="url(#salesGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name={t('الأرباح', 'Profit')}
                  stroke="#0F7A43"
                  strokeWidth={2}
                  fill="url(#profitGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${cardCls} p-5 flex flex-col`}>
          <h2 className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
            {t('توزيع المبيعات حسب التصنيف', 'Sales by Category')}
          </h2>
          <p className="text-xs text-[#737686] dark:text-[#8D90A0] mb-3">
            {t('نسبة مساهمة كل قسم في الإيرادات', 'Revenue share per category')}
          </p>
          <div className="h-[190px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {categoryDistribution.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5 text-xs">
            {categoryDistribution.slice(0, 4).map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  <span className="truncate text-[#424654] dark:text-[#C3C6D7]">{item.name}</span>
                </span>
                <span className="font-data font-semibold text-[#191B23] dark:text-[#E1E2ED]">
                  {formatMoney(item.value, lang)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Hourly Traffic + Open Shifts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className={`${cardCls} p-5`}>
          <h2 className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
            {t('ذروة المبيعات بالساعة', 'Hourly Sales Traffic')}
          </h2>
          <p className="text-xs text-[#737686] dark:text-[#8D90A0] mb-4">
            {t('أكثر الفترات نشاطاً داخل الصيدلية', 'Peak pharmacy operating hours')}
          </p>
          <div className="h-[210px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={HOURLY_TRAFFIC_BASELINE}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="hour" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="sales" name={t('المبيعات', 'Sales')} fill="#007FB2" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${cardCls} lg:col-span-2 overflow-hidden`}>
          <div className="px-5 py-4 flex items-center justify-between border-b border-[#DFE2F3] dark:border-[#272C3B]">
            <div>
              <h2 className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {t('الجلسات المفتوحة حالياً', 'Active Shifts')}
              </h2>
              <p className="text-xs text-[#737686] dark:text-[#8D90A0]">
                {metrics.openShifts.length} {t('جلسة نشطة الآن', 'sessions currently open')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('reports-shifts')}
              className="text-xs font-semibold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer"
            >
              {t('سجل الورديات', 'View all shifts')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr>
                  <th className={tableThCls}>{t('المستخدم', 'User')}</th>
                  <th className={tableThCls}>{t('وقت الفتح', 'Opened At')}</th>
                  <th className={tableThCls}>{t('عدد الفواتير', 'Invoices')}</th>
                  <th className={tableThCls}>{t('إجمالي المبيعات', 'Total Sales')}</th>
                  <th className={tableThCls}>{t('الإجراء', 'Action')}</th>
                </tr>
              </thead>
              <tbody>
                {metrics.openShifts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-[#737686]">
                      {t('لا توجد ورديات مفتوحة حالياً', 'No open shifts right now')}
                    </td>
                  </tr>
                ) : (
                  metrics.openShifts.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F4F6FC]/60 dark:hover:bg-[#1D2230]/60 transition-colors">
                      <td className={tableTdCls}>
                        <div className="font-semibold">{s.userName}</div>
                        <div className="text-xs text-[#737686]">{s.roleLabel}</div>
                      </td>
                      <td className={`${tableTdCls} font-data text-xs`}>{s.openedAt}</td>
                      <td className={`${tableTdCls} font-data font-semibold`}>{s.invoicesCount}</td>
                      <td className={`${tableTdCls} font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]`}>
                        {formatMoney(s.totalSales, lang)}
                      </td>
                      <td className={tableTdCls}>
                        <button
                          type="button"
                          onClick={() => closeShift(s.id)}
                          className={`${btnDangerCls} px-3 py-1.5 text-xs`}
                        >
                          {t('إغلاق الجلسة', 'Close Shift')}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Alerts & Activity Split */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Low Stock Alert Table */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-4 flex items-center justify-between border-b border-[#DFE2F3] dark:border-[#272C3B]">
            <h2 className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
              {t('أصناف منخفضة المخزون', 'Low Stock Alerts')}
            </h2>
            <button
              type="button"
              onClick={() => setActiveView('purchases')}
              className="text-xs font-semibold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer"
            >
              {t('إنشاء طلب توريد', 'Order Stock')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>{t('اسم الصنف', 'Product')}</th>
                  <th className={tableThCls}>{t('المتاح / الأدنى', 'Stock / Min')}</th>
                  <th className={tableThCls}>{t('الحالة', 'Status')}</th>
                </tr>
              </thead>
              <tbody>
                {metrics.lowStock.slice(0, 5).map((p) => (
                  <tr key={p.id}>
                    <td className={tableTdCls}>
                      <div className="font-semibold text-sm">{p.nameAr}</div>
                      <div className="text-xs font-data text-[#737686]">{p.barcode}</div>
                    </td>
                    <td className={`${tableTdCls} font-data font-bold`}>
                      {p.stock} / {p.minStock}
                    </td>
                    <td className={tableTdCls}>
                      <StatusLabel
                        tone={p.stock === 0 ? 'danger' : 'warning'}
                        label={p.stock === 0 ? t('نفد', 'Out of stock') : t('منخفض', 'Low stock')}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Near Expiry Alert Table */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="px-5 py-4 flex items-center justify-between border-b border-[#DFE2F3] dark:border-[#272C3B]">
            <h2 className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
              {t('دفعات قاربت على انتهاء الصلاحية', 'Near Expiry Batches')}
            </h2>
            <button
              type="button"
              onClick={() => setActiveView('near-expiry')}
              className="text-xs font-semibold text-[#0057D9] dark:text-[#84CFFF] hover:underline cursor-pointer"
            >
              {t('إدارة الدُفعات', 'Manage Batches')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>{t('اسم الصنف', 'Product')}</th>
                  <th className={tableThCls}>{t('التشغيلة والانتهاء', 'Batch / Expiry')}</th>
                  <th className={tableThCls}>{t('المتبقي', 'Days Left')}</th>
                </tr>
              </thead>
              <tbody>
                {metrics.nearExpiry.slice(0, 5).map((p) => {
                  const d = daysUntil(p.expiryDate);
                  return (
                    <tr key={p.id}>
                      <td className={`${tableTdCls} font-semibold text-sm`}>{p.nameAr}</td>
                      <td className={`${tableTdCls} font-data text-xs`}>
                        {p.batchNumber} · {p.expiryDate}
                      </td>
                      <td className={tableTdCls}>
                        <StatusLabel
                          tone={d <= 14 ? 'danger' : 'warning'}
                          label={`${d} ${t('يوم', 'days')}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Open Shift Modal */}
      <Modal
        open={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        title={t('فتح وردية جديدة', 'Open New Shift')}
        subtitle={t('أدخل قيمة العهدة النقدية الافتتاحية بالدرج', 'Enter starting cash drawer balance')}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setShiftModalOpen(false)} className={btnSecondaryCls}>
              {t('إلغاء', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => {
                openShift(parseFloat(openingCash) || 0);
                setShiftModalOpen(false);
              }}
              className={btnPrimaryCls}
            >
              {t('اعتماد وفتح الوردية', 'Open Shift')}
            </button>
          </>
        }
      >
        <label className="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
          {t('العهدة الافتتاحية (ج.م)', 'Opening Cash (EGP)')}
        </label>
        <input
          type="number"
          min="0"
          step="50"
          value={openingCash}
          onChange={(e) => setOpeningCash(e.target.value)}
          className={`${inputCls} font-data`}
        />
      </Modal>

      {/* Quick Expense Modal */}
      <Modal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title={t('تسجيل مصروف سريع', 'Quick Expense Entry')}
        subtitle={t('يتم خصمه تلقائياً من يومية الخزينة وصافي الربح', 'Automatically deducted from treasury & net profit')}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setExpenseModalOpen(false)} className={btnSecondaryCls}>
              {t('إلغاء', 'Cancel')}
            </button>
            <button type="submit" form="quick-exp-form" className={btnPrimaryCls}>
              {t('حفظ المصروف', 'Save Expense')}
            </button>
          </>
        }
      >
        <form id="quick-exp-form" onSubmit={handleQuickExpense} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1">
              {t('التصنيف', 'Category')}
            </label>
            <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className={inputCls}>
              <option value="إيجار ومرافق">{t('إيجار ومرافق', 'Rent & Utilities')}</option>
              <option value="رواتب وأجور">{t('رواتب وأجور', 'Salaries')}</option>
              <option value="صيانة وتشغيل">{t('صيانة وتشغيل', 'Maintenance')}</option>
              <option value="نقل وتوصيل">{t('نقل وتوصيل', 'Delivery')}</option>
              <option value="مشتريات نثرية">{t('مشتريات نثرية', 'Misc')}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1">
              {t('البيان', 'Description')}
            </label>
            <input
              type="text"
              required
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder={t('مثال: فاتورة الإنترنت الشهرية', 'e.g. Monthly internet bill')}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1">
              {t('المبلغ (ج.م)', 'Amount (EGP)')}
            </label>
            <input
              type="number"
              required
              min="1"
              step="0.5"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="0.00"
              className={`${inputCls} font-data`}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
