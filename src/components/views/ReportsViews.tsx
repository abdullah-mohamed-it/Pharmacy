import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  BadgeDollarSign,
  Boxes,
  Clock,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ViewId } from '../../types/pharmacy';
import { daysUntil, formatMoney } from '../../utils/format';
import {
  CsvExportButton,
  KpiCard,
  PageHeader,
  PrintButton,
  StatusLabel,
  btnDangerCls,
  btnPrimaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../ui/DataPrimitives';

export const ReportsRouterView: React.FC<{ view: ViewId }> = ({ view }) => {
  const { state, lang, theme, closeShift, openShift, t } = useApp();
  const [itemCardProdId, setItemCardProdId] = useState(state.products[0]?.id || 'p-1');

  const axisColor = theme === 'dark' ? '#8D90A0' : '#737686';
  const gridColor = theme === 'dark' ? '#272C3B' : '#EDEDF8';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#1D2230' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#323747' : '#DFE2F3',
    borderRadius: 10,
    fontSize: 12,
    color: theme === 'dark' ? '#E1E2ED' : '#191B23',
  };

  const totals = useMemo(() => {
    const salesTotal = state.sales.reduce((s, i) => s + i.total, 0);
    const grossProfit = state.sales.reduce((s, i) => s + i.profit, 0);
    const cogs = salesTotal - grossProfit;
    const expensesTotal = state.expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = grossProfit - expensesTotal;
    const inventoryCost = state.products.reduce((s, p) => s + p.stock * p.buyPrice, 0);
    const inventoryRetail = state.products.reduce((s, p) => s + p.stock * p.sellPrice, 0);
    return { salesTotal, grossProfit, cogs, expensesTotal, netProfit, inventoryCost, inventoryRetail };
  }, [state.sales, state.expenses, state.products]);

  const topSelling = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number; profit: number }>();
    for (const inv of state.sales) {
      for (const it of inv.items) {
        const cur = map.get(it.productId) || { name: it.nameAr, qty: 0, revenue: 0, profit: 0 };
        cur.qty += it.qty;
        cur.revenue += it.unitPrice * it.qty - it.discount;
        cur.profit += (it.unitPrice - it.costPrice) * it.qty - it.discount;
        map.set(it.productId, cur);
      }
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [state.sales]);

  const cashierStats = useMemo(() => {
    const map = new Map<string, { name: string; invoices: number; sales: number; profit: number }>();
    for (const inv of state.sales) {
      const cur = map.get(inv.cashierId) || { name: inv.cashierName, invoices: 0, sales: 0, profit: 0 };
      cur.invoices += 1;
      cur.sales += inv.total;
      cur.profit += inv.profit;
      map.set(inv.cashierId, cur);
    }
    return [...map.values()].sort((a, b) => b.sales - a.sales);
  }, [state.sales]);

  // Item Card Movement Ledger
  const itemCardMovements = useMemo(() => {
    const entries: { date: string; type: string; ref: string; qtyIn: number; qtyOut: number; note: string }[] = [];
    for (const inv of state.sales) {
      const found = inv.items.find((it) => it.productId === itemCardProdId);
      if (found) entries.push({ date: `${inv.date} ${inv.time}`, type: t('بيع', 'Sale'), ref: inv.number, qtyIn: 0, qtyOut: found.qty, note: inv.customerName });
    }
    for (const pur of state.purchases) {
      const found = pur.items.find((it) => it.productId === itemCardProdId);
      if (found) entries.push({ date: pur.date, type: t('شراء', 'Purchase'), ref: pur.number, qtyIn: found.qty, qtyOut: 0, note: pur.supplierName });
    }
    for (const v of state.stockVouchers) {
      if (v.productId === itemCardProdId) {
        entries.push({
          date: v.date,
          type: v.kind === 'in' ? t('إذن إضافة', 'Stock In') : v.kind === 'out' ? t('إذن صرف', 'Stock Out') : t('تالف', 'Damaged'),
          ref: v.number,
          qtyIn: v.kind === 'in' ? v.qty : 0,
          qtyOut: v.kind !== 'in' ? v.qty : 0,
          note: v.reason,
        });
      }
    }
    for (const r of state.returns) {
      if (r.productId === itemCardProdId) {
        entries.push({
          date: r.date,
          type: r.kind === 'sale' ? t('مرتجع مبيعات', 'Sale Return') : t('مرتجع مشتريات', 'Purchase Return'),
          ref: r.number,
          qtyIn: r.kind === 'sale' ? r.qty : 0,
          qtyOut: r.kind === 'purchase' ? r.qty : 0,
          note: r.reason,
        });
      }
    }
    return entries.sort((a, b) => b.date.localeCompare(a.date));
  }, [state.sales, state.purchases, state.stockVouchers, state.returns, itemCardProdId, t]);

  /* ------- Individual Report Views ------- */
  if (view === 'reports' || view === 'reports-profits') {
    const categoryData = state.categories.map((cat) => {
      const rev = state.sales.reduce(
        (sum, inv) =>
          sum +
          inv.items
            .filter((it) => state.products.find((p) => p.id === it.productId)?.categoryId === cat.id)
            .reduce((s, it) => s + it.unitPrice * it.qty - it.discount, 0),
        0
      );
      return { name: lang === 'ar' ? cat.nameAr : cat.nameEn, value: Math.round(rev) };
    }).filter((x) => x.value > 0);

    return (
      <div className="space-y-5">
        <PageHeader
          title={view === 'reports-profits' ? t('تقرير الأرباح والهوامش المالية', 'Profits & Margins Report') : t('التقارير والتحليلات الشاملة', 'Reports & Analytics')}
          subtitle={t('ملخص الأداء المالي والمبيعات والتكاليف المباشر من قاعدة البيانات', 'Live financial performance summary')}
          actions={
            <>
              <CsvExportButton
                filename="financial-report"
                headers={['التصنيف', 'قيمة المبيعات']}
                rows={categoryData.map((c) => [c.name, c.value])}
              />
              <PrintButton />
            </>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label={t('إجمالي المبيعات المسجلة', 'Gross Sales')} value={formatMoney(totals.salesTotal, lang)} icon={<TrendingUp className="w-5 h-5" />} tone="blue" />
          <KpiCard label={t('تكلفة البضاعة المباعة', 'COGS')} value={formatMoney(totals.cogs, lang)} icon={<Boxes className="w-5 h-5" />} tone="navy" />
          <KpiCard label={t('إجمالي المصروفات التشغيلية', 'Operating Expenses')} value={formatMoney(totals.expensesTotal, lang)} icon={<Wallet className="w-5 h-5" />} tone="amber" />
          <KpiCard
            label={t('صافي الربح التقديري', 'Estimated Net Profit')}
            value={formatMoney(totals.netProfit, lang)}
            sub={totals.salesTotal > 0 ? `${t('هامش صافي', 'Margin')} ${((totals.netProfit / totals.salesTotal) * 100).toFixed(1)}%` : undefined}
            icon={<BadgeDollarSign className="w-5 h-5" />}
            tone={totals.netProfit >= 0 ? 'green' : 'red'}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className={`${cardCls} p-5`}>
            <h2 className="text-base font-bold mb-4">{t('المبيعات حسب التصنيف الدوائي', 'Revenue by Category')}</h2>
            <div className="h-[260px]" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={50} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" name={t('المبيعات', 'Sales')} fill="#0057D9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className={`${cardCls} overflow-hidden`}>
            <div className="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B]">
              <h2 className="text-base font-bold">{t('أعلى الأصناف تحقيقاً للربح', 'Top Profitable Items')}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={tableThCls}>{t('الصنف', 'Product')}</th>
                    <th className={tableThCls}>{t('المباع', 'Qty')}</th>
                    <th className={tableThCls}>{t('الإيراد', 'Revenue')}</th>
                    <th className={tableThCls}>{t('الربح', 'Profit')}</th>
                  </tr>
                </thead>
                <tbody>
                  {topSelling.slice(0, 6).map((it) => (
                    <tr key={it.name}>
                      <td className={`${tableTdCls} font-semibold`}>{it.name}</td>
                      <td className={`${tableTdCls} font-data`}>{it.qty}</td>
                      <td className={`${tableTdCls} font-data`}>{formatMoney(it.revenue, lang)}</td>
                      <td className={`${tableTdCls} font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]`}>{formatMoney(it.profit, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-inventory') {
    return (
      <div className="space-y-5">
        <PageHeader
          title={t('تقرير تقييم المخزون', 'Inventory Valuation Report')}
          actions={
            <>
              <CsvExportButton filename="inventory-report" headers={['الباركود', 'الصنف', 'الرصيد', 'قيمة التكلفة', 'قيمة البيع']} rows={state.products.map((p) => [p.barcode, p.nameAr, p.stock, p.stock * p.buyPrice, p.stock * p.sellPrice])} />
              <PrintButton />
            </>
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard label={t('قيمة المخزون بالتكلفة', 'Inventory at Cost')} value={formatMoney(totals.inventoryCost, lang)} icon={<Boxes className="w-5 h-5" />} tone="navy" />
          <KpiCard label={t('قيمة المخزون بسعر البيع', 'Inventory at Retail')} value={formatMoney(totals.inventoryRetail, lang)} icon={<TrendingUp className="w-5 h-5" />} tone="blue" />
          <KpiCard label={t('الربح المتوقع من المخزون', 'Unrealized Profit')} value={formatMoney(totals.inventoryRetail - totals.inventoryCost, lang)} icon={<BadgeDollarSign className="w-5 h-5" />} tone="green" />
        </div>
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>{t('الصنف', 'Product')}</th>
                  <th className={tableThCls}>{t('الكمية', 'Qty')}</th>
                  <th className={tableThCls}>{t('سعر التكلفة', 'Cost')}</th>
                  <th className={tableThCls}>{t('إجمالي التكلفة', 'Total Cost')}</th>
                  <th className={tableThCls}>{t('إجمالي البيع', 'Total Retail')}</th>
                </tr>
              </thead>
              <tbody>
                {state.products.map((p) => (
                  <tr key={p.id}>
                    <td className={`${tableTdCls} font-semibold`}>{p.nameAr}</td>
                    <td className={`${tableTdCls} font-data font-bold`}>{p.stock}</td>
                    <td className={`${tableTdCls} font-data`}>{formatMoney(p.buyPrice, lang)}</td>
                    <td className={`${tableTdCls} font-data`}>{formatMoney(p.stock * p.buyPrice, lang)}</td>
                    <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{formatMoney(p.stock * p.sellPrice, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-top-selling') {
    return (
      <div className="space-y-5">
        <PageHeader title={t('تقرير الأصناف الأكثر مبيعاً', 'Top Selling Products')} actions={<PrintButton />} />
        <div className={`${cardCls} p-5`}>
          <div className="h-[280px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topSelling.slice(0, 8)} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} width={140} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="revenue" name={t('الإيراد', 'Revenue')} fill="#0057D9" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={tableThCls}>#</th><th className={tableThCls}>{t('الصنف', 'Product')}</th><th className={tableThCls}>{t('الكمية المباعة', 'Qty Sold')}</th><th className={tableThCls}>{t('الإيراد', 'Revenue')}</th><th className={tableThCls}>{t('الربح', 'Profit')}</th></tr></thead>
              <tbody>
                {topSelling.map((it, idx) => (
                  <tr key={it.name}>
                    <td className={`${tableTdCls} font-data font-bold`}>{idx + 1}</td>
                    <td className={`${tableTdCls} font-semibold`}>{it.name}</td>
                    <td className={`${tableTdCls} font-data`}>{it.qty}</td>
                    <td className={`${tableTdCls} font-data font-bold`}>{formatMoney(it.revenue, lang)}</td>
                    <td className={`${tableTdCls} font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]`}>{formatMoney(it.profit, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-cashier') {
    return (
      <div className="space-y-5">
        <PageHeader title={t('تقرير أداء الكاشير والموظفين', 'Cashier Performance Report')} actions={<PrintButton />} />
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={tableThCls}>{t('الموظف / الكاشير', 'Cashier')}</th>
                  <th className={tableThCls}>{t('عدد الفواتير', 'Invoices')}</th>
                  <th className={tableThCls}>{t('إجمالي المبيعات', 'Total Sales')}</th>
                  <th className={tableThCls}>{t('متوسط الفاتورة', 'Avg Ticket')}</th>
                  <th className={tableThCls}>{t('الربح المحقق', 'Profit')}</th>
                </tr>
              </thead>
              <tbody>
                {cashierStats.map((c) => (
                  <tr key={c.name}>
                    <td className={`${tableTdCls} font-semibold`}>{c.name}</td>
                    <td className={`${tableTdCls} font-data font-bold`}>{c.invoices}</td>
                    <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{formatMoney(c.sales, lang)}</td>
                    <td className={`${tableTdCls} font-data`}>{formatMoney(c.invoices ? c.sales / c.invoices : 0, lang)}</td>
                    <td className={`${tableTdCls} font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]`}>{formatMoney(c.profit, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-item-card') {
    const selectedProduct = state.products.find((p) => p.id === itemCardProdId);
    return (
      <div className="space-y-5">
        <PageHeader title={t('حركة الجرد (كارت الصنف)', 'Item Card Movement Ledger')} actions={<PrintButton />} />
        <div className={`${cardCls} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
          <div className="flex-1 max-w-md">
            <label className="block text-xs font-semibold mb-1">{t('اختر الصنف لعرض سجل حركته الكامل', 'Select product')}</label>
            <select value={itemCardProdId} onChange={(e) => setItemCardProdId(e.target.value)} className={inputCls}>
              {state.products.map((p) => <option key={p.id} value={p.id}>{p.nameAr} — {p.barcode}</option>)}
            </select>
          </div>
          {selectedProduct && (
            <div className="flex items-center gap-6 text-sm">
              <div><div className="text-xs text-[#737686]">{t('الرصيد الحالي', 'Current Stock')}</div><div className="font-data font-bold text-lg text-[#0057D9]">{selectedProduct.stock}</div></div>
              <div><div className="text-xs text-[#737686]">{t('التشغيلة', 'Batch')}</div><div className="font-data font-semibold">{selectedProduct.batchNumber}</div></div>
            </div>
          )}
        </div>
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={tableThCls}>{t('التاريخ', 'Date')}</th><th className={tableThCls}>{t('الحركة', 'Type')}</th><th className={tableThCls}>{t('المرجع', 'Ref #')}</th><th className={tableThCls}>{t('وارد', 'In')}</th><th className={tableThCls}>{t('منصرف', 'Out')}</th><th className={tableThCls}>{t('ملاحظة', 'Note')}</th></tr></thead>
              <tbody>
                {itemCardMovements.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-sm text-[#737686]">{t('لا توجد حركات مسجلة لهذا الصنف', 'No movements recorded')}</td></tr>
                ) : itemCardMovements.map((m, i) => (
                  <tr key={i}>
                    <td className={`${tableTdCls} font-data text-xs`}>{m.date}</td>
                    <td className={`${tableTdCls} font-semibold`}>{m.type}</td>
                    <td className={`${tableTdCls} font-data text-xs`}>{m.ref}</td>
                    <td className={`${tableTdCls} font-data font-bold text-[#0F7A43]`}>{m.qtyIn > 0 ? `+${m.qtyIn}` : '—'}</td>
                    <td className={`${tableTdCls} font-data font-bold text-[#BA1A1A]`}>{m.qtyOut > 0 ? `-${m.qtyOut}` : '—'}</td>
                    <td className={`${tableTdCls} text-xs text-[#737686]`}>{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-shifts') {
    return (
      <div className="space-y-5">
        <PageHeader
          title={t('سجل الورديات وجلسات الكاشير', 'Shifts Log')}
          actions={
            <button type="button" onClick={() => openShift(1500)} className={btnPrimaryCls}>
              <Clock className="w-4 h-4" />
              <span>{t('فتح وردية جديدة', 'Open Shift')}</span>
            </button>
          }
        />
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={tableThCls}>{t('المستخدم', 'User')}</th><th className={tableThCls}>{t('الفتح', 'Opened')}</th><th className={tableThCls}>{t('الإغلاق', 'Closed')}</th><th className={tableThCls}>{t('الفواتير', 'Invoices')}</th><th className={tableThCls}>{t('المبيعات', 'Sales')}</th><th className={tableThCls}>{t('الحالة', 'Status')}</th><th className={tableThCls}>{t('إجراء', 'Action')}</th></tr></thead>
              <tbody>
                {state.shifts.map((s) => (
                  <tr key={s.id}>
                    <td className={`${tableTdCls} font-semibold`}>{s.userName}</td>
                    <td className={`${tableTdCls} font-data text-xs`}>{s.openedAt}</td>
                    <td className={`${tableTdCls} font-data text-xs`}>{s.closedAt || '—'}</td>
                    <td className={`${tableTdCls} font-data`}>{s.invoicesCount}</td>
                    <td className={`${tableTdCls} font-data font-bold`}>{formatMoney(s.totalSales, lang)}</td>
                    <td className={tableTdCls}><StatusLabel tone={s.status === 'open' ? 'success' : 'neutral'} label={s.status === 'open' ? t('مفتوحة', 'Open') : t('مغلقة', 'Closed')} /></td>
                    <td className={tableTdCls}>{s.status === 'open' && <button type="button" onClick={() => closeShift(s.id)} className={`${btnDangerCls} px-3 py-1 text-xs`}>{t('إغلاق', 'Close')}</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-batches') {
    return (
      <div className="space-y-5">
        <PageHeader title={t('تقرير الدُفعات وتواريخ الصلاحية', 'Batches & Expiry Report')} actions={<PrintButton />} />
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={tableThCls}>{t('الصنف', 'Product')}</th><th className={tableThCls}>{t('رقم التشغيلة', 'Batch')}</th><th className={tableThCls}>{t('تاريخ الانتهاء', 'Expiry')}</th><th className={tableThCls}>{t('المتبقي', 'Days Left')}</th><th className={tableThCls}>{t('الكمية', 'Qty')}</th></tr></thead>
              <tbody>
                {[...state.products].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)).map((p) => {
                  const d = daysUntil(p.expiryDate);
                  return (
                    <tr key={p.id}>
                      <td className={`${tableTdCls} font-semibold`}>{p.nameAr}</td>
                      <td className={`${tableTdCls} font-data text-xs`}>{p.batchNumber}</td>
                      <td className={`${tableTdCls} font-data`}>{p.expiryDate}</td>
                      <td className={tableTdCls}><StatusLabel tone={d <= 30 ? 'danger' : d <= 180 ? 'warning' : 'success'} label={`${d} ${t('يوم', 'd')}`} /></td>
                      <td className={`${tableTdCls} font-data font-bold`}>{p.stock}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-purchases') {
    return (
      <div className="space-y-5">
        <PageHeader title={t('تقرير المشتريات والتوريدات', 'Purchases Report')} actions={<PrintButton />} />
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={tableThCls}>{t('الفاتورة', 'Invoice')}</th><th className={tableThCls}>{t('المورد', 'Supplier')}</th><th className={tableThCls}>{t('التاريخ', 'Date')}</th><th className={tableThCls}>{t('التكلفة', 'Total')}</th><th className={tableThCls}>{t('المدفوع', 'Paid')}</th></tr></thead>
              <tbody>
                {state.purchases.map((p) => (
                  <tr key={p.id}><td className={`${tableTdCls} font-data font-bold`}>{p.number}</td><td className={`${tableTdCls} font-semibold`}>{p.supplierName}</td><td className={`${tableTdCls} font-data text-xs`}>{p.date}</td><td className={`${tableTdCls} font-data font-bold`}>{formatMoney(p.totalCost, lang)}</td><td className={`${tableTdCls} font-data`}>{formatMoney(p.paidAmount, lang)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-sales-returns' || view === 'reports-purchase-returns') {
    const kind = view === 'reports-sales-returns' ? 'sale' : 'purchase';
    const rows = state.returns.filter((r) => r.kind === kind);
    return (
      <div className="space-y-5">
        <PageHeader title={kind === 'sale' ? t('تقرير مرتجع المبيعات', 'Sales Returns Report') : t('تقرير مرتجع المشتريات', 'Purchase Returns Report')} actions={<PrintButton />} />
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={tableThCls}>{t('السند', 'Return #')}</th><th className={tableThCls}>{t('الصنف', 'Product')}</th><th className={tableThCls}>{t('الجهة', 'Party')}</th><th className={tableThCls}>{t('الكمية', 'Qty')}</th><th className={tableThCls}>{t('القيمة', 'Amount')}</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}><td className={`${tableTdCls} font-data font-bold`}>{r.number}</td><td className={`${tableTdCls} font-semibold`}>{r.productName}</td><td className={tableTdCls}>{r.partyName}</td><td className={`${tableTdCls} font-data`}>{r.qty}</td><td className={`${tableTdCls} font-data font-bold`}>{formatMoney(r.amount, lang)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-stock-vouchers' || view === 'reports-vouchers-log') {
    return (
      <div className="space-y-5">
        <PageHeader title={view === 'reports-vouchers-log' ? t('سجل الأذون المخزنية الكامل', 'Full Vouchers Log') : t('تقرير أذون الإضافة والصرف', 'Stock Vouchers Report')} actions={<PrintButton />} />
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={tableThCls}>{t('رقم السند', 'Voucher #')}</th><th className={tableThCls}>{t('النوع', 'Type')}</th><th className={tableThCls}>{t('الصنف', 'Product')}</th><th className={tableThCls}>{t('الكمية', 'Qty')}</th><th className={tableThCls}>{t('القيمة', 'Value')}</th><th className={tableThCls}>{t('السبب', 'Reason')}</th></tr></thead>
              <tbody>
                {state.stockVouchers.map((v) => (
                  <tr key={v.id}>
                    <td className={`${tableTdCls} font-data font-bold`}>{v.number}</td>
                    <td className={tableTdCls}><StatusLabel tone={v.kind === 'in' ? 'success' : v.kind === 'out' ? 'info' : 'danger'} label={v.kind === 'in' ? t('إضافة', 'In') : v.kind === 'out' ? t('صرف', 'Out') : t('تالف', 'Damaged')} /></td>
                    <td className={`${tableTdCls} font-semibold`}>{v.productName}</td>
                    <td className={`${tableTdCls} font-data`}>{v.qty}</td>
                    <td className={`${tableTdCls} font-data`}>{formatMoney(v.value, lang)}</td>
                    <td className={`${tableTdCls} text-xs text-[#737686]`}>{v.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reports-treasury') {
    return (
      <div className="space-y-5">
        <PageHeader title={t('تقرير حركة الخزينة', 'Treasury Report')} actions={<PrintButton />} />
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={tableThCls}>{t('الحركة', 'Entry')}</th><th className={tableThCls}>{t('التاريخ', 'Date')}</th><th className={tableThCls}>{t('المصدر', 'Source')}</th><th className={tableThCls}>{t('البيان', 'Description')}</th><th className={tableThCls}>{t('المبلغ', 'Amount')}</th><th className={tableThCls}>{t('الرصيد', 'Balance')}</th></tr></thead>
              <tbody>
                {state.treasury.map((tr) => (
                  <tr key={tr.id}><td className={`${tableTdCls} font-data font-bold`}>{tr.number}</td><td className={`${tableTdCls} font-data text-xs`}>{tr.date}</td><td className={tableTdCls}>{tr.source}</td><td className={tableTdCls}>{tr.description}</td><td className={`${tableTdCls} font-data font-bold ${tr.type === 'in' ? 'text-[#0F7A43]' : 'text-[#BA1A1A]'}`}>{tr.type === 'in' ? '+' : '-'}{formatMoney(tr.amount, lang)}</td><td className={`${tableTdCls} font-data font-semibold`}>{formatMoney(tr.balanceAfter, lang)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // reports-counts-log
  return (
    <div className="space-y-5">
      <PageHeader title={t('سجل محاضر الجرد المخزني', 'Stock Counts Log')} actions={<PrintButton />} />
      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className={tableThCls}>{t('رقم الجرد', 'Count #')}</th><th className={tableThCls}>{t('التاريخ', 'Date')}</th><th className={tableThCls}>{t('النطاق', 'Scope')}</th><th className={tableThCls}>{t('عدد الأصناف', 'Items')}</th><th className={tableThCls}>{t('فارق الوحدات', 'Variance Units')}</th><th className={tableThCls}>{t('قيمة الفارق', 'Variance Value')}</th><th className={tableThCls}>{t('بواسطة', 'By')}</th></tr></thead>
            <tbody>
              {state.stockCounts.map((c) => (
                <tr key={c.id}>
                  <td className={`${tableTdCls} font-data font-bold text-[#0057D9]`}>{c.number}</td>
                  <td className={`${tableTdCls} font-data text-xs`}>{c.date}</td>
                  <td className={`${tableTdCls} font-semibold`}>{c.scope}</td>
                  <td className={`${tableTdCls} font-data`}>{c.itemsCounted}</td>
                  <td className={`${tableTdCls} font-data font-bold ${c.varianceUnits < 0 ? 'text-[#BA1A1A]' : 'text-[#0F7A43]'}`}>{c.varianceUnits}</td>
                  <td className={`${tableTdCls} font-data`}>{formatMoney(c.varianceValue, lang)}</td>
                  <td className={`${tableTdCls} text-xs`}>{c.createdBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
