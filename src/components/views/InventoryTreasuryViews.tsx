import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ClipboardCheck,
  Plus,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatMoney } from '../../utils/format';
import {
  CsvExportButton,
  KpiCard,
  Modal,
  PageHeader,
  StatusLabel,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../ui/DataPrimitives';

/* ======================== STOCK IN / OUT / DAMAGED VOUCHERS ======================== */
export const StockVoucherView: React.FC<{ kind: 'in' | 'out' | 'damaged' }> = ({ kind }) => {
  const { state, lang, createStockVoucher, t } = useApp();
  const [productId, setProductId] = useState(state.products[0]?.id || 'p-1');
  const [qty, setQty] = useState('5');
  const [reason, setReason] = useState('');

  const meta = {
    in: {
      title: t('إذن إضافة مخزني جديد', 'New Stock-In Voucher'),
      sub: t('إضافة كميات للمخزون (توريد إضافي / تسوية موجبة / هدايا مورد)', 'Add units to inventory stock'),
      btn: t('اعتماد إذن الإضافة', 'Save Stock-In'),
    },
    out: {
      title: t('إذن صرف مخزني جديد', 'New Stock-Out Voucher'),
      sub: t('صرف كميات من المخزون (تحويل فرع / استهلاك داخلي)', 'Deduct units from inventory stock'),
      btn: t('اعتماد إذن الصرف', 'Save Stock-Out'),
    },
    damaged: {
      title: t('سجل المخزون التالف والمنتهي', 'Damaged & Expired Stock'),
      sub: t('إثبات محاضر التلف والكسر والانتهاء وخصمها من الرصيد الفعلي', 'Log damaged/broken/expired write-offs'),
      btn: t('تسجيل محضر تلف', 'Log Damaged Stock'),
    },
  }[kind];

  const rows = state.stockVouchers.filter((v) => v.kind === kind);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = createStockVoucher(kind, productId, Math.max(1, parseInt(qty, 10) || 1), reason || meta.title);
    if (ok) {
      setQty('1');
      setReason('');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title={meta.title} subtitle={meta.sub} />

      <div className={`${cardCls} p-5`}>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold mb-1">{t('الصنف', 'Product')}</label>
            <select value={productId} onChange={(e) => setProductId(e.target.value)} className={inputCls}>
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameAr} ({t('المتاح:', 'Stock:')} {p.stock})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">{t('الكمية', 'Quantity')}</label>
            <input type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} className={`${inputCls} font-data`} />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold mb-1">{t('السبب / البيان', 'Reason / Notes')}</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={kind === 'damaged' ? t('مثال: كسر أثناء الاستلام', 'e.g. Broken during delivery') : t('بيان حركة المخزون...', 'Voucher reason...')}
              className={inputCls}
            />
          </div>
          <div className="md:col-span-2">
            <button type="submit" className={`${btnPrimaryCls} w-full`}>{meta.btn}</button>
          </div>
        </form>
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('رقم السند', 'Voucher #')}</th>
                <th className={tableThCls}>{t('التاريخ', 'Date')}</th>
                <th className={tableThCls}>{t('الصنف', 'Product')}</th>
                <th className={tableThCls}>{t('الكمية', 'Qty')}</th>
                <th className={tableThCls}>{t('القيمة', 'Cost Value')}</th>
                <th className={tableThCls}>{t('السبب', 'Reason')}</th>
                <th className={tableThCls}>{t('بواسطة', 'By')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.id}>
                  <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{v.number}</td>
                  <td className={`${tableTdCls} font-data text-xs`}>{v.date}</td>
                  <td className={`${tableTdCls} font-semibold`}>{v.productName}</td>
                  <td className={`${tableTdCls} font-data font-bold`}>{v.qty}</td>
                  <td className={`${tableTdCls} font-data`}>{formatMoney(v.value, lang)}</td>
                  <td className={`${tableTdCls} text-xs text-[#737686]`}>{v.reason}</td>
                  <td className={`${tableTdCls} text-xs`}>{v.createdBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ======================== STOCK COUNT ======================== */
export const StockCountView: React.FC = () => {
  const { state, lang, applyStockCount, t } = useApp();
  const [scope, setScope] = useState(t('جرد شامل للفرع الرئيسي', 'Full branch count'));
  const [notes, setNotes] = useState('');
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(state.products.map((p) => [p.id, p.stock]))
  );

  const summary = useMemo(() => {
    let diffUnits = 0;
    let diffValue = 0;
    for (const p of state.products) {
      const actual = counts[p.id] ?? p.stock;
      const diff = actual - p.stock;
      diffUnits += diff;
      diffValue += diff * p.buyPrice;
    }
    return { diffUnits, diffValue };
  }, [state.products, counts]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('محضر جرد مخزني جديد', 'Physical Stock Count')}
        subtitle={t('عدّل الكميات الفعلية واضغط اعتماد لتسوية الأرصدة تلقائياً', 'Adjust actual counts and apply variance adjustments')}
        actions={
          <button
            type="button"
            onClick={() => applyStockCount(scope, counts, notes || t('تسوية جرد فعلي', 'Physical count adjustment'))}
            className={btnPrimaryCls}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>{t('اعتماد الجرد وتسوية الأرصدة', 'Apply Stock Count')}</span>
          </button>
        }
      />

      <div className={`${cardCls} p-4 grid grid-cols-1 md:grid-cols-4 gap-3`}>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold mb-1">{t('نطاق الجرد', 'Count Scope')}</label>
          <input value={scope} onChange={(e) => setScope(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">{t('صافي فارق الوحدات', 'Variance Units')}</label>
          <div className={`px-3 py-2 rounded-lg border border-[#DFE2F3] dark:border-[#323747] font-data font-bold text-sm ${summary.diffUnits < 0 ? 'text-[#BA1A1A]' : summary.diffUnits > 0 ? 'text-[#0F7A43]' : ''}`}>
            {summary.diffUnits > 0 ? `+${summary.diffUnits}` : summary.diffUnits}
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">{t('قيمة الفارق بالتكلفة', 'Variance Value')}</label>
          <div className={`px-3 py-2 rounded-lg border border-[#DFE2F3] dark:border-[#323747] font-data font-bold text-sm ${summary.diffValue < 0 ? 'text-[#BA1A1A]' : summary.diffValue > 0 ? 'text-[#0F7A43]' : ''}`}>
            {formatMoney(summary.diffValue, lang)}
          </div>
        </div>
        <div className="md:col-span-4">
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('ملاحظات لجنة الجرد (اختياري)...', 'Count notes (optional)...')} className={inputCls} />
        </div>
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('الصنف', 'Product')}</th>
                <th className={tableThCls}>{t('الرصيد الدفتري', 'System Qty')}</th>
                <th className={tableThCls}>{t('الجرد الفعلي', 'Actual Qty')}</th>
                <th className={tableThCls}>{t('الفارق', 'Variance')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
              </tr>
            </thead>
            <tbody>
              {state.products.map((p) => {
                const actual = counts[p.id] ?? p.stock;
                const diff = actual - p.stock;
                return (
                  <tr key={p.id}>
                    <td className={tableTdCls}>
                      <div className="font-semibold">{p.nameAr}</div>
                      <div className="text-xs font-data text-[#737686]">{p.barcode} · {p.batchNumber}</div>
                    </td>
                    <td className={`${tableTdCls} font-data font-bold`}>{p.stock}</td>
                    <td className={tableTdCls}>
                      <input
                        type="number"
                        min="0"
                        value={actual}
                        onChange={(e) => setCounts({ ...counts, [p.id]: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                        className={`${inputCls} font-data w-24 py-1`}
                      />
                    </td>
                    <td className={`${tableTdCls} font-data font-bold ${diff < 0 ? 'text-[#BA1A1A]' : diff > 0 ? 'text-[#0F7A43]' : ''}`}>
                      {diff > 0 ? `+${diff}` : diff}
                    </td>
                    <td className={tableTdCls}>
                      <StatusLabel tone={diff === 0 ? 'success' : diff < 0 ? 'danger' : 'info'} label={diff === 0 ? t('مطابق', 'Matched') : diff < 0 ? t('عجز', 'Shortage') : t('زيادة', 'Surplus')} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ======================== TREASURY ======================== */
export const TreasuryView: React.FC = () => {
  const { state, lang, createTreasuryEntry, t } = useApp();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [filterType, setFilterType] = useState('all');

  const totalIn = state.treasury.filter((e) => e.type === 'in').reduce((s, e) => s + e.amount, 0);
  const totalOut = state.treasury.filter((e) => e.type === 'out').reduce((s, e) => s + e.amount, 0);
  const rows = state.treasury.filter((e) => filterType === 'all' || e.type === filterType);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('يومية الخزينة والحركة النقدية', 'Treasury Journal')}
        actions={
          <>
            <CsvExportButton
              filename="treasury-log"
              headers={['رقم الحركة', 'التاريخ', 'النوع', 'البيان', 'المبلغ', 'الرصيد بعد']}
              rows={rows.map((r) => [r.number, r.date, r.type, r.description, r.amount, r.balanceAfter])}
            />
            <button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              <span>{t('إيداع / صرف يدوي', 'New Entry')}</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard label={t('الرصيد الحالي بالخزينة', 'Current Balance')} value={formatMoney(state.treasuryBalance, lang)} icon={<Wallet className="w-5 h-5" />} tone="blue" />
        <KpiCard label={t('إجمالي الوارد المسجل', 'Total Cash In')} value={formatMoney(totalIn, lang)} icon={<ArrowDownLeft className="w-5 h-5" />} tone="green" />
        <KpiCard label={t('إجمالي الصادر المسجل', 'Total Cash Out')} value={formatMoney(totalOut, lang)} icon={<ArrowUpRight className="w-5 h-5" />} tone="red" />
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        <div className="px-4 py-3 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center gap-2">
          {(['all', 'in', 'out'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterType(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                filterType === k ? 'bg-[#0057D9] text-white' : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7]'
              }`}
            >
              {k === 'all' ? t('الكل', 'All') : k === 'in' ? t('وارد فقط', 'In Only') : t('صادر فقط', 'Out Only')}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('رقم الحركة', 'Entry #')}</th>
                <th className={tableThCls}>{t('الوقت', 'Date / Time')}</th>
                <th className={tableThCls}>{t('النوع', 'Type')}</th>
                <th className={tableThCls}>{t('البيان', 'Description')}</th>
                <th className={tableThCls}>{t('المبلغ', 'Amount')}</th>
                <th className={tableThCls}>{t('الرصيد بعد', 'Balance After')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((tr) => (
                <tr key={tr.id}>
                  <td className={`${tableTdCls} font-data font-bold`}>{tr.number}</td>
                  <td className={`${tableTdCls} font-data text-xs text-[#737686]`}>{tr.date} · {tr.time}</td>
                  <td className={tableTdCls}>
                    <StatusLabel tone={tr.type === 'in' ? 'success' : 'danger'} label={tr.type === 'in' ? t('وارد', 'In') : t('صادر', 'Out')} />
                  </td>
                  <td className={tableTdCls}>{tr.description}</td>
                  <td className={`${tableTdCls} font-data font-bold ${tr.type === 'in' ? 'text-[#0F7A43] dark:text-[#6EE7B7]' : 'text-[#BA1A1A] dark:text-[#FFB4AB]'}`}>
                    {tr.type === 'in' ? '+' : '-'}{formatMoney(tr.amount, lang)}
                  </td>
                  <td className={`${tableTdCls} font-data font-semibold`}>{formatMoney(tr.balanceAfter, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('حركة خزينة يدوية', 'Manual Treasury Entry')} size="sm"
        footer={<><button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button><button type="submit" form="tr-f" className={btnPrimaryCls}>{t('حفظ الحركة', 'Save Entry')}</button></>}
      >
        <form id="tr-f" onSubmit={(e) => {
          e.preventDefault();
          const amt = parseFloat(amount);
          if (!amt || amt <= 0) return;
          createTreasuryEntry(type, description, amt, type === 'in' ? t('إيداع يدوي', 'Manual Deposit') : t('سحب يدوي', 'Manual Withdrawal'));
          setAmount(''); setDescription(''); setOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('نوع الحركة', 'Type')}</label>
            <select value={type} onChange={(e) => setType(e.target.value as 'in' | 'out')} className={inputCls}>
              <option value="in">{t('إيداع (وارد للخزينة)', 'Cash In (Deposit)')}</option>
              <option value="out">{t('صرف (سحب من الخزينة)', 'Cash Out (Withdrawal)')}</option>
            </select>
          </div>
          <div><label className="block text-xs font-semibold mb-1">{t('المبلغ', 'Amount')}</label><input type="number" min="1" step="0.5" required value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputCls} font-data`} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('البيان', 'Description')}</label><input required value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} /></div>
        </form>
      </Modal>
    </div>
  );
};

/* ======================== EXPENSES ======================== */
export const ExpensesView: React.FC = () => {
  const { state, lang, createExpense, t } = useApp();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('إيجار ومرافق');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');

  const total = state.expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('إدارة المصروفات التشغيلية', 'Expenses Management')}
        subtitle={t(`إجمالي المصروفات المسجلة: ${formatMoney(total, lang)}`, `Total recorded expenses: ${formatMoney(total, lang)}`)}
        actions={
          <>
            <CsvExportButton
              filename="expenses"
              headers={['رقم السند', 'التاريخ', 'التصنيف', 'البيان', 'المبلغ', 'بواسطة']}
              rows={state.expenses.map((e) => [e.number, e.date, e.category, e.description, e.amount, e.createdBy])}
            />
            <button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              <span>{t('تسجيل مصروف', 'Add Expense')}</span>
            </button>
          </>
        }
      />

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('رقم السند', 'Voucher #')}</th>
                <th className={tableThCls}>{t('التاريخ', 'Date')}</th>
                <th className={tableThCls}>{t('التصنيف', 'Category')}</th>
                <th className={tableThCls}>{t('البيان', 'Description')}</th>
                <th className={tableThCls}>{t('المبلغ', 'Amount')}</th>
                <th className={tableThCls}>{t('بواسطة', 'Created By')}</th>
              </tr>
            </thead>
            <tbody>
              {state.expenses.map((e) => (
                <tr key={e.id}>
                  <td className={`${tableTdCls} font-data font-bold`}>{e.number}</td>
                  <td className={`${tableTdCls} font-data text-xs`}>{e.date}</td>
                  <td className={tableTdCls}>{e.category}</td>
                  <td className={`${tableTdCls} font-semibold`}>{e.description}</td>
                  <td className={`${tableTdCls} font-data font-bold text-[#BA1A1A] dark:text-[#FFB4AB]`}>{formatMoney(e.amount, lang)}</td>
                  <td className={`${tableTdCls} text-xs text-[#737686]`}>{e.createdBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('تسجيل مصروف جديد', 'Add Expense')} size="sm"
        footer={<><button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button><button type="submit" form="exp-f" className={btnPrimaryCls}>{t('حفظ المصروف', 'Save Expense')}</button></>}
      >
        <form id="exp-f" onSubmit={(e) => {
          e.preventDefault();
          const amt = parseFloat(amount);
          if (!amt || amt <= 0) return;
          createExpense(category, description, amt);
          setDescription(''); setAmount(''); setOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('التصنيف', 'Category')}</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              <option value="إيجار ومرافق">{t('إيجار ومرافق', 'Rent & Utilities')}</option>
              <option value="رواتب وأجور">{t('رواتب وأجور', 'Salaries')}</option>
              <option value="صيانة وتشغيل">{t('صيانة وتشغيل', 'Maintenance')}</option>
              <option value="نقل وتوصيل">{t('نقل وتوصيل', 'Delivery')}</option>
              <option value="نثريات">{t('نثريات', 'Miscellaneous')}</option>
            </select>
          </div>
          <div><label className="block text-xs font-semibold mb-1">{t('البيان', 'Description')}</label><input required value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('المبلغ', 'Amount')}</label><input type="number" min="1" step="0.5" required value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputCls} font-data`} /></div>
        </form>
      </Modal>
    </div>
  );
};
