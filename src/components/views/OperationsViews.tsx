import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  Eye,
  CreditCard,
  ShoppingCart,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SaleInvoice } from '../../types/pharmacy';
import { formatMoney, todayISO, uid } from '../../utils/format';
import {
  CsvExportButton,
  EmptyState,
  KpiCard,
  Modal,
  PageHeader,
  PrintButton,
  StatusLabel,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../ui/DataPrimitives';

/* ======================== SALES INVOICES ======================== */
export const SalesView: React.FC = () => {
  const { state, lang, setActiveView, recordReturn, t } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<SaleInvoice | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.sales.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.number.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.cashierName.toLowerCase().includes(q)
      );
    });
  }, [state.sales, search, statusFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('سجل فواتير المبيعات', 'Sales Invoices')}
        subtitle={t(`${filtered.length} فاتورة مسجلة`, `${filtered.length} invoices recorded`)}
        actions={
          <>
            <CsvExportButton
              filename="sales-invoices"
              headers={['رقم الفاتورة', 'العميل', 'التاريخ', 'الوقت', 'الخصم', 'الإجمالي', 'طريقة الدفع', 'الحالة']}
              rows={filtered.map((i) => [i.number, i.customerName, i.date, i.time, i.discount, i.total, i.paymentMethodName, i.status])}
            />
            <PrintButton />
            <button type="button" onClick={() => setActiveView('pos')} className={btnPrimaryCls}>
              <ShoppingCart className="w-4 h-4" />
              <span>{t('فاتورة جديدة', 'New Sale')}</span>
            </button>
          </>
        }
      />

      <div className={`${cardCls} p-4 flex flex-col sm:flex-row gap-3`}>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#737686] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('بحث برقم الفاتورة أو اسم العميل أو الكاشير...', 'Search invoice, customer, cashier...')}
            className={`${inputCls} ps-9`}
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputCls} sm:w-48`}>
          <option value="all">{t('جميع الحالات', 'All Statuses')}</option>
          <option value="paid">{t('مدفوعة', 'Paid')}</option>
          <option value="credit">{t('آجل', 'Credit')}</option>
          <option value="returned">{t('مرتجع', 'Returned')}</option>
        </select>
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('رقم الفاتورة', 'Invoice #')}</th>
                <th className={tableThCls}>{t('العميل', 'Customer')}</th>
                <th className={tableThCls}>{t('التاريخ والوقت', 'Date / Time')}</th>
                <th className={tableThCls}>{t('الخصم', 'Discount')}</th>
                <th className={tableThCls}>{t('الإجمالي', 'Total')}</th>
                <th className={tableThCls}>{t('الدفع والحالة', 'Payment & Status')}</th>
                <th className={tableThCls}>{t('إجراءات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#F4F6FC]/60 dark:hover:bg-[#1D2230]/50">
                  <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{inv.number}</td>
                  <td className={`${tableTdCls} font-semibold`}>{inv.customerName}</td>
                  <td className={`${tableTdCls} font-data text-xs text-[#737686]`}>{inv.date} · {inv.time}</td>
                  <td className={`${tableTdCls} font-data`}>{formatMoney(inv.discount, lang)}</td>
                  <td className={`${tableTdCls} font-data font-bold`}>{formatMoney(inv.total, lang)}</td>
                  <td className={tableTdCls}>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs text-[#424654] dark:text-[#C3C6D7]">{inv.paymentMethodName}</span>
                      <StatusLabel
                        tone={inv.status === 'paid' ? 'success' : inv.status === 'credit' ? 'warning' : 'danger'}
                        label={inv.status === 'paid' ? t('مدفوعة', 'Paid') : inv.status === 'credit' ? t('آجل', 'Credit') : t('مرتجع', 'Returned')}
                      />
                    </div>
                  </td>
                  <td className={tableTdCls}>
                    <button type="button" onClick={() => setSelected(inv)} className={`${btnSecondaryCls} px-3 py-1.5 text-xs`}>
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('تفاصيل', 'Details')}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${t('تفاصيل الفاتورة', 'Invoice Details')} ${selected.number}` : ''}
        subtitle={selected ? `${selected.customerName} · ${selected.date} ${selected.time}` : ''}
        size="lg"
        footer={
          selected && (
            <>
              <button type="button" onClick={() => setSelected(null)} className={btnSecondaryCls}>
                {t('إغلاق', 'Close')}
              </button>
              <PrintButton />
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="overflow-x-auto border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={tableThCls}>{t('الصنف', 'Product')}</th>
                    <th className={tableThCls}>{t('الكمية', 'Qty')}</th>
                    <th className={tableThCls}>{t('السعر', 'Price')}</th>
                    <th className={tableThCls}>{t('الإجمالي', 'Subtotal')}</th>
                    <th className={tableThCls}>{t('مرتجع', 'Return')}</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.items.map((it) => (
                    <tr key={it.productId}>
                      <td className={`${tableTdCls} font-semibold`}>{it.nameAr}</td>
                      <td className={`${tableTdCls} font-data`}>{it.qty}</td>
                      <td className={`${tableTdCls} font-data`}>{formatMoney(it.unitPrice, lang)}</td>
                      <td className={`${tableTdCls} font-data font-bold`}>{formatMoney(it.unitPrice * it.qty, lang)}</td>
                      <td className={tableTdCls}>
                        <button
                          type="button"
                          onClick={() => {
                            recordReturn('sale', selected.number, selected.customerName, it.productId, 1, t('مرتجع من سجل الفواتير', 'Returned from invoice view'));
                            setSelected(null);
                          }}
                          className="text-xs font-semibold text-[#BA1A1A] hover:underline cursor-pointer"
                        >
                          {t('إرجاع 1', 'Return 1')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap justify-between gap-3 text-sm pt-2">
              <span className="text-[#737686]">{t('الكاشير:', 'Cashier:')} {selected.cashierName}</span>
              <span className="font-data font-bold text-[#0057D9] dark:text-[#84CFFF]">
                {t('الإجمالي:', 'Total:')} {formatMoney(selected.total, lang)}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

/* ======================== PURCHASES ======================== */
export const PurchasesView: React.FC = () => {
  const { state, lang, createPurchase, t } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [supplierId, setSupplierId] = useState(state.suppliers[0]?.id || 'sup-1');
  const [productId, setProductId] = useState(state.products[0]?.id || 'p-1');
  const [qty, setQty] = useState('20');
  const [unitCost, setUnitCost] = useState(String(state.products[0]?.buyPrice || 30));
  const [batchNumber, setBatchNumber] = useState('B-NEW-26');
  const [expiryDate, setExpiryDate] = useState('2028-06-30');
  const [paidAmount, setPaidAmount] = useState('');

  const submitPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const p = state.products.find((x) => x.id === productId);
    const q = Math.max(1, parseInt(qty, 10) || 1);
    const c = Math.max(0.5, parseFloat(unitCost) || p?.buyPrice || 10);
    if (!p) return;
    const total = q * c;
    const paid = paidAmount === '' ? total : parseFloat(paidAmount) || 0;
    createPurchase({
      supplierId,
      items: [{ productId: p.id, nameAr: p.nameAr, qty: q, unitCost: c, batchNumber, expiryDate }],
      paidAmount: paid,
    });
    setModalOpen(false);
    setPaidAmount('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('إدارة المشتريات وفواتير التوريد', 'Purchase Invoices')}
        subtitle={t('اعتماد فاتورة الشراء يحدّث المخزون وحساب المورد والخزينة تلقائياً', 'Approving purchases updates stock, supplier balance & treasury')}
        actions={
          <>
            <CsvExportButton
              filename="purchases"
              headers={['رقم الفاتورة', 'المورد', 'التاريخ', 'الإجمالي', 'المدفوع', 'الحالة']}
              rows={state.purchases.map((p) => [p.number, p.supplierName, p.date, p.totalCost, p.paidAmount, p.status])}
            />
            <button type="button" onClick={() => setModalOpen(true)} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              <span>{t('إضافة فاتورة شراء', 'New Purchase')}</span>
            </button>
          </>
        }
      />

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('رقم الفاتورة', 'Invoice #')}</th>
                <th className={tableThCls}>{t('المورد', 'Supplier')}</th>
                <th className={tableThCls}>{t('التاريخ', 'Date')}</th>
                <th className={tableThCls}>{t('الأصناف', 'Items')}</th>
                <th className={tableThCls}>{t('إجمالي التكلفة', 'Total Cost')}</th>
                <th className={tableThCls}>{t('المدفوع', 'Paid')}</th>
                <th className={tableThCls}>{t('حالة السداد', 'Status')}</th>
              </tr>
            </thead>
            <tbody>
              {state.purchases.map((pur) => (
                <tr key={pur.id}>
                  <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{pur.number}</td>
                  <td className={`${tableTdCls} font-semibold`}>{pur.supplierName}</td>
                  <td className={`${tableTdCls} font-data text-xs`}>{pur.date}</td>
                  <td className={`${tableTdCls} font-data`}>{pur.items.length}</td>
                  <td className={`${tableTdCls} font-data font-bold`}>{formatMoney(pur.totalCost, lang)}</td>
                  <td className={`${tableTdCls} font-data`}>{formatMoney(pur.paidAmount, lang)}</td>
                  <td className={tableTdCls}>
                    <StatusLabel
                      tone={pur.status === 'paid' ? 'success' : pur.status === 'partial' ? 'warning' : 'danger'}
                      label={pur.status === 'paid' ? t('مسددة بالكامل', 'Paid') : pur.status === 'partial' ? t('سداد جزئي', 'Partial') : t('آجل', 'Credit')}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t('تسجيل فاتورة شراء جديدة', 'New Purchase Invoice')}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="submit" form="pur-form" className={btnPrimaryCls}>{t('اعتماد الفاتورة', 'Save Purchase')}</button>
          </>
        }
      >
        <form id="pur-form" onSubmit={submitPurchase} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">{t('المورد', 'Supplier')}</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputCls}>
              {state.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">{t('الصنف', 'Product')}</label>
            <select
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                const p = state.products.find((x) => x.id === e.target.value);
                if (p) setUnitCost(String(p.buyPrice));
              }}
              className={inputCls}
            >
              {state.products.map((p) => <option key={p.id} value={p.id}>{p.nameAr} ({p.stock})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('الكمية الموردة', 'Quantity')}</label>
            <input type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} className={`${inputCls} font-data`} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('سعر التكلفة للوحدة', 'Unit Cost')}</label>
            <input type="number" min="0.1" step="0.1" required value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={`${inputCls} font-data`} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('رقم التشغيلة', 'Batch #')}</label>
            <input type="text" required value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} className={`${inputCls} font-data`} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('تاريخ الانتهاء', 'Expiry Date')}</label>
            <input type="date" required value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={`${inputCls} font-data`} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">
              {t('المبلغ المدفوع الآن (اتركه فارغاً للسداد الكامل)', 'Amount Paid Now (blank = full payment)')}
            </label>
            <input type="number" min="0" step="1" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className={`${inputCls} font-data`} placeholder={String((parseInt(qty, 10) || 0) * (parseFloat(unitCost) || 0))} />
          </div>
        </form>
      </Modal>
    </div>
  );
};

/* ======================== RETURNS (SALES / PURCHASE) ======================== */
export const ReturnsView: React.FC<{ kind: 'sale' | 'purchase' }> = ({ kind }) => {
  const { state, lang, recordReturn, t } = useApp();
  const [open, setOpen] = useState(false);
  const [refNum, setRefNum] = useState(kind === 'sale' ? state.sales[0]?.number || 'INV-2026-8412' : state.purchases[0]?.number || 'PUR-2026-4410');
  const [party, setParty] = useState(kind === 'sale' ? state.customers[1]?.name || '' : state.suppliers[0]?.name || '');
  const [productId, setProductId] = useState(state.products[0]?.id || 'p-1');
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState('');

  const rows = state.returns.filter((r) => r.kind === kind);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    recordReturn(kind, refNum, party || t('عام', 'General'), productId, Math.max(1, parseInt(qty, 10) || 1), reason || t('إرجاع اعتيادي', 'Standard return'));
    setOpen(false);
    setReason('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={kind === 'sale' ? t('مرتجعات المبيعات', 'Sales Returns') : t('مرتجعات المشتريات', 'Purchase Returns')}
        subtitle={kind === 'sale' ? t('يعيد الكمية للمخزون ويخصم القيمة من الخزينة', 'Restores stock and refunds from treasury') : t('يخصم الكمية من المخزون ويسترد القيمة للخزينة', 'Deducts stock and credits treasury')}
        actions={
          <button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            <span>{t('تسجيل مرتجع جديد', 'New Return')}</span>
          </button>
        }
      />

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('رقم السند', 'Return #')}</th>
                <th className={tableThCls}>{t('الفاتورة المرجعية', 'Ref Invoice')}</th>
                <th className={tableThCls}>{kind === 'sale' ? t('العميل', 'Customer') : t('المورد', 'Supplier')}</th>
                <th className={tableThCls}>{t('الصنف', 'Product')}</th>
                <th className={tableThCls}>{t('الكمية', 'Qty')}</th>
                <th className={tableThCls}>{t('القيمة', 'Amount')}</th>
                <th className={tableThCls}>{t('السبب', 'Reason')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7}><EmptyState icon={<Search className="w-5 h-5" />} title={t('لا توجد مرتجعات مسجلة', 'No returns recorded')} /></td></tr>
              ) : rows.map((r) => (
                <tr key={r.id}>
                  <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{r.number}</td>
                  <td className={`${tableTdCls} font-data text-xs`}>{r.refInvoiceNumber}</td>
                  <td className={`${tableTdCls} font-semibold`}>{r.partyName}</td>
                  <td className={tableTdCls}>{r.productName}</td>
                  <td className={`${tableTdCls} font-data font-bold`}>{r.qty}</td>
                  <td className={`${tableTdCls} font-data font-bold`}>{formatMoney(r.amount, lang)}</td>
                  <td className={`${tableTdCls} text-xs text-[#737686]`}>{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={kind === 'sale' ? t('تسجيل مرتجع مبيعات', 'Record Sales Return') : t('تسجيل مرتجع مشتريات', 'Record Purchase Return')}
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="submit" form="ret-form" className={btnPrimaryCls}>{t('اعتماد المرتجع', 'Save Return')}</button>
          </>
        }
      >
        <form id="ret-form" onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('رقم الفاتورة المرجعية', 'Reference Invoice #')}</label>
            <input type="text" required value={refNum} onChange={(e) => setRefNum(e.target.value)} className={`${inputCls} font-data`} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{kind === 'sale' ? t('اسم العميل', 'Customer') : t('اسم المورد', 'Supplier')}</label>
            <input type="text" required value={party} onChange={(e) => setParty(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1">{t('الصنف', 'Product')}</label>
              <select value={productId} onChange={(e) => setProductId(e.target.value)} className={inputCls}>
                {state.products.map((p) => <option key={p.id} value={p.id}>{p.nameAr}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('الكمية', 'Qty')}</label>
              <input type="number" min="1" required value={qty} onChange={(e) => setQty(e.target.value)} className={`${inputCls} font-data`} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('سبب الإرجاع', 'Reason')}</label>
            <input type="text" required value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} placeholder={t('مثال: قرب انتهاء الصلاحية', 'e.g. Near expiry')} />
          </div>
        </form>
      </Modal>
    </div>
  );
};

/* ======================== CUSTOMERS ======================== */
export const CustomersView: React.FC = () => {
  const { state, lang, updateState, payCustomerDebt, notify, t } = useApp();
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [insurance, setInsurance] = useState('');
  const [payTarget, setPayTarget] = useState<{ id: string; name: string; due: number } | null>(null);
  const [payAmt, setPayAmt] = useState('');

  const filtered = state.customers.filter((c) => !search.trim() || c.name.includes(search) || c.phone.includes(search));
  const totalDue = state.customers.reduce((s, c) => s + c.balanceDue, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('إدارة العملاء وحسابات الآجل', 'Customers & Credit Accounts')}
        actions={
          <button type="button" onClick={() => setAddOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            <span>{t('إضافة عميل جديد', 'Add Customer')}</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard label={t('إجمالي العملاء', 'Total Customers')} value={String(state.customers.length)} icon={<Eye className="w-5 h-5" />} tone="blue" />
        <KpiCard label={t('إجمالي مشتريات العملاء', 'Lifetime Purchases')} value={formatMoney(state.customers.reduce((s, c) => s + c.totalPurchases, 0), lang)} icon={<ShoppingCart className="w-5 h-5" />} tone="green" />
        <KpiCard label={t('إجمالي المديونيات المستحقة', 'Outstanding Credit')} value={formatMoney(totalDue, lang)} icon={<CreditCard className="w-5 h-5" />} tone="amber" />
      </div>

      <div className={`${cardCls} p-4`}>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('بحث باسم العميل أو رقم الهاتف...', 'Search customer or phone...')} className={inputCls} />
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('اسم العميل', 'Name')}</th>
                <th className={tableThCls}>{t('الهاتف', 'Phone')}</th>
                <th className={tableThCls}>{t('التأمين الطبي', 'Insurance')}</th>
                <th className={tableThCls}>{t('إجمالي المشتريات', 'Total Spent')}</th>
                <th className={tableThCls}>{t('الرصيد المستحق', 'Balance Due')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
                <th className={tableThCls}>{t('إجراء', 'Action')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td className={`${tableTdCls} font-semibold`}>{c.name}</td>
                  <td className={`${tableTdCls} font-data text-xs`}>{c.phone}</td>
                  <td className={`${tableTdCls} text-xs text-[#737686]`}>{c.insuranceProvider || '—'}</td>
                  <td className={`${tableTdCls} font-data`}>{formatMoney(c.totalPurchases, lang)}</td>
                  <td className={`${tableTdCls} font-data font-bold ${c.balanceDue > 0 ? 'text-[#A14A05] dark:text-[#FCD34D]' : ''}`}>
                    {formatMoney(c.balanceDue, lang)}
                  </td>
                  <td className={tableTdCls}>
                    <StatusLabel tone={c.balanceDue > 0 ? 'warning' : 'success'} label={c.balanceDue > 0 ? t('آجل نشط', 'Credit Active') : t('خالص', 'Settled')} />
                  </td>
                  <td className={tableTdCls}>
                    {c.balanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => { setPayTarget({ id: c.id, name: c.name, due: c.balanceDue }); setPayAmt(String(c.balanceDue)); }}
                        className={`${btnPrimaryCls} px-3 py-1.5 text-xs`}
                      >
                        {t('تحصيل دفعة', 'Collect')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={t('إضافة عميل جديد', 'Add Customer')} size="sm"
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="submit" form="cust-form" className={btnPrimaryCls}>{t('حفظ', 'Save')}</button>
          </>
        }
      >
        <form id="cust-form" onSubmit={(e) => {
          e.preventDefault();
          updateState((prev) => ({
            ...prev,
            customers: [...prev.customers, { id: uid('cust'), name, phone, insuranceProvider: insurance || undefined, totalPurchases: 0, balanceDue: 0, status: 'active' }],
          }), { action: 'إضافة عميل', module: 'العملاء', details: name, severity: 'success' });
          notify(t('تمت إضافة العميل', 'Customer added'));
          setName(''); setPhone(''); setInsurance(''); setAddOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('الاسم الكامل', 'Full Name')}</label><input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('رقم الهاتف', 'Phone')}</label><input required value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputCls} font-data`} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('شركة التأمين (اختياري)', 'Insurance (Optional)')}</label><input value={insurance} onChange={(e) => setInsurance(e.target.value)} className={inputCls} /></div>
        </form>
      </Modal>

      <Modal open={Boolean(payTarget)} onClose={() => setPayTarget(null)} title={t('تحصيل مديونية عميل', 'Collect Payment')} subtitle={payTarget?.name} size="sm"
        footer={
          <>
            <button type="button" onClick={() => setPayTarget(null)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="button" onClick={() => { if (payTarget) payCustomerDebt(payTarget.id, parseFloat(payAmt) || 0); setPayTarget(null); }} className={btnPrimaryCls}>{t('تأكيد التحصيل', 'Confirm')}</button>
          </>
        }
      >
        <label className="block text-xs font-semibold mb-1">{t('المبلغ المحصل (ج.م)', 'Amount (EGP)')}</label>
        <input type="number" min="1" max={payTarget?.due} step="1" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} className={`${inputCls} font-data`} />
      </Modal>
    </div>
  );
};

/* ======================== SUPPLIERS ======================== */
export const SuppliersView: React.FC = () => {
  const { state, lang, updateState, paySupplierBalance, notify, t } = useApp();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', contactPerson: '', phone: '', city: '' });
  const [payTarget, setPayTarget] = useState<{ id: string; name: string; due: number } | null>(null);
  const [payAmt, setPayAmt] = useState('');

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('إدارة الموردين وشركات التوزيع', 'Suppliers & Distributors')}
        actions={
          <button type="button" onClick={() => setAddOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            <span>{t('إضافة مورد', 'Add Supplier')}</span>
          </button>
        }
      />

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('الشركة / المورد', 'Supplier')}</th>
                <th className={tableThCls}>{t('مندوب التواصل', 'Contact')}</th>
                <th className={tableThCls}>{t('الهاتف', 'Phone')}</th>
                <th className={tableThCls}>{t('إجمالي التوريدات', 'Total Supplied')}</th>
                <th className={tableThCls}>{t('الرصيد المستحق', 'Balance Due')}</th>
                <th className={tableThCls}>{t('إجراء', 'Action')}</th>
              </tr>
            </thead>
            <tbody>
              {state.suppliers.map((s) => (
                <tr key={s.id}>
                  <td className={`${tableTdCls} font-semibold`}>{s.name}</td>
                  <td className={tableTdCls}>{s.contactPerson}</td>
                  <td className={`${tableTdCls} font-data text-xs`}>{s.phone}</td>
                  <td className={`${tableTdCls} font-data`}>{formatMoney(s.totalSupplied, lang)}</td>
                  <td className={`${tableTdCls} font-data font-bold ${s.balanceDue > 0 ? 'text-[#BA1A1A] dark:text-[#FFB4AB]' : 'text-[#0F7A43]'}`}>
                    {formatMoney(s.balanceDue, lang)}
                  </td>
                  <td className={tableTdCls}>
                    {s.balanceDue > 0 ? (
                      <button type="button" onClick={() => { setPayTarget({ id: s.id, name: s.name, due: s.balanceDue }); setPayAmt(String(Math.min(10000, s.balanceDue))); }} className={`${btnPrimaryCls} px-3 py-1.5 text-xs`}>
                        {t('سداد دفعة', 'Pay')}
                      </button>
                    ) : (
                      <StatusLabel tone="success" label={t('خالص', 'Settled')} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={t('إضافة مورد جديد', 'Add Supplier')} size="sm"
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="submit" form="sup-form" className={btnPrimaryCls}>{t('حفظ', 'Save')}</button>
          </>
        }
      >
        <form id="sup-form" onSubmit={(e) => {
          e.preventDefault();
          updateState((prev) => ({
            ...prev,
            suppliers: [...prev.suppliers, { id: uid('sup'), ...form, totalSupplied: 0, balanceDue: 0 }],
          }), { action: 'إضافة مورد', module: 'الموردين', details: form.name, severity: 'success' });
          notify(t('تمت إضافة المورد', 'Supplier added'));
          setForm({ name: '', contactPerson: '', phone: '', city: '' }); setAddOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('اسم الشركة', 'Company Name')}</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('مندوب التواصل', 'Contact Person')}</label><input required value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('رقم الهاتف', 'Phone')}</label><input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={`${inputCls} font-data`} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('المدينة', 'City')}</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputCls} /></div>
        </form>
      </Modal>

      <Modal open={Boolean(payTarget)} onClose={() => setPayTarget(null)} title={t('سداد دفعة لمورد', 'Pay Supplier')} subtitle={payTarget?.name} size="sm"
        footer={
          <>
            <button type="button" onClick={() => setPayTarget(null)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="button" onClick={() => { if (payTarget) paySupplierBalance(payTarget.id, parseFloat(payAmt) || 0); setPayTarget(null); }} className={btnPrimaryCls}>{t('تأكيد السداد', 'Confirm')}</button>
          </>
        }
      >
        <label className="block text-xs font-semibold mb-1">{t('قيمة الدفعة (ج.م)', 'Payment Amount (EGP)')}</label>
        <input type="number" min="1" max={payTarget?.due} value={payAmt} onChange={(e) => setPayAmt(e.target.value)} className={`${inputCls} font-data`} />
      </Modal>
    </div>
  );
};

/* ======================== OFFERS ======================== */
export const OffersView: React.FC = () => {
  const { state, lang, updateState, notify, t } = useApp();
  const [open, setOpen] = useState(false);
  const [nameAr, setNameAr] = useState('');
  const [scope, setScope] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [endDate, setEndDate] = useState('2027-01-31');

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('العروض والتخفيضات', 'Offers & Discounts')}
        actions={
          <button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            <span>{t('إضافة عرض جديد', 'New Offer')}</span>
          </button>
        }
      />

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('اسم العرض', 'Offer')}</th>
                <th className={tableThCls}>{t('نطاق التطبيق', 'Scope')}</th>
                <th className={tableThCls}>{t('قيمة الخصم', 'Discount')}</th>
                <th className={tableThCls}>{t('تاريخ الانتهاء', 'End Date')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
                <th className={tableThCls}>{t('تحكم', 'Action')}</th>
              </tr>
            </thead>
            <tbody>
              {state.offers.map((o) => (
                <tr key={o.id}>
                  <td className={`${tableTdCls} font-semibold`}>{o.nameAr}</td>
                  <td className={tableTdCls}>{o.scope}</td>
                  <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>
                    {o.discountType === 'percent' ? `${o.discountValue}%` : formatMoney(o.discountValue, lang)}
                  </td>
                  <td className={`${tableTdCls} font-data text-xs`}>{o.endDate}</td>
                  <td className={tableTdCls}>
                    <StatusLabel tone={o.active ? 'success' : 'neutral'} label={o.active ? t('نشط', 'Active') : t('متوقف', 'Paused')} />
                  </td>
                  <td className={tableTdCls}>
                    <button
                      type="button"
                      onClick={() => updateState((prev) => ({
                        ...prev,
                        offers: prev.offers.map((x) => (x.id === o.id ? { ...x, active: !x.active } : x)),
                      }))}
                      className={`${btnSecondaryCls} px-3 py-1 text-xs`}
                    >
                      {o.active ? t('إيقاف', 'Pause') : t('تفعيل', 'Activate')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('إنشاء عرض ترويجي', 'Create Offer')} size="sm"
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="submit" form="off-form" className={btnPrimaryCls}>{t('حفظ العرض', 'Save Offer')}</button>
          </>
        }
      >
        <form id="off-form" onSubmit={(e) => {
          e.preventDefault();
          updateState((prev) => ({
            ...prev,
            offers: [{ id: uid('off'), nameAr, scope, discountType, discountValue: parseFloat(discountValue) || 10, endDate, active: true }, ...prev.offers],
          }));
          notify(t('تمت إضافة العرض', 'Offer added'));
          setNameAr(''); setScope(''); setOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('اسم العرض', 'Name')}</label><input required value={nameAr} onChange={(e) => setNameAr(e.target.value)} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('نطاق التطبيق', 'Scope')}</label><input required value={scope} onChange={(e) => setScope(e.target.value)} className={inputCls} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-semibold mb-1">{t('نوع الخصم', 'Type')}</label>
              <select value={discountType} onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')} className={inputCls}>
                <option value="percent">{t('نسبة %', 'Percent %')}</option>
                <option value="fixed">{t('مبلغ ثابت', 'Fixed')}</option>
              </select>
            </div>
            <div><label className="block text-xs font-semibold mb-1">{t('القيمة', 'Value')}</label><input type="number" min="1" required value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className={`${inputCls} font-data`} /></div>
          </div>
          <div><label className="block text-xs font-semibold mb-1">{t('تاريخ الانتهاء', 'End Date')}</label><input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className={`${inputCls} font-data`} /></div>
        </form>
      </Modal>
    </div>
  );
};

/* ======================== DOSAGE SHORTCUTS ======================== */
export const DosageShortcutsView: React.FC = () => {
  const { state, updateState, notify, t } = useApp();
  const [open, setOpen] = useState(false);
  const [shortcut, setShortcut] = useState('');
  const [textAr, setTextAr] = useState('');
  const [textEn, setTextEn] = useState('');

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('اختصارات الجرعة', 'Dosage Shortcuts')}
        subtitle={t('تستخدم تلقائياً عند طباعة ملصق الجرعة من شاشة البيع', 'Used directly on prescription labels in POS')}
        actions={
          <button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            <span>{t('إضافة اختصار', 'Add Shortcut')}</span>
          </button>
        }
      />

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('الكود', 'Code')}</th>
                <th className={tableThCls}>{t('الاختصار', 'Shortcut')}</th>
                <th className={tableThCls}>{t('النص العربي الكامل', 'Arabic Text')}</th>
                <th className={tableThCls}>{t('النص الإنجليزي', 'English Text')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
                <th className={tableThCls}>{t('حذف', 'Delete')}</th>
              </tr>
            </thead>
            <tbody>
              {state.dosageShortcuts.map((d) => (
                <tr key={d.id}>
                  <td className={`${tableTdCls} font-data text-xs`}>{d.code}</td>
                  <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{d.shortcut}</td>
                  <td className={`${tableTdCls} font-semibold`}>{d.textAr}</td>
                  <td className={`${tableTdCls} text-xs text-[#737686]`}>{d.textEn}</td>
                  <td className={tableTdCls}>
                    <StatusLabel tone={d.active ? 'success' : 'neutral'} label={d.active ? t('نشط', 'Active') : t('موقوف', 'Off')} />
                  </td>
                  <td className={tableTdCls}>
                    <button
                      type="button"
                      onClick={() => updateState((prev) => ({ ...prev, dosageShortcuts: prev.dosageShortcuts.filter((x) => x.id !== d.id) }))}
                      className="text-[#BA1A1A] p-1.5 hover:bg-[#BA1A1A]/10 rounded-lg cursor-pointer"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('إضافة اختصار جرعة', 'New Dosage Shortcut')} size="sm"
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="submit" form="ds-form" className={btnPrimaryCls}>{t('حفظ', 'Save')}</button>
          </>
        }
      >
        <form id="ds-form" onSubmit={(e) => {
          e.preventDefault();
          updateState((prev) => ({
            ...prev,
            dosageShortcuts: [...prev.dosageShortcuts, { id: uid('ds'), code: `D-0${prev.dosageShortcuts.length + 1}`, shortcut, textAr, textEn, active: true }],
          }));
          notify(t('تمت إضافة اختصار الجرعة', 'Dosage shortcut added'));
          setShortcut(''); setTextAr(''); setTextEn(''); setOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('الاختصار (مثال: 1x3)', 'Shortcut')}</label><input required value={shortcut} onChange={(e) => setShortcut(e.target.value)} className={`${inputCls} font-data`} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('التعليمات بالعربية', 'Arabic Instructions')}</label><input required value={textAr} onChange={(e) => setTextAr(e.target.value)} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('التعليمات بالإنجليزية', 'English Instructions')}</label><input required value={textEn} onChange={(e) => setTextEn(e.target.value)} className={inputCls} /></div>
        </form>
      </Modal>
    </div>
  );
};

/* ======================== RASD ALERTS ======================== */
export const RasdAlertsView: React.FC = () => {
  const { state, updateState, notify, t } = useApp();
  const [open, setOpen] = useState(false);
  const [productName, setProductName] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [alertType, setAlertType] = useState<'recall' | 'suspicion' | 'expiry_notice' | 'price_update'>('recall');
  const [description, setDescription] = useState('');

  const typeLabel: Record<string, string> = {
    recall: t('سحب تشغيلة احترازي', 'Batch Recall'),
    suspicion: t('مطابقة وتتبع', 'Verification'),
    expiry_notice: t('تنبيه صلاحية', 'Expiry Notice'),
    price_update: t('تحديث تسعيرة', 'Price Update'),
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('تبليغات منظومة رصد والتتبع الدوائي', 'Rasd Regulatory Alerts')}
        subtitle={t('متابعة قرارات سحب التشغيلات وتنبيهات هيئة الدواء وتحديثات التسعير', 'Monitor batch recalls, alerts & regulatory price notices')}
        actions={
          <button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}>
            <Plus className="w-4 h-4" />
            <span>{t('تسجيل تبليغ يدوي', 'Log Alert')}</span>
          </button>
        }
      />

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('رقم التبليغ', 'Alert #')}</th>
                <th className={tableThCls}>{t('الصنف والتشغيلة', 'Product / Batch')}</th>
                <th className={tableThCls}>{t('نوع التنبيه', 'Type')}</th>
                <th className={tableThCls}>{t('التفاصيل', 'Details')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
                <th className={tableThCls}>{t('إجراء', 'Action')}</th>
              </tr>
            </thead>
            <tbody>
              {state.rasdAlerts.map((a) => (
                <tr key={a.id}>
                  <td className={`${tableTdCls} font-data font-bold`}>{a.number}</td>
                  <td className={tableTdCls}>
                    <div className="font-semibold">{a.productName}</div>
                    <div className="text-xs font-data text-[#737686]">{a.batchNumber} · {a.date}</div>
                  </td>
                  <td className={tableTdCls}>{typeLabel[a.alertType]}</td>
                  <td className={`${tableTdCls} text-xs text-[#424654] dark:text-[#C3C6D7] max-w-xs`}>{a.description}</td>
                  <td className={tableTdCls}>
                    <StatusLabel
                      tone={a.status === 'resolved' ? 'success' : a.status === 'reviewed' ? 'info' : 'danger'}
                      label={a.status === 'resolved' ? t('تمت المعالجة', 'Resolved') : a.status === 'reviewed' ? t('قيد المتابعة', 'Reviewed') : t('قيد المراجعة', 'Pending')}
                    />
                  </td>
                  <td className={tableTdCls}>
                    {a.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => {
                          updateState((prev) => ({
                            ...prev,
                            rasdAlerts: prev.rasdAlerts.map((x) => (x.id === a.id ? { ...x, status: 'resolved' } : x)),
                          }), { action: 'معالجة تبليغ رصد', module: 'رصد', details: `${a.number} — ${a.productName}`, severity: 'success' });
                          notify(t('تم اعتماد معالجة التبليغ', 'Alert marked resolved'));
                        }}
                        className={`${btnSecondaryCls} px-3 py-1.5 text-xs`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0F7A43]" />
                        <span>{t('تمت المعالجة', 'Resolve')}</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('تسجيل تبليغ رصد جديد', 'Log Rasd Alert')} size="sm"
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="submit" form="rsd-form" className={btnPrimaryCls}>{t('حفظ', 'Save')}</button>
          </>
        }
      >
        <form id="rsd-form" onSubmit={(e) => {
          e.preventDefault();
          updateState((prev) => ({
            ...prev,
            rasdAlerts: [{ id: uid('rsd'), number: `RSD-${882 + prev.rasdAlerts.length}`, productName, batchNumber, alertType, description, date: todayISO(), status: 'pending' }, ...prev.rasdAlerts],
          }));
          notify(t('تم تسجيل التبليغ', 'Alert logged'));
          setProductName(''); setBatchNumber(''); setDescription(''); setOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('اسم الصنف', 'Product')}</label><input required value={productName} onChange={(e) => setProductName(e.target.value)} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('رقم التشغيلة', 'Batch #')}</label><input required value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} className={`${inputCls} font-data`} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('نوع التنبيه', 'Type')}</label>
            <select value={alertType} onChange={(e) => setAlertType(e.target.value as 'recall')} className={inputCls}>
              <option value="recall">{typeLabel.recall}</option>
              <option value="suspicion">{typeLabel.suspicion}</option>
              <option value="expiry_notice">{typeLabel.expiry_notice}</option>
              <option value="price_update">{typeLabel.price_update}</option>
            </select>
          </div>
          <div><label className="block text-xs font-semibold mb-1">{t('الوصف والإجراء المطلوب', 'Description')}</label><textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} /></div>
        </form>
      </Modal>
    </div>
  );
};
